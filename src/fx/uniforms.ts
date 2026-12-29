import { Color, Vector2, Vector3, Vector4 } from 'three'

//nilai bersama semua shader (satu objek dipakai banyak material). ditulis ulang oleh set yang sedang tampil
export const U = {
    uTime: { value: 0 },
    uSunDir: { value: new Vector3(0, 0.2, -1).normalize() },
    uSunCol: { value: new Color(1, 0.8, 0.6) },
    uAmbUp: { value: new Color(0.5, 0.55, 0.7) }, //cahaya langit
    uAmbDn: { value: new Color(0.15, 0.12, 0.1) }, //pantulan tanah
    uFogA: { value: new Color(0.5, 0.5, 0.6) }, //kabut membelakangi matahari
    uFogB: { value: new Color(1, 0.6, 0.4) }, //kabut searah matahari
    uFog: { value: new Vector4(0.0008, 0.01, 0.05, 0) }, //jarak, kabut rendah, penurunan per meter, tinggi dasar
    uWind: { value: new Vector3(0.8, 0.6, 1) }, //arah x, arah z, kuat
    uRes: { value: new Vector2(1, 1) }, //ukuran gambar (piksel)
    uPaparan: { value: 1 }, //pencahayaan adegan yang sedang tampil
}

export type Mood = {
    sunDir: Vector3
    sun: Color
    ambUp: Color
    ambDn: Color
    fogA: Color
    fogB: Color
    fog: Vector4
    wind: number
}

export const createMood = (): Mood => ({
    sunDir: new Vector3(0, 0.2, -1).normalize(),
    sun: new Color(1, 0.8, 0.6),
    ambUp: new Color(0.5, 0.55, 0.7),
    ambDn: new Color(0.15, 0.12, 0.1),
    fogA: new Color(0.5, 0.5, 0.6),
    fogB: new Color(1, 0.6, 0.4),
    fog: new Vector4(0.0008, 0.01, 0.05, 0),
    wind: 1,
})

export function applyMood(m: Mood) {
    U.uSunDir.value.copy(m.sunDir)
    U.uSunCol.value.copy(m.sun)
    U.uAmbUp.value.copy(m.ambUp)
    U.uAmbDn.value.copy(m.ambDn)
    U.uFogA.value.copy(m.fogA)
    U.uFogB.value.copy(m.fogB)
    U.uFog.value.copy(m.fog)
    U.uWind.value.z = m.wind
}

//====== potongan glsl bersama ======
export const GLSL_COMMON = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uAmbUp;
uniform vec3 uAmbDn;
uniform vec3 uFogA;
uniform vec3 uFogB;
uniform vec4 uFog;
uniform vec3 uWind;

float hash12(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
vec3 hash31(float p) {
    vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xxy + q.yzz) * q.zyx);
}
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float fbm3(vec2 p) {
    return vnoise(p) * .55 + vnoise(p * 2.07 + 11.3) * .3 + vnoise(p * 4.3 - 7.1) * .15;
}
//warna kabut tergantung arah pandang (lebih hangat ke arah matahari)
vec3 fogColor(vec3 rd) {
    float s = max(dot(rd, uSunDir), 0.);
    float w = pow(s, 5.) * .75 + pow(s, 40.) * .5;
    return mix(uFogA, uFogB, clamp(w, 0., 1.)) * (1. + .5 * pow(s, 24.));
}
float fogAmount(vec3 cam, vec3 wp) {
    vec3 d = wp - cam;
    float dist = length(d);
    float ry = d.y / max(dist, 1e-3);
    float b = uFog.z;
    float k = ry * b;
    float seg = abs(k) < 1e-5 ? dist : (1. - exp(-clamp(dist * k, -40., 40.))) / k;
    float low = uFog.y * exp(-clamp((cam.y - uFog.w) * b, -8., 40.)) * seg;
    return 1. - exp(-(uFog.x * dist + max(low, 0.)));
}
vec3 applyFog(vec3 col, vec3 cam, vec3 wp) {
    vec3 rd = normalize(wp - cam);
    return mix(col, fogColor(rd), fogAmount(cam, wp));
}
`

//jendela rumah di kejauhan: kotak a..b dengan tepi halus selebar piksel, supaya tidak bergerigi (khusus fragment)
export const GLSL_JENDELA = /* glsl */ `
float jendela(vec2 q, vec2 a, vec2 b) {
    vec2 f = fract(q), w = min(fwidth(q) * .7, .2);
    vec2 j = smoothstep(a - w, a + w, f) * smoothstep(b + w, b - w, f);
    return j.x * j.y;
}
`

//gambar & tulisan di dalam dunia (tangkapan layar, foto, papan): empat contoh per piksel dari mipmap yang satu tingkat lebih tajam.
//hasilnya hampir setajam gambar aslinya walau dilihat miring atau dari jauh (khusus fragment)
export const GLSL_TAJAM = /* glsl */ `
vec3 tajam(sampler2D t, vec2 p) {
    vec2 a = dFdx(p), b = dFdy(p), u = a * .125 + b * .375, v = a * .375 - b * .125;
    return (texture2D(t, p + u, -1.).rgb + texture2D(t, p - u, -1.).rgb + texture2D(t, p + v, -1.).rgb + texture2D(t, p - v, -1.).rgb) * .25;
}
`

//tampilan aplikasi harus keluar dengan warna aslinya: putih tetap putih, tulisan hitam tetap hitam.
//jadi warnanya dihitung mundur dari kurva film di Post.ts, supaya hasil akhirnya sama dengan gambar semula
export const GLSL_ASLI = /* glsl */ `
uniform float uPaparan;
vec3 asli(vec3 c) {
    vec3 y = clamp(c, 0., 1.) * .9, a = 1. - .983729 * y, b = .432951 * y - .0245786;
    return (b + sqrt(b * b + 4. * a * (.238081 * y + .000090537))) / (2. * a * uPaparan);
}
`

//semua nilai bersama untuk ditempel ke material
export const shared = () => ({
    uTime: U.uTime,
    uSunDir: U.uSunDir,
    uSunCol: U.uSunCol,
    uAmbUp: U.uAmbUp,
    uAmbDn: U.uAmbDn,
    uFogA: U.uFogA,
    uFogB: U.uFogB,
    uFog: U.uFog,
    uWind: U.uWind,
    uPaparan: U.uPaparan,
})
