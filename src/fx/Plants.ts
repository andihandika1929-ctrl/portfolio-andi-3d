import { Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, ShaderMaterial, Sphere, Vector3, type PerspectiveCamera } from 'three'
import { quality } from '../engine/quality'
import { NO_MIRROR } from './Mirror'
import { GLSL_COMMON, shared } from './uniforms'

//rumpun rumput / padi: ribuan rumpun digambar sekaligus, dibagi per petak supaya yang di luar layar dilewati
export type TuftOptions = {
    points: Float32Array //x,y,z berulang
    blades: number
    height: number
    width: number
    spread: number //jarak bilah dari pusat rumpun
    lean: number //seberapa miring bilahnya
    root: string
    tip: string
    dry: string //warna campuran bilah kering
    seed: number
    wind: number
}

const rng = (seed: number) => {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const CELL = 18

export class Tufts {
    readonly group = new Group()
    private chunks: { mesh: Mesh<InstancedBufferGeometry>; n: number; c: Vector3 }[] = []
    readonly material: ShaderMaterial

    constructor(o: TuftOptions) {
        const r = rng(o.seed)
        //satu rumpun: beberapa bilah, tiap bilah 5 titik (dua ruas + ujung)
        const pos: number[] = [], idx: number[] = [], info: number[] = []
        for (let b = 0; b < o.blades; b++) {
            const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * o.spread
            const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad
            const dir = a + (r() - 0.5) * 1.6, l = o.lean * (0.35 + r() * 0.9)
            const hh = o.height * (0.62 + r() * 0.5), w = o.width * (0.7 + r() * 0.6)
            const tx = -Math.sin(dir), tz = Math.cos(dir)
            const base = pos.length / 3
            for (let s = 0; s < 3; s++) {
                const k = s / 2, bend = l * k * k * hh, y = hh * (k - 0.18 * l * k * k)
                const ww = s === 2 ? 0 : w * (1 - 0.35 * k)
                const x = cx + Math.cos(dir) * bend, z = cz + Math.sin(dir) * bend
                if (s < 2) {
                    pos.push(x - tx * ww, y, z - tz * ww, x + tx * ww, y, z + tz * ww)
                    info.push(k, Math.cos(dir), Math.sin(dir), k, Math.cos(dir), Math.sin(dir))
                } else {
                    pos.push(x, y, z)
                    info.push(1, Math.cos(dir), Math.sin(dir))
                }
            }
            idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4)
        }
        this.material = new ShaderMaterial({
            side: DoubleSide,
            uniforms: {
                ...shared(),
                uRoot: { value: new Color(o.root) },
                uTip: { value: new Color(o.tip) },
                uDry: { value: new Color(o.dry) },
                uSway: { value: o.wind },
            },
            vertexShader: /* glsl */ `
${GLSL_COMMON}
attribute vec3 info;
attribute vec4 at;
uniform float uSway;
varying vec3 vW;
varying float vH;
varying float vR;
varying vec3 vN;
void main() {
    float s = .75 + .5 * fract(at.w * 7.31);
    float a = at.w * 6.2831853;
    float ca = cos(a), sa = sin(a);
    vec3 p = position * vec3(1., s, 1.);
    p.xz = mat2(ca, sa, -sa, ca) * p.xz;
    vec2 d = mat2(ca, sa, -sa, ca) * info.yz;
    vec3 w = at.xyz + p;
    //hembusan angin merambat di atas hamparan
    float g = vnoise(at.xz * .09 - uWind.xy * uTime * .55) * 1.4 + .35 * sin(uTime * 2.1 + at.w * 40. + at.x);
    float k = info.x * info.x * uSway * uWind.z * p.y;
    w.xz += uWind.xy * (g - .35) * k;
    w.y -= abs(g) * k * .25;
    vW = w; vH = info.x; vR = fract(at.w * 13.7);
    vN = normalize(vec3(d.x, .9, d.y));
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform vec3 uRoot; uniform vec3 uTip; uniform vec3 uDry;
varying vec3 vW; varying float vH; varying float vR; varying vec3 vN;
void main() {
    //dijepit: di tepi bilah yang setipis rambut nilainya bisa meleset jauh, lalu jadi kilatan putih
    float h = clamp(vH, 0., 1.);
    vec3 a = mix(uRoot, uTip, h);
    a = mix(a, uDry, smoothstep(.72, 1., vR) * (.35 + .5 * h));
    a *= .8 + .4 * fbm3(vW.xz * .35);
    vec3 rd = normalize(vW - cameraPosition);
    vec3 N = normalize(vN);
    float nl = dot(N, uSunDir) * .5 + .5;
    //cahaya menembus bilah saat matahari ada di belakangnya
    float tembus = pow(max(dot(rd, uSunDir), 0.), 4.) * h;
    float ao = mix(.22, 1., h);
    vec3 c = a * (mix(uAmbDn, uAmbUp, .55 + .45 * N.y) + uSunCol * (nl * nl * .5 + tembus * 1.6)) * ao;
    c = applyFog(c, cameraPosition, vW);
    gl_FragColor = vec4(c, 1.);
}`,
        })

        //bagi titik ke petak-petak
        const cells = new Map<string, number[]>()
        for (let i = 0; i < o.points.length; i += 3) {
            if (r() > quality.plants) continue
            const k = Math.floor(o.points[i] / CELL) + ',' + Math.floor(o.points[i + 2] / CELL)
            let c = cells.get(k)
            if (!c) cells.set(k, (c = []))
            c.push(o.points[i], o.points[i + 1], o.points[i + 2], r())
        }
        const aPos = new BufferAttribute(new Float32Array(pos), 3), aInfo = new BufferAttribute(new Float32Array(info), 3), aIdx = new BufferAttribute(new Uint16Array(idx), 1)
        for (const c of cells.values()) {
            const n = c.length / 4
            //acak urutan supaya bisa ditampilkan sebagian saja di kejauhan
            const at = new Float32Array(c)
            for (let i = n - 1; i > 0; i--) {
                const j = Math.floor(r() * (i + 1))
                for (let q = 0; q < 4; q++) {
                    const t = at[i * 4 + q]
                    at[i * 4 + q] = at[j * 4 + q]
                    at[j * 4 + q] = t
                }
            }
            const g = new InstancedBufferGeometry()
            g.setAttribute('position', aPos)
            g.setAttribute('info', aInfo)
            g.setIndex(aIdx)
            g.setAttribute('at', new InstancedBufferAttribute(at, 4))
            g.instanceCount = n
            const mid = new Vector3()
            for (let i = 0; i < n; i++) mid.add(new Vector3(at[i * 4], at[i * 4 + 1], at[i * 4 + 2]))
            mid.divideScalar(n)
            g.boundingSphere = new Sphere(mid, CELL * 0.85)
            const mesh = new Mesh(g, this.material)
            mesh.layers.set(NO_MIRROR)
            this.group.add(mesh)
            this.chunks.push({ mesh, n, c: mid })
        }
    }

    //makin jauh dari kamera makin sedikit rumpun yang digambar
    update(cam: PerspectiveCamera) {
        for (const c of this.chunks) {
            const d = Math.max(0, c.c.distanceTo(cam.position) - CELL)
            const k = d > 95 ? 0 : Math.min(1, 1.15 - d / 75)
            c.mesh.visible = k > 0.02
            c.mesh.geometry.instanceCount = Math.max(1, Math.round(c.n * Math.max(0.2, k)))
        }
    }
}
