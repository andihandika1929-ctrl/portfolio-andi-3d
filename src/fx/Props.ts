import { Box3, BufferGeometry, DoubleSide, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, type Mesh, type MeshStandardMaterial, type Object3D } from 'three'
import { toFloat } from '../engine/geom'
import { patch, type Slots } from './patch'

//benda dari berkas glb yang ditaruh di banyak tempat sekaligus
export type Spot = { x: number; y: number; z: number; r?: number; s?: number }

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3()

//material benda ikut kabut & angin yang sama dengan dunia
export function worldly(mat: MeshStandardMaterial, extra: Partial<Slots> = {}, key = 'benda') {
    return patch(mat, { key: `${key}-${mat.alphaTest > 0 ? 'daun' : 'padat'}`, ...extra })
}

//daun semak: tembus cahaya & bergoyang sedikit
export const LEAF: Partial<Slots> = {
    vPos: /* glsl */ `
{
    float fase = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .71;
    transformed.xz += uWind.xy * uWind.z * transformed.y * .035 * (sin(uTime * 1.6 + fase + transformed.x * 3.) * .6 + sin(uTime * 3.1 + fase * 2. + transformed.z * 4.) * .25 + .4);
}`,
    fLight: /* glsl */ `
{
    vec3 rd = normalize(vWPos - cameraPosition);
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.3, 1.25, .5) * uSunCol * (pow(max(dot(rd, uSunDir), 0.), 3.) * .5 + .05);
}`,
}

//satu node (dengan semua anaknya) menjadi instance di banyak titik. pusat = digeser supaya berdiri di titiknya
export function scatter(node: Object3D, spots: Spot[], o: { center?: boolean; shadow?: boolean; material?: (m: MeshStandardMaterial) => MeshStandardMaterial } = {}) {
    const out: InstancedMesh[] = []
    const parts: { g: BufferGeometry; m: MeshStandardMaterial }[] = []
    const box = new Box3()
    node.traverse((c) => {
        const k = c as Mesh
        if (!k.isMesh) return
        const g = toFloat(k)
        g.computeBoundingBox()
        box.union(g.boundingBox!)
        parts.push({ g, m: k.material as MeshStandardMaterial })
    })
    for (const { g, m } of parts) {
        if (o.center) g.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2)
        if (m.alphaTest > 0) m.side = DoubleSide
        const im = new InstancedMesh(g, o.material ? o.material(m) : worldly(m), spots.length)
        spots.forEach((t, i) => im.setMatrixAt(i, m4.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e.set(0, t.r ?? 0, 0)), s.setScalar(t.s ?? 1))))
        im.castShadow = o.shadow ?? true
        im.receiveShadow = true
        im.computeBoundingSphere()
        out.push(im)
    }
    return out
}
