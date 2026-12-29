import {
    ClampToEdgeWrapping,
    EquirectangularReflectionMapping,
    ImageBitmapLoader,
    LinearFilter,
    LinearMipmapLinearFilter,
    NoColorSpace,
    RepeatWrapping,
    SRGBColorSpace,
    Texture,
    type DataTexture,
    type Group,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { quality } from './quality'

//semua berkas dunia ada di public/dunia. kemajuan dihitung dari jumlah berkas yang selesai
const BASE = `${import.meta.env.BASE_URL}dunia/`

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const bitmap = new ImageBitmapLoader().setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
const hdr = new HDRLoader()

export type Progress = { done: number; total: number }
export type TexOptions = { srgb?: boolean; repeat?: boolean; mip?: boolean; aniso?: number; utuh?: boolean }

export class Loader implements Progress {
    done = 0
    total = 0

    constructor(private onChange?: (p: Progress) => void) {}

    private async track<T>(p: Promise<T>): Promise<T> {
        this.total++
        this.onChange?.(this)
        const r = await p
        this.done++
        this.onChange?.(this)
        return r
    }

    //ringan = punya versi -k dengan bentuk lebih sederhana untuk HP
    glb(file: string, ringan = false): Promise<Group> {
        return this.track(gltf.loadAsync(BASE + (ringan && quality.small ? file.replace('.glb', '-k.glb') : file)).then((g) => g.scene))
    }

    //srgb = warna, false = data (normal, kekasaran, topeng). di HP dipakai berkas kecil -k.webp, kecuali yang harus utuh
    tex(file: string, o: TexOptions = {}): Promise<Texture> {
        const { srgb = true, repeat = true, mip = true } = o
        const small = quality.small && !o.utuh ? file.replace(/(\.\w+)$/, '-k$1') : file
        return this.track(
            bitmap
                .loadAsync(BASE + small)
                .catch(() => bitmap.loadAsync(BASE + file))
                .then((img) => {
                    const t = new Texture(img)
                    t.flipY = false
                    t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
                    t.wrapS = t.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping
                    t.generateMipmaps = mip
                    t.minFilter = mip ? LinearMipmapLinearFilter : LinearFilter
                    t.magFilter = LinearFilter
                    t.anisotropy = o.aniso ?? quality.aniso
                    t.needsUpdate = true
                    return t
                }),
        )
    }

    env(file: string): Promise<DataTexture> {
        return this.track(
            hdr.loadAsync(BASE + file).then((t) => {
                t.mapping = EquirectangularReflectionMapping
                return t
            }),
        )
    }
}
