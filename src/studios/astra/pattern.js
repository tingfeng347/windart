import { PI, sin, cos, clamp, point } from './materials.js'

// Neutral-axis distance along each limb (mm), bend allowance, angle.
// The 180° return keeps its 16.336 mm developed length throughout unfolding.
export const bends = {
  left: [
    [57.1, 2.8, -90],
    [68.3, 2.8, 90],
  ],
  right: [
    [31.0, 2.6, -47],
    [46.8, 2.6, 47],
    [79.1, 16.336, 180],
  ],
  sensor: [
    [11.9, 2.5, 90],
    [23.2, 2.5, -90],
  ],
  tail: [[13.2, 1.9, -55]],
}

export function axialFrame(limb, distance, flat) {
  let a = 0,
    z = 0,
    u = 0,
    cursor = 0
  for (const [start, length, degrees] of bends[limb]) {
    if (distance <= start) break
    const gap = start - cursor
    u += gap * cos(a)
    z += gap * sin(a)
    const k = (((degrees * PI) / 180) * (1 - flat)) / length
    const ds = Math.min(distance - start, length)
    const b = a + ds * k
    if (Math.abs(k) < 1e-8) {
      u += ds * cos(a)
      z += ds * sin(a)
    } else {
      u += (sin(b) - sin(a)) / k
      z += (cos(a) - cos(b)) / k
    }
    a = b
    cursor = start + ds
  }
  u += (distance - cursor) * cos(a)
  z += (distance - cursor) * sin(a)
  return { u, z, a }
}

export function frame(x, y, limb, flat) {
  const vertical = limb === 'sensor' || limb === 'tail'
  const d = vertical ? y : x
  const sign = Math.sign(d) || 1
  const { u, z, a } = axialFrame(limb, Math.abs(d), flat)
  return vertical
    ? { pos: point(x, sign * u, z), normal: point(0, -sign * sin(a), cos(a)), rot: [sign * a, 0, 0] }
    : { pos: point(sign * u, y, z), normal: point(-sign * sin(a), 0, cos(a)), rot: [0, -sign * a, 0] }
}

// Coordinates are taken from the proportions of the original unfolded view.
// Each row is [station, lower edge, upper edge] in the undeveloped strips.
export const strips = [
  {
    name: 'main',
    stations: [
      [-95, -11.45, -4.6],
      [-91.7, -11.45, -4.6],
      [-91.4, -10.28, -5.71],
      [-84.6, -10.28, -5.71],
      [-81.4, -11.78, -4.22],
      [-52, -11.78, -4.22],
      [-44, -3.78, 3.78],
      [109, -3.78, 3.78],
      [125, -19.78, -12.22],
      [137, -19.78, -12.22],
      [140.6, -18.3, -13.7],
      [149.7, -18.3, -13.7],
      [150, -19.45, -12.55],
      [153.3, -19.45, -12.55],
    ],
  },
  {
    name: 'sensor',
    stations: [
      [3.78, -28.52, -17.48],
      [4.1, -27.48, -18.52],
      [4.9, -26.76, -19.24],
      [5.88, -26.45, -19.55],
      [36.9, -26.45, -19.55],
      [39.5, -27.76, -18.24],
      [45.75, -27.76, -18.24],
      [46.25, -27.25, -18.75],
    ],
  },
  {
    name: 'tail',
    stations: [
      [-36.2, -3.55, 3.55],
      [-35.95, -3.8, 3.8],
      [-29.6, -3.8, 3.8],
      [-28.95, -3.42, 3.42],
      [-27.5, -3.42, 3.42],
      [-26.85, -3.8, 3.8],
      [-5.75, -3.8, 3.8],
      [-4.85, -4.05, 4.05],
      [-4.12, -4.8, 4.8],
      [-3.78, -5.76, 5.76],
    ],
  },
]

export const regions = Object.entries(bends).flatMap(([key, items]) =>
  items.map(([p, length, angle]) => {
    const h = key === 'sensor' ? 3.45 : 3.78
    if (key === 'tail') return [-h, -p - length, h * 2, length, angle]
    if (key === 'sensor') return [-23 - h, p, h * 2, length, angle]
    return [key === 'left' ? -p - length : p, key === 'left' ? -11.78 : -3.78, length, h * 2, angle]
  }),
)

export function stripSamples(strip) {
  const { name, stations } = strip
  const vertical = name !== 'main'
  const result = []
  for (let i = 1; i < stations.length; i++) {
    const [a, low, high] = stations[i - 1],
      [b, lo, hi] = stations[i]
    const positions = new Set([a, b])
    const count = Math.ceil((b - a) / 1.3)
    for (let n = 1; n < count; n++) positions.add(a + ((b - a) * n) / count)
    for (const limb of vertical ? [name] : ['left', 'right']) {
      const direction = limb === 'left' || limb === 'tail' ? -1 : 1
      for (const [p, len, angle] of bends[limb]) {
        const steps = Math.ceil(Math.abs(angle) / 3.25)
        for (let j = 0; j <= steps; j++) {
          const s = direction * (p + (len * j) / steps)
          if (s > a && s < b) positions.add(s)
        }
      }
    }
    for (const d of [...positions].sort((x, y) => x - y)) {
      if (d === a && i !== 1) continue
      const f = (d - a) / (b - a)
      const l = low + f * (lo - low),
        r = high + f * (hi - high)
      const limb = vertical ? name : d < 0 ? 'left' : 'right'
      const zone = bends[limb].some(
        ([p, len]) => Math.abs(d) >= p - 0.0001 && Math.abs(d) <= p + len + 0.0001,
      )
      result.push({
        limb,
        d,
        zone,
        edges: vertical
          ? [
              [r, d],
              [l, d],
            ]
          : [
              [d, l],
              [d, r],
            ],
      })
    }
  }
  return result
}

function outline(strip) {
  const edges = strip.stations.map(([t, lo, hi]) =>
    strip.name === 'main'
      ? [
          [t, lo],
          [t, hi],
        ]
      : [
          [lo, t],
          [hi, t],
        ],
  )
  return (
    'M' +
    edges
      .map((row) => row[0])
      .concat(edges.reverse().map((row) => row[1]))
      .join('L') +
    'Z'
  )
}
export function patternSheet() {
  const pin = (x, y, X, Y, description, small, right = false) => {
    const s = right ? -1 : 1
    const pos = X + s * 14
    const a = right ? 'end' : 'start'
    return `<path d="M${x} ${y} L${X - s * 20} ${Y}H${X}" stroke="#786444" fill="none"/>
      <circle fill="#56350e" cx="${x}" cy="${y}" r="3.5"/>
      <text x="${pos}" y="${Y}" font-size="17" font-weight="600" text-anchor="${a}">${description}</text>
      <text x="${pos}" y="${Y + 20}" font-size="14" fill="#6a6861" text-anchor="${a}">${small}</text>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1260 560" role="img" aria-label="柔性电路示意展开图">
    <title>F248 · Reconstructed flexible circuit flat pattern · For illustration only</title>
    <rect width="1260" height="560" fill="#fffdfa"/>
    <g font-family="Arial,sans-serif" fill="#28271f">
    <text x="48" y="56" font-weight="600" font-size="25">Flat pattern</text>
    <rect x="1012" y="39" width="21" height="14" rx="2" fill="#d67a27"/>
    <text x="1044" y="52" font-size="17">8 bend areas</text>
    <g class="draft-lines" transform="translate(504 298) scale(4.3 -4.3)">
    ${strips.map((s) => `<path d="${outline(s)}" fill="#f8db9a" stroke="#83531f" stroke-width=".26"/>`).join('')}
    ${regions.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#d67a27"/>`).join('')}
    <g fill="#2c3435">
    <rect x="-94.6" y="-10.65" width="2.3" height="5.25" rx=".38"/>
    <rect x="-24.8" y="41.5" width="3.6" height="2.8" rx=".28"/></g>
    <rect x="150" y="-19.45" width="3.3" height="6.9" fill="#bcc6c7"/>
    ${Array.from({ length: 12 }, (_, i) => `<rect x="${-3.3 + i * 0.56}" y="-36.12" width=".42" height="4.15" fill="#cc861e"/>`).join('')}
    </g>
    <g class="draft-dims">
    ${pin(102, 332, 151, 204, 'Board-to-board', 'J1  ·  22-pin socket')}
    ${pin(405, 113, 480, 100, 'Sensor block', 'U1  ·  3.6 × 2.8 mm')}
    ${pin(504, 444, 596, 459, 'Exposed copper', '12 edge contacts')}
    ${pin(879, 298, 833, 194, '180° return', '16.336 mm bend allowance', true)}
    ${pin(1156, 367, 1092, 457, 'Steel stiffener', 'Back surface', true)}
    </g>
    <path d="M48 506H1212" fill="none" stroke="#d7d4cd"/>
    <text x="48" y="539" font-size="13" letter-spacing="1.1" fill="#676259">F248   /   RECONSTRUCTED STUDY    ·    NOT FOR PRODUCTION</text>
    <text x="1212" y="539" text-anchor="end" font-size="13">TOP VIEW   /   01</text>
    </g></svg>`
}
