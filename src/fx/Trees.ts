import { BufferAttribute, DoubleSide, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type Mesh, type Texture } from 'three'
import { toFloat } from '../engine/geom'
import { patch, patchShadow, type Slots } from './patch'

export type Place = { x: number; y: number; z: number; r: number; s: number }

//pohon berdaun geometri (kelapa, pisang): bergoyang, daunnya tembus cahaya saat matahari di belakangnya
export function createTreeMaterial(bark: Texture) {
    const slots: Slots = {
        key: 'pohon',
        uniforms: { tKulit: { value: bark } },
        vHead: /* glsl */ `attribute vec4 data; varying vec4 vData; varying vec2 vKulit;`,
        vPos: /* glsl */ `
#ifdef USE_INSTANCING
float fase = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .71;
#else
float fase = 0.;
#endif
float ayun = sin(uTime * .8 + fase) * .6 + sin(uTime * 1.63 + fase * 1.3) * .3 + .4;
transformed.xz += uWind.xy * ayun * uWind.z * position.y * position.y * .0018;
float kibar = data.g * uWind.z;
transformed += vec3(uWind.x, -.45, uWind.y) * kibar * (.12 + .16 * sin(uTime * 1.9 + position.x * 1.3 + position.z * 1.7 + fase));
transformed.y += kibar * .05 * sin(uTime * 5.3 + position.x * 5. + position.z * 4.);
`,
        vEnd: /* glsl */ `vData = data; vKulit = uv * 32.;`,
        fHead: /* glsl */ `uniform sampler2D tKulit; varying vec4 vData; varying vec2 vKulit;`,
        fColor: /* glsl */ `
vec4 dt = clamp(vData, 0., 1.);
float daun = smoothstep(.6, .9, dt.a);
{
    vec3 muda = vec3(.115, .165, .03), tuaD = vec3(.04, .075, .017), kering = vec3(.23, .15, .065);
    vec3 a = mix(tuaD, muda, dt.b);
    a = mix(a, kering, smoothstep(.72, .95, dt.b));
    vec3 k = dt.a > .2 && dt.a < .6 ? vec3(.12, .13, .05) * (.7 + .5 * vnoise(vKulit * vec2(9., 2.))) : texture2D(tKulit, vKulit * vec2(1., 1.)).rgb * vec3(.8, .75, .68);
    diffuseColor.rgb = mix(k, a, daun);
    diffuseColor.rgb *= dt.r;
}`,
        fRough: /* glsl */ `roughnessFactor = mix(.95, .55, daun);`,
        fLight: /* glsl */ `
{
    //cahaya matahari menembus daun
    vec3 rd = normalize(vWPos - cameraPosition);
    float t = pow(max(dot(rd, uSunDir), 0.), 3.);
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.5, 1.35, .5) * uSunCol * (t * .5 + .06) * daun;
}`,
    }
    const mat = patch(new MeshStandardMaterial({ side: DoubleSide, metalness: 0 }), slots)
    return { mat, slots }
}

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3()

export function plantTrees(src: Mesh, places: Place[], mat: MeshStandardMaterial, slots: Slots, shadow = true) {
    const g = toFloat(src)
    g.setAttribute('data', g.getAttribute('color') as BufferAttribute)
    g.deleteAttribute('color')
    const im = new InstancedMesh(g, mat, places.length)
    places.forEach((o, i) => im.setMatrixAt(i, m4.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(0, o.r, 0)), s.setScalar(o.s))))
    im.castShadow = shadow
    im.receiveShadow = true
    if (shadow) patchShadow(im, slots)
    im.computeBoundingSphere()
    return im
}
