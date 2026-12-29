import { Color, ShaderMaterial } from 'three'
import { GLSL_COMMON, shared } from './uniforms'

//lereng gunung: hutan gelap, ladang di kaki, tebing di bagian curam, makin jauh makin tertutup kabut udara
export type MountainOptions = {
    forest?: string
    field?: string
    rock?: string
    fieldTop?: number //batas tinggi ladang
    mist?: number //kabut tebal di kaki gunung
}

export function createMountainMaterial(o: MountainOptions = {}) {
    return new ShaderMaterial({
        uniforms: {
            ...shared(),
            uForest: { value: new Color(o.forest ?? '#2b3a1c') },
            uField: { value: new Color(o.field ?? '#7c7a3e') },
            uRock: { value: new Color(o.rock ?? '#6d5c49') },
            uTop: { value: o.fieldTop ?? 60 },
            uMist: { value: o.mist ?? 0 },
        },
        vertexShader: /* glsl */ `
varying vec3 vW;
varying vec3 vN;
void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz;
    vN = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
}`,
        fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform vec3 uForest; uniform vec3 uField; uniform vec3 uRock; uniform float uTop; uniform float uMist;
varying vec3 vW; varying vec3 vN;
void main() {
    vec3 N = normalize(vN);
    float d = distance(cameraPosition, vW);
    float a = fbm3(vW.xz * .035), b = fbm3(vW.xz * .16 + 4.), c = fbm3(vW.xz * .9 + 9.);
    //tajuk pohon: benjolan halus yang hilang di kejauhan
    float dekat = exp(-d * .0011);
    N = normalize(N + vec3(b - .5, 0., fbm3(vW.zx * .16) - .5) * .55 * dekat + vec3(c - .5, 0., fbm3(vW.zx * .9) - .5) * .5 * dekat);
    float curam = 1. - N.y;
    vec3 al = uForest * mix(.55, 1.5, a) * mix(.7, 1.25, c);
    float ladang = smoothstep(.34, .1, curam) * smoothstep(.42, .62, b) * smoothstep(uTop, uTop * .25, vW.y);
    al = mix(al, uField * mix(.7, 1.2, c), ladang * .75);
    al = mix(al, uRock * mix(.6, 1.1, b), smoothstep(.62, .85, curam) * .55);
    float nl = max(dot(N, uSunDir), 0.);
    float tepi = pow(1. - max(dot(N, normalize(cameraPosition - vW)), 0.), 3.) * max(dot(normalize(vW - cameraPosition), uSunDir), 0.);
    vec3 col = al * (mix(uAmbDn, uAmbUp, N.y * .5 + .5) + uSunCol * (nl + tepi * .35));
    col = applyFog(col, cameraPosition, vW);
    //lapisan kabut di kaki gunung
    float k = exp(-max(vW.y, 0.) * .055) * uMist * smoothstep(60., 500., d) * (.6 + .4 * fbm3(vW.xz * .01 + uTime * .01));
    col = mix(col, fogColor(normalize(vW - cameraPosition)), clamp(k, 0., 1.));
    gl_FragColor = vec4(col, 1.);
}`,
    })
}
