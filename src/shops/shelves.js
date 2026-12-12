// The configurator, the 3D model and the no-WebGL elevation all work in cm.
export const finishes = [
  { name: ['群青蓝', 'Ultramarine'], hex: '#1038b9' },
  { name: ['羊皮白', 'Parchment'], hex: '#eee5d0' },
  { name: ['朱砂橙', 'Vermilion'], hex: '#d95219' },
  { name: ['冷杉绿', 'Fir green'], hex: '#1b432b' },
  { name: ['炭黑', 'Carbon'], hex: '#181818' },
]
export const systems = [
  {
    type: ['独立式置物架', 'Freestanding'],
    w: 240,
    h: 168,
    d: 36,
    c: 0,
    heights: [132, 216],
    depths: [30, 36, 42, 48],
    price: 2480,
  },
  {
    type: ['影音柜', 'Media console'],
    w: 210,
    h: 60,
    d: 42,
    c: 3,
    heights: [54, 84],
    depths: [42, 48, 54],
    price: 1920,
  },
  {
    type: ['落地书柜', 'Library'],
    w: 210,
    h: 210,
    d: 36,
    c: 1,
    heights: [168, 240],
    depths: [30, 36, 42, 48],
    price: 2940,
  },
  {
    type: ['餐边柜', 'Sideboard'],
    w: 180,
    h: 84,
    d: 42,
    c: 2,
    heights: [72, 108],
    depths: [36, 42, 48, 54],
    price: 2180,
  },
]
export const initial = (id) => {
  const { w, h, d, c } = systems[id]
  return { id, w, h, d, c, n: 3 }
}
export const range = (c, key) => (key === 'w' ? [c.n * 55, c.n * 100] : systems[c.id].heights)
export function validConfig(c) {
  if (
    !c ||
    !Number.isInteger(c.id) ||
    !systems[c.id] ||
    !Number.isInteger(c.n) ||
    c.n < 1 ||
    c.n > 5 ||
    !Number.isInteger(c.c) ||
    !finishes[c.c] ||
    !systems[c.id].depths.includes(c.d)
  )
    return false
  return ['w', 'h'].every((axis) => {
    const [min, max] = range(c, axis)
    return Number.isFinite(c[axis]) && c[axis] >= min && c[axis] <= max
  })
}
export function price(c) {
  const p = systems[c.id]
  const structure = 0.12 + (0.32 * c.n) / 3
  const material = 0.56 * (c.w / p.w) * (0.4 + (0.6 * c.h) / p.h) * (0.54 + (0.46 * c.d) / p.d)
  return Math.round(((structure + material) * p.price) / 10) * 10
}
export function bays(c) {
  const tier = Math.min(15.5, (c.h - 102) / Math.max(c.n - 1, 1))
  const pitch = (c.w - 1.65) / c.n
  return Array.from({ length: c.n }, (_, i) => {
    const height = c.id === 0 ? c.h - tier * i : c.h
    const floor = [5, 10, 5, 15][c.id]
    const ceiling = height - 1.65
    const intervals = ceiling - floor
    const last = i === c.n - 1
    const first = i === 0
    const levels = [floor]
    let door = false
    if (c.id === 0) {
      if (first) levels.push(...[0.17, 0.34, 0.63, 0.88].map((p) => floor + p * intervals))
      else if (last) {
        levels.push(floor + intervals * 0.39, floor + intervals * 0.66)
        door = true
      } else levels.push(...[0.19, 0.39, 0.61].map((p) => floor + p * intervals))
    } else if (c.id === 1) {
      if (i % 2) levels.push(floor + intervals * 0.51)
    } else if (c.id === 2) {
      const rows = Math.max(4, Math.round(intervals / 36))
      for (let j = 1; j < rows; j++) levels.push(floor + (intervals * j) / rows)
      door = true
    } else {
      levels.push(floor + intervals * 0.5)
      door = i % 2 === 0
    }
    levels.push(ceiling)
    return { width: pitch - 1.65, left: i * pitch + 1.65, height, levels, door }
  })
}

// An elevation remains live when GPU rendering is unavailable and also
// supplies accurate thumbnails of custom sizes in the saved-design drawer.
export function elevation(c, { open = false, decor = true } = {}) {
  const ink = finishes[c.c].hex
  const rect = (x, y, w, h, fill = ink) =>
    '<rect x="' + x + '" y="' + (c.h - y - h) + '" width="' + w + '" height="' + h + '" fill="' + fill + '"/>'
  const plan = bays(c)
  const parts = plan.map(({ left: x, width: w, height: h, levels, door }, i) => {
    const y = levels[0]
    let html =
      rect(x, y, w, h - y) +
      rect(x, y, w, h - y, '#0005') +
      rect(x - 1.65, 0, 1.65, i ? plan[i - 1].height : h)
    if (i === c.n - 1) html += rect(x + w, 0, 1.65, h)
    for (const level of levels)
      html +=
        rect(x, level - 0.6, w, 0.6, '#0004') +
        rect(x, level, w, 1.65) +
        rect(x, level + 1.25, w, 0.4, '#fff6')
    if (door && !open) {
      const high = c.id === 3 ? levels.at(-1) : levels[1]
      html += rect(x + 0.4, y + 2, w - 0.8, high - y - 2.5) + rect(x + w - 4, (y + high) / 2, 2, 2, '#dbcca1')
    }
    if (decor && (!door || c.id !== 3)) {
      const base = levels.at(-3) ?? y
      for (let j = 0; j < 3; j++)
        html += rect(
          x + w * 0.2 + j,
          base + 1.65 + j * 3,
          w * 0.53,
          2.8,
          ['#fce0bd', '#b36135', '#c8c1ac'][j],
        )
    }
    return html
  })
  return (
    '<svg viewBox="0 0 ' +
    c.w +
    ' ' +
    c.h +
    '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    parts.join('') +
    '</svg>'
  )
}
