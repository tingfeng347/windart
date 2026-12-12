export const TAU = Math.PI * 2
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (value) => {
  const x = clamp(value)
  return x * x * (3 - 2 * x)
}
export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const newSeed = () => Math.floor(Math.random() * 0x1000000)
export const serial = (n) => n.toString(16).padStart(6, '0').toUpperCase()
export const validSeed = (seed) => Number.isInteger(seed) && seed >= 0 && seed < 0x1000000
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const colorMix = (a, b, t) => {
  const end = rgb(b)
  return (
    '#' +
    rgb(a)
      .map((x, i) =>
        Math.round(mix(x, end[i], clamp(t)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
