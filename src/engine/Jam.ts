import type { WebGLRenderer } from 'three'

type Ext = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

//stopwatch kartu grafis: berapa lama satu bingkai benar-benar digambar.
//tidak semua peramban menyediakannya. kalau tidak ada, ambil() selalu 0
export class Jam {
    private gl: WebGL2RenderingContext
    private ext: Ext | null
    private antre: { q: WebGLQuery; luas: number }[] = []
    private bebas: WebGLQuery[] = []
    private jalan = false
    luas = 1 //ukuran gambar (juta piksel) milik hasil terakhir

    constructor(r: WebGLRenderer) {
        this.gl = r.getContext() as WebGL2RenderingContext
        this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as Ext | null
    }

    get ada() {
        return !!this.ext
    }

    mulai(luas: number) {
        if (!this.ext || this.antre.length > 5) return
        const q = this.bebas.pop() ?? this.gl.createQuery()
        if (!q) return
        this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q)
        this.antre.push({ q, luas })
        this.jalan = true
    }

    selesai() {
        if (this.jalan) this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT)
        this.jalan = false
    }

    //hasilnya baru datang beberapa bingkai kemudian (milidetik, 0 = belum ada)
    ambil() {
        const { gl, ext, antre } = this
        let ms = 0
        if (!ext) return ms
        while (antre.length && gl.getQueryParameter(antre[0].q, gl.QUERY_RESULT_AVAILABLE)) {
            const { q, luas } = antre.shift()!
            this.luas = luas
            ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
            this.bebas.push(q)
        }
        return ms && gl.getParameter(ext.GPU_DISJOINT_EXT) ? 0 : ms
    }
}
