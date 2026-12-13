// The original fallback projections encode outlines in the green channel.
// Recalculate only when the projection or the palette changes.
const ivory = [255, 241, 212]
const carbon = [31, 22, 15]
const black = [13, 5, 3]
const gold = [255, 221, 170]
const vermilion = [234, 51, 9]
const lacquer = [178, 15, 4]

const clamp = (n) => Math.min(1, Math.max(0, n))

export function printProjection(canvas, image, view, inverse, paper) {
  const { a, b, c, d, e, f } = inverse
  const w = (canvas.width = image.naturalWidth)
  const h = (canvas.height = image.naturalHeight)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, w, h)
  const data = pixels.data
  const stock = paper ? ivory : black
  const line = paper ? carbon : gold
  const red = paper ? vermilion : lacquer
  const front = view === '3' || view === '3-flat'
  const board = view === '1' || view === '1-back'
  // In the oblique snapshot the tops of the keys sit above the front plane.
  const offsetX = view === '3' ? 1 : 0
  const offsetY = view === '3' ? 0.51 : 0
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const pos = (j * w + i) * 4
      if (!data[pos + 3]) continue
      const x = a * i + c * j + e
      const y = b * i + d * j + f
      const green = data[pos + 1]
      const hatch = (i + j) % 7 < 2 ? (paper ? 0.06 : 0.16) : 0
      let base = stock,
        mark = line
      let density = clamp((green - 39) / 170 + hatch)
      if (board && paper) {
        base = green < 32 ? carbon : vermilion
        mark = ivory
        density = clamp((green - 48) / 143)
      } else if (
        view === '7' &&
        green > 106 &&
        (x < 4.5 || (paper && x > 41 && x < 46.67 + 0.042 * (y - 8) ** 2))
      ) {
        base = red
        mark = black
        density = clamp((205 - green) / 270 + hatch * 0.45)
      } else if (front) {
        const u = x - offsetX,
          v = y - offsetY
        const button = (u - 65.3) ** 2 + (v - 86.33) ** 2 < 21 || (u - 51.7) ** 2 + (v - 92.67) ** 2 < 21
        const padX = Math.abs(u - 18.5),
          padY = Math.abs(v - 89.5)
        const bezel =
          x > 6 && x < 71 && y > 6 && y < 66.6 && Math.max(x - 61.5, 0) ** 2 + Math.max(y - 57, 0) ** 2 < 92
        if (bezel || (Math.min(padX, padY) < 3 && Math.max(padX, padY) < 10.2)) {
          base = paper ? carbon : black
          mark = paper ? ivory : gold
          density = clamp((green - 30) / 170 + hatch * 0.25)
        } else if (button && green > 178) {
          base = red
          mark = carbon
          density = clamp((255 - green) / 180 + hatch * 0.5)
        } else if (paper && x > 30.7 && x < 71.3 && y > 67.9 && y < 71) mark = red
      }
      for (let k = 0; k < 3; k++) data[pos + k] = base[k] + density * (mark[k] - base[k])
    }
  }
  ctx.putImageData(pixels, 0, 0)
}
