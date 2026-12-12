import { TAU, clamp, mix, smooth } from './math.js'

export const vessels = [
  {
    zh: '春壶',
    en: 'Pear vase',
    height: 2.28,
    curve: [0.49, 0.48, 0.64, 0.76, 0.81, 0.805, 0.75, 0.65, 0.51, 0.395, 0.32, 0.295, 0.3, 0.338, 0.4],
  },
  {
    zh: '月罐',
    en: 'Moon jar',
    height: 1.77,
    curve: [0.56, 0.57, 0.72, 0.85, 0.93, 0.99, 1.01, 1.015, 0.977, 0.906, 0.8, 0.65, 0.505, 0.47, 0.48],
  },
  {
    zh: '莲盏',
    en: 'Lotus bowl',
    height: 1.07,
    curve: [0.44, 0.445, 0.47, 0.6, 0.718, 0.818, 0.9, 0.96, 1.01, 1.055, 1.09, 1.119, 1.14, 1.17, 1.22],
  },
  {
    zh: '竹筒瓶',
    en: 'Reed vase',
    height: 2.52,
    curve: [0.5, 0.53, 0.55, 0.552, 0.548, 0.536, 0.52, 0.51, 0.505, 0.5, 0.5, 0.494, 0.486, 0.48, 0.49],
  },
]
export const glazes = [
  { zh: '松石青', en: 'Verdigris', light: '#b7d3bd', base: '#559890', deep: '#174848', rim: '#b37b4c' },
  { zh: '霁蓝', en: 'Ultramarine', light: '#94b8dd', base: '#28569f', deep: '#112253', rim: '#896240' },
  { zh: '柿红', en: 'Persimmon', light: '#e8a075', base: '#c8592a', deep: '#63231d', rim: '#864122' },
  { zh: '米白', en: 'Rice husk', light: '#fff3de', base: '#e6d8bd', deep: '#a7896c', rim: '#b08961' },
  { zh: '墨玉', en: 'Obsidian', light: '#797362', base: '#403c38', deep: '#181a1f', rim: '#877054' },
]
const minR = 0.205,
  maxR = 1.23
const steps = 84
const segments = 144
const wall = 0.055
const ease = (t) => 0.5 - 0.5 * Math.cos(t * Math.PI)
function curve(values, x) {
  const f = clamp(x) * (values.length - 1),
    k = Math.floor(f),
    t = f - k
  const at = (d) => values[clamp(k + d, 0, values.length - 1)]
  const a = at(-1),
    b = at(0),
    c = at(1),
    d = at(2)
  return (
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
  )
}
export function newVessel(id = 0) {
  return {
    id,
    glaze: 0,
    ribs: 52,
    fired: false,
    radii: Array.from({ length: steps + 1 }, (_, i) => curve(vessels[id].curve, i / steps)),
  }
}
export function validVessel(p) {
  return (
    !!p &&
    Number.isInteger(p.id) &&
    !!vessels[p.id] &&
    Number.isInteger(p.glaze) &&
    !!glazes[p.glaze] &&
    Number.isInteger(p.ribs) &&
    p.ribs >= 0 &&
    p.ribs <= 100 &&
    typeof p.fired === 'boolean' &&
    Array.isArray(p.radii) &&
    p.radii.length === steps + 1 &&
    p.radii.every((x) => Number.isFinite(x) && x >= minR && x <= maxR)
  )
}
export function reshape(source, at, delta) {
  const p = { ...source, fired: false }
  const f = clamp(at) * steps
  const influence = (i) => Math.exp(-0.5 * ((i - f) / 8.6) ** 2)
  const a = source.radii.map((v, i) => clamp(v + delta * influence(i), minR, maxR))
  // A damped brush keeps repeated drags from producing sharp kinks.
  p.radii = a.map((r, i) =>
    i === 0 || i === steps ? r : mix(r, (a[i - 1] + a[i + 1]) * 0.5, influence(i) * 0.26),
  )
  return p
}
export function radiusAt(p, t) {
  return clamp(curve(p.radii, t), minR, maxR)
}
export function profile(p, segmentsY = steps) {
  const h = vessels[p.id].height
  const path = []
  function row(radius, y, amount = 0) {
    path.push({ radius, y, rib: p.ribs * 0.00073 * amount })
  }
  const fluting = (t) => smooth((t - 0.035) / 0.16) * smooth((1 - t) / 0.14)
  const foot = p.radii[0]
  row(0, 0)
  row(foot - 0.035, 0)
  row(foot - 0.012, 0.004)
  row(foot - 0.002, 0.013)
  row(foot, 0.026)
  for (let j = 1; j <= segmentsY; j++) {
    const t = j / segmentsY
    row(radiusAt(p, t), mix(0.026, h - wall / 2, t), fluting(t))
  }
  const mouth = p.radii.at(-1)
  for (let i = 1; i <= 10; i++) {
    const a = (i * Math.PI) / 10
    row(mouth - wall * ease(i / 10), h - wall * (1 - Math.sin(a)) * 0.5)
  }
  const low = 0.025 + 0.055 / h
  for (let j = segmentsY - 1; j >= 0; j--) {
    const t = mix(low, 1, j / segmentsY)
    row(radiusAt(p, t) - wall, mix(0.026, h - wall / 2, t), fluting(t))
  }
  const base = path.at(-1)
  row(base.radius - 0.014, base.y - 0.016, fluting(low))
  row(base.radius - 0.035, base.y - 0.02)
  row(0, base.y - 0.02)
  return path
}
// Seam-free rings with a single vertex at each pole form a closed, hollow shell.
export function potteryMesh(p) {
  const rings = profile(p)
  const positions = new Float32Array(((rings.length - 2) * segments + 2) * 3)
  const indices = new Uint16Array((rings.length - 2) * segments * 6)
  const height = vessels[p.id].height
  const idx = (r, s) =>
    r < 1 ? 0 : r === rings.length - 1 ? positions.length / 3 - 1 : 1 + (r - 1) * segments + (s % segments)
  let k = 0
  const face = (a, b, c) => {
    indices[k++] = a
    indices[k++] = b
    indices[k++] = c
  }
  for (let j = 0; j < rings.length; j++) {
    const { radius, y, rib } = rings[j]
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * TAU
      const z = Math.cos(a * 18 + y * 0.6)
      const r = radius * (1 + rib * (z * 0.8 - 0.16 * Math.cos(a * 36 + y * 1.2)))
      const base = idx(j, i) * 3
      positions[base] = r * Math.cos(a)
      positions[base + 1] = y
      positions[base + 2] = r * Math.sin(a)
      if (j === 0) continue
      const b = idx(j, i),
        c = idx(j, i + 1),
        d = idx(j - 1, i),
        e = idx(j - 1, i + 1)
      if (j < rings.length - 1) face(d, b, c)
      if (j > 1) face(d, c, e)
    }
  }
  return { positions, indices, height }
}
// STL uses a Z-up frame. A modelling unit is exported as 60 mm.
export function vesselSTL({ positions, indices }) {
  const triangles = indices.length / 3
  const bytes = new ArrayBuffer(84 + triangles * 50)
  const view = new DataView(bytes)
  new Uint8Array(bytes).set(new TextEncoder().encode('Kiln / vessel / mm'))
  view.setUint32(80, triangles, true)
  let off = 84
  const vec = (x, y, z) => {
    view.setFloat32(off, x, true)
    view.setFloat32(off + 4, -z, true)
    view.setFloat32(off + 8, y, true)
    off += 12
  }
  for (let j = 0; j < indices.length; j += 3) {
    const a = indices[j] * 3,
      b = indices[j + 1] * 3,
      c = indices[j + 2] * 3
    const p = positions
    const ux = p[b] - p[a],
      uy = p[b + 1] - p[a + 1],
      uz = p[b + 2] - p[a + 2]
    const vx = p[c] - p[a],
      vy = p[c + 1] - p[a + 1],
      vz = p[c + 2] - p[a + 2]
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx
    const norm = Math.hypot(x, y, z) || 1
    vec(x / norm, y / norm, z / norm)
    for (const i of [a, b, c]) vec(p[i] * 60, p[i + 1] * 60, p[i + 2] * 60)
    off += 2
  }
  return bytes
}
