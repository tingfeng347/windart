import { random, clamp } from './math.js'

// Drawn in the same 256-unit square as a visitor's ink. Only the cutout is
// specified. The depth, facet planes and bevels are generated after sampling.
export const exhibits = [
  {
    zh: '归燕',
    en: 'Homeward',
    path: 'M8 232Q43 185 63 145Q39 137 9 109Q43 119 79 118C93 96 94 72 90 49L77 5Q137 41 141 99C157 94 165 80 183 82Q199 82 204 91L235 92L203 103Q193 117 163 127Q182 137 203 153Q237 183 252 229Q217 197 166 189Q131 184 104 153L78 162Q58 198 56 249L46 185Z',
  },
  {
    zh: '望月',
    en: 'Moon watcher',
    path: 'M68 222C60 185 59 147 98 107Q86 93 90 70L79 26L119 47Q142 39 157 43L190 13L186 61Q201 83 173 107Q191 144 186 204Q205 205 203 222Q182 234 89 232C38 242 9 211 18 175C26 145 49 139 40 119C35 107 48 99 57 114C71 137 36 160 36 184C32 204 47 221 68 222Z',
  },
  {
    zh: '蝶梦',
    en: 'Papillon',
    path: 'M122 103Q119 73 101 58Q100 50 107 54Q120 68 127 95Q133 68 147 52Q154 49 152 57Q136 75 133 103C161 68 213 7 242 31C255 59 230 114 194 138C236 161 213 215 176 214L161 236L161 208Q138 202 132 163Q131 196 127 198Q123 196 122 163Q115 202 92 208L92 236L77 214C40 215 17 161 59 138C23 114 -2 59 11 31C40 7 92 68 122 103Z',
  },
  {
    zh: '鲸落',
    en: 'Deep blue',
    path: 'M9 155Q31 111 109 122C162 129 180 101 190 83Q157 82 143 45Q181 45 201 61Q222 33 249 23Q246 68 213 84C198 192 147 203 108 199Q118 224 148 231Q103 238 83 198C40 196 6 184 9 155ZM42 161a5 5 0 1 0 10 0a5 5 0 1 0 -10 0',
  },
  {
    zh: '银杏',
    en: 'Ginkgo',
    path: 'M120 165C96 123 39 144 7 80Q14 51 42 49Q51 30 69 34Q76 19 101 24L117 51L116 20Q142 7 157 27Q185 19 194 42Q222 39 227 64Q252 75 248 101C194 137 161 116 134 165Q119 194 148 235L141 241Q113 205 120 165Z',
  },
]
export const finishes = [
  { zh: '拉丝黄铜', en: 'Brass' },
  { zh: '胡桃木', en: 'Walnut' },
  { zh: '雾面玻璃', en: 'Sea glass' },
]

export function hull(points) {
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const result = []
  function append(p, start) {
    while (result.length >= start + 2) {
      const a = result.at(-2),
        b = result.at(-1)
      if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0]) + 1e-9) break
      result.pop()
    }
    result.push(p)
  }
  for (const p of sorted) append(p, 0)
  result.pop()
  const k = result.length
  for (let i = sorted.length - 1; i >= 0; i--) append(sorted[i], k)
  result.pop()
  return result
}

// Intersect jittered Voronoi cells with a rasterized outline. Flood each
// component separately so two nearby pen strokes cannot share the same shard.
export function facets(alpha, side, seed) {
  const rand = random(seed)
  let left = side,
    right = 0,
    top = side,
    bottom = 0
  for (let i = 0; i < side * side; i++) {
    if (alpha[i] < 110) continue
    const x = i % side,
      y = Math.floor(i / side)
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x + 1)
    bottom = Math.max(bottom, y + 1)
  }
  const span = Math.max(bottom - top, right - left)
  if (span < 5) return []
  const pitch = span / 14,
    seg = 16
  const sites = Array.from({ length: seg * seg }, (_, i) => [
    left + ((i % seg) - 0.28 + rand() * 0.72) * pitch,
    top + (Math.floor(i / seg) - 0.28 + rand() * 0.72) * pitch,
  ])
  const tags = new Int16Array(side * side).fill(-1)
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      if (alpha[y * side + x] < 110) continue
      let best = Infinity
      const a = Math.round((x - left) / pitch),
        b = Math.round((y - top) / pitch)
      for (let j = Math.max(0, b - 1); j <= b + 1; j++)
        for (let i = Math.max(0, a - 1); i <= a + 1; i++) {
          const idx = i + j * seg,
            c = sites[idx]
          const dist = (c[0] - x) ** 2 + (c[1] - y) ** 2
          if (dist < best) {
            best = dist
            tags[y * side + x] = idx
          }
        }
    }
  const shards = []
  for (let i = 0; i < tags.length; i++) {
    if (tags[i] < 0) continue
    const id = tags[i],
      queue = [i],
      rows = new Map()
    tags[i] = -1
    while (queue.length) {
      const idx = queue.pop(),
        x = idx % side,
        y = Math.floor(idx / side)
      const row = rows.get(y)
      if (!row) rows.set(y, [x, x + 1])
      else {
        row[0] = Math.min(row[0], x)
        row[1] = Math.max(row[1], x + 1)
      }
      for (const neighbor of [x ? idx - 1 : -1, x < side - 1 ? idx + 1 : -1, idx - side, idx + side]) {
        if (tags[neighbor] === id) {
          queue.push(neighbor)
          tags[neighbor] = -1
        }
      }
    }
    const edge = []
    for (const [y, [a, b]] of rows) edge.push([a, y], [b, y], [a, y + 1], [b, y + 1])
    const polygon = hull(edge).map(([x, y]) => [
      ((x - (right + left) / 2) * 2.54) / span,
      (((top + bottom) / 2 - y) * 2.54) / span,
    ])
    if (polygon.length < 3) continue
    const mean = (k) => polygon.reduce((sum, p) => sum + p[k], 0) / polygon.length
    shards.push({
      polygon,
      x: mean(0),
      y: mean(1),
      depth: (rand() - 0.5) * 1.56,
      dx: (rand() - 0.5) * 1.44,
      dy: (rand() - 0.5) * 1.44,
      thickness: 0.045 + rand() * 0.065,
      tone: rand(),
    })
  }
  return shards
}

export function sculpture(shards, light) {
  // Lift each point along the light ray. Even tilted, thick pieces therefore
  // cast exactly their appointed polygon when both gimbals are at zero.
  const [lx, ly] = light
  return shards.map(({ polygon, x, y, depth, dx, dy, thickness, tone }) => {
    const z0 = depth - 0.48 * (lx * x + ly * y)
    function lift(u, v, dz) {
      const z = z0 + dx * (u - x) + dy * (v - y) + dz
      return [u + z * lx, v + z * ly, z]
    }
    const ring = (k, dz) => polygon.map(([a, b]) => lift(x + (a - x) * k, y + (b - y) * k, dz * thickness))
    const rings = [ring(0.92, -0.5), ring(1, -0.39), ring(1, 0.39), ring(0.92, 0.5)]
    return { rings, outline: [...rings[1], ...rings[2], ...rings[0], ...rings[3]], tone }
  })
}

// Mesh rotation order YXZ, identical to the visible sculpture. A directional
// light intersects the wall at (x - lx*z, y - ly*z) in local wall coordinates.
export function silhouette(pieces, [lx, ly], yaw, tilt) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    f = Math.cos(tilt),
    g = Math.sin(tilt)
  // At alignment, thick front and back faces coincide. Stabilize their sort
  // order below a fraction of a pixel before the convex hull discards ties.
  const stable = (v) => Math.round(v * 1e8) / 1e8
  return pieces.map(({ outline }) =>
    hull(
      outline.map(([x, y, z]) => {
        const v = z * f + y * g
        const d = v * c - x * s
        return [stable(x * c + v * s - lx * d), stable(y * f - z * g - ly * d)]
      }),
    ),
  )
}
export function agreement(target, cast) {
  let overlap = 0,
    area = 0
  for (let i = 3; i < target.length; i += 4) {
    overlap += Math.min(target[i], cast[i])
    area += Math.max(target[i], cast[i])
  }
  return area ? clamp(overlap / area) : 0
}
export function validInk(ink) {
  if (typeof ink === 'string') return [...ink].length === 1 && !!ink.trim()
  return (
    Array.isArray(ink) &&
    ink.length > 0 &&
    ink.length <= 96 &&
    ink.every(
      (line) =>
        Array.isArray(line) &&
        line.length >= 2 &&
        line.length <= 1024 &&
        line.length % 2 === 0 &&
        line.every((x) => Number.isFinite(x) && x >= 0 && x <= 256),
    )
  )
}
