// The four treatments have different useful sampling pitches. In particular
// pins need a real shaft and bevel, whereas dust uses a single quad.
export const processes = [
  { id: 'dust', zh: '星尘', en: 'Stardust', low: 82, high: 640 },
  { id: 'pin', zh: '针雕', en: 'Pins', low: 42, high: 174 },
  { id: 'glass', zh: '玻璃', en: 'Glass', low: 38, high: 246 },
  { id: 'silk', zh: '丝线', en: 'Silk', low: 76, high: 358 },
]
export const defaults = { mode: 0, density: 46, depth: 38, light: 36 }
export function validExposure(value) {
  return (
    !!value &&
    Number.isInteger(value.mode) &&
    !!processes[value.mode] &&
    ['density', 'depth', 'light'].every((k) => Number.isInteger(value[k]) && value[k] >= 0 && value[k] <= 100)
  )
}
export function gridSize(aspect, { mode, density }) {
  const { low, high } = processes[mode]
  const size = Math.round(low + ((high - low) * density) / 100)
  return aspect >= 1
    ? [size, Math.max(1, Math.round(size / aspect))]
    : [Math.max(1, Math.round(size * aspect)), size]
}

// One record for every visible grain. Direction follows the local isophote,
// so silk follows the contours of the subject rather than crossing them.
export function develop({ data, width, height }) {
  const count = width * height
  const light = new Float32Array(count)
  const centers = new Float32Array(count * 3)
  const ink = new Float32Array(count * 4)
  const pitch = 1 / Math.max(width, height)
  for (let i = 0; i < count; i++) {
    const a = data[i * 4 + 3] / 65025
    light[i] = (data[i * 4] * 0.27 + data[i * 4 + 1] * 0.62 + data[i * 4 + 2] * 0.11) * a
  }
  let n = 0
  for (let i = 0; i < count; i++) {
    const x = i % width,
      y = Math.floor(i / width)
    if (data[i * 4 + 3] < 12 || light[i] < 0.008) continue
    const dx = light[x === width - 1 ? i : i + 1] - light[x ? i - 1 : i]
    const dy = light[y ? i - width : i] - light[y === height - 1 ? i : i + width]
    const u = (x + 0.5 - width / 2) * pitch
    const v = (height / 2 - y - 0.5) * pitch
    const flow = 0.6 + 0.8 * Math.sin(12 * v + 6 * u) + 0.45 * Math.cos(9 * u - 8 * v)
    const angle = Math.atan2(dy, dx) + Math.PI / 2
    const amount = Math.min(1, Math.hypot(dx, dy) * 6)
    centers[3 * n] = u
    centers[3 * n + 1] = v
    centers[3 * n + 2] = flow + Math.asin(Math.sin(angle - flow)) * amount * Math.sign(Math.cos(angle - flow))
    for (let j = 0; j < 3; j++) ink[4 * n + j] = (data[i * 4 + j] * data[4 * i + 3]) / 65025
    ink[4 * n + 3] = light[i]
    n++
  }
  return { centers: centers.subarray(0, n * 3), ink: ink.subarray(0, n * 4), count: n, pitch }
}
