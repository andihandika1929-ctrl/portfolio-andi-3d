// Composite the official BRI transparent PNG logo (turned crisp white) onto the new BRI KC Jakarta Jelambar fascia signboard!
import sharp from 'sharp'

const logoSrc = 'C:/Users/andih/.gemini/antigravity/brain/f80999f3-2c2d-493c-9f19-1593431424ab/.user_uploaded/media_1798565001468_89706a11.png'
const outPath = 'C:/PortoWeb/portfolio-andi-v2/public/dunia/foto/papan-bri.webp'

// Trim & convert non-transparent blue logo pixels to pure white while preserving smooth anti-aliased alpha
const trimmed = await sharp(logoSrc).trim().ensureAlpha().resize({ height: 96 }).raw().toBuffer({ resolveWithObject: true })
const { data, info } = trimmed
for (let i = 0; i < data.length; i += 4) {
    // If pixel has alpha, force RGB to pure white (255,255,255)
    if (data[i + 3] > 0) {
        data[i] = 255
        data[i + 1] = 255
        data[i + 2] = 255
    }
}
const whiteLogoPng = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer()

const baseSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="214" viewBox="0 0 1024 214">
  <defs>
    <clipPath id="panelClip"><rect x="16" y="16" width="992" height="182" rx="22" ry="22"/></clipPath>
    <linearGradient id="briBlue" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#0857c3"/>
      <stop offset="100%" stop-color="#307fe2"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="214" fill="#ffffff"/>
  <g clip-path="url(#panelClip)">
    <rect x="16" y="16" width="992" height="182" fill="#ffffff"/>
    <rect x="16" y="16" width="628" height="182" fill="url(#briBlue)"/>
  </g>
  <rect x="16" y="16" width="992" height="182" rx="22" ry="22" fill="none" stroke="#71c5eb" stroke-width="6"/>
  <text x="826" y="114" text-anchor="middle" dominant-baseline="middle" font-family="Arial,sans-serif" font-weight="700" font-size="31" fill="#0857c3">KC Jakarta Jelambar</text>
</svg>`

await sharp(Buffer.from(baseSvg))
    .composite([{ input: whiteLogoPng, left: 108, top: Math.round((214 - info.height) / 2) }])
    .webp({ quality: 92 })
    .toFile(outPath)

console.log('PAPAN_BRI_OK', outPath, info.width, 'x', info.height)
