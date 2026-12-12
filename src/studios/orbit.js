import { TAU, clamp, random } from './math.js'
export const fields = [
  {
    zh: '双星潮汐',
    en: 'Twin tides',
    centres: [
      [-0.51, 0.14, 1.12],
      [0.49, -0.16, 0.85],
    ],
    radius: [0.99, 0.76],
    angle: [-0.49, -0.65],
    tilt: [0.48, 0.57],
    hue: ['#87b6ff', '#ff986d'],
  },
  {
    zh: '琥珀星环',
    en: 'Amber rings',
    centres: [[0, 0, 1.64]],
    radius: [1.29],
    angle: [0.32],
    tilt: [0.36],
    hue: ['#ffc179'],
  },
  {
    zh: '三体华尔兹',
    en: 'Triple waltz',
    centres: [
      [-0.66, -0.16, 0.81],
      [0.67, -0.18, 0.82],
      [0, 0.37, 0.58],
    ],
    radius: [0.68, 0.71, 0.51],
    angle: [0.72, -0.68, 0.05],
    tilt: [0.62, 0.62, 0.8],
    hue: ['#b794ff', '#65f3df', '#fa7c9d'],
  },
]
export const gravityStep = 1 / 60
const snapshotEvery = 4
export const snapshotTime = snapshotEvery * gravityStep
const slots = 151
const softening = 0.0027
export function starField(kit, count) {
  const field = fields[kit],
    rng = random(73511 + kit)
  const points = new Float32Array(count * 6)
  const detail = new Float32Array(count * 3)
  const centers = field.centres.map((a) => a.slice())
  const saved = []
  let begin = 0,
    length = 0,
    cursor = 0,
    ticks = 0
  const temp = []
  for (let i = 0; i < count; i++) {
    const group = i % centers.length,
      [cx, cy, weight] = centers[group]
    const size = field.radius[group],
      angle = field.angle[group],
      cos = Math.cos(angle),
      sin = Math.sin(angle)
    const tilt = field.tilt[group]
    const warp = Math.sqrt(1 - tilt * tilt)
    let r = size * (0.035 + 0.955 * rng() ** 1.83)
    let phase = ((i % 3) * TAU) / 3 + 5.4 * Math.log(r + 0.4) + (rng() - 0.5) * (0.1 + 0.92 * r)
    if (kit === 1) {
      r = size * ([0.18, 0.33, 0.465, 0.685, 0.92][i % 5] + (rng() - 0.5) * (0.018 + 0.085 * rng()))
      phase = rng() * TAU
    }
    if (rng() < 0.37) phase = rng() * TAU
    const diffuse = rng() < 0.17
    const thickness = (rng() + rng() + rng() - 1.5) * (diffuse ? 0.17 : 0.025)
    const a = Math.cos(phase),
      b = Math.sin(phase),
      x = a * r,
      y = b * r * tilt
    const speed =
      Math.sqrt((0.042 * weight * r * r) / (r * r + softening) ** 1.5) * (1 + (rng() - 0.5) * 0.05)
    const dir = group % 2 ? 1 : -1
    const vx = -dir * speed * b,
      vy = dir * speed * a * tilt
    points.set(
      [
        cx + x * cos - y * sin,
        cy + x * sin + y * cos + thickness,
        b * r * warp + thickness,
        vx * cos - vy * sin,
        vx * sin + vy * cos,
        dir * speed * a * warp,
      ],
      i * 6,
    )
    detail.set([group, rng() ** 3, rng()], i * 3)
  }
  function store() {
    length = cursor + 1
    if (length > slots) {
      begin = (begin + 1) % slots
      length = slots
      cursor = slots - 1
    }
    const slot = (begin + cursor) % slots
    const memory = (saved[slot] ??= { points: new Float32Array(points.length) })
    memory.points.set(points)
    memory.centers = centers.map((a) => a.slice())
    memory.ticks = ticks
  }
  function seek(index) {
    cursor = clamp(Math.round(index), 0, length - 1)
    const frame = saved[(begin + cursor) % slots]
    ticks = frame.ticks
    points.set(frame.points)
    centers.forEach((_, i) => (centers[i] = frame.centers[i].slice()))
  }
  function commit() {
    store()
  }
  function tick(force) {
    const dt = gravityStep
    temp.length = 0
    for (const m of centers) temp.push(m)
    if (force) temp.push(force)
    for (let i = 0; i < points.length; i += 6) {
      let x = points[i],
        y = points[i + 1],
        z = points[i + 2],
        vx = points[i + 3],
        vy = points[i + 4],
        vz = points[i + 5]
      x += vx * dt * 0.5
      y += vy * dt * 0.5
      z += vz * dt * 0.5
      for (let k = 0; k < temp.length; k++) {
        const m = temp[k],
          dx = m[0] - x,
          dy = m[1] - y
        const d = dx * dx + dy * dy + z * z + softening
        const g = (0.042 * dt * m[2]) / (d * Math.sqrt(d))
        vx += dx * g
        vy += dy * g
        vz -= z * g
      }
      points[i] = x + vx * dt * 0.5
      points[i + 1] = y + vy * dt * 0.5
      points[i + 2] = z + vz * dt * 0.5
      points[i + 3] = vx
      points[i + 4] = vy
      points[i + 5] = vz
    }
    if (++ticks % snapshotEvery === 0) {
      cursor++
      store()
    }
  }
  store()
  return {
    points,
    detail,
    centers,
    tick,
    seek,
    commit,
    get position() {
      return cursor
    },
    get frames() {
      return length
    },
    get seconds() {
      return ticks * gravityStep
    },
  }
}
