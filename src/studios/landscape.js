import { random, clamp, mix, smooth, colorMix, TAU } from './math.js'

// All coordinates use a 1,000-unit tall sheet. The same scene can be
// printed, or re-composed vertically on a phone without cropping the sun.
const worlds = [
  ['#88bdc6', '#ffe4ad', '#ed5939', '#f0b17a', '#80777b', '#455a67', '#204654', '#123842', '#0a262c'],
  ['#8dcacb', '#ffe0b7', '#fff1c8', '#f8a37f', '#b58281', '#456e80', '#255668', '#123f51', '#0b2b36'],
  ['#ee9a67', '#ffe2a5', '#fff2c9', '#ed8b55', '#cc5641', '#963f40', '#70323c', '#412339', '#27172c'],
]
const dusk = [
  '#e87770',
  '#ffc478',
  '#fff4b4',
  '#ee835e',
  '#a95254',
  '#74465a',
  '#423950',
  '#292941',
  '#171c33',
]
const night = [
  '#0c193b',
  '#7c98ae',
  '#fff3bb',
  '#7993ad',
  '#4e6c87',
  '#334d68',
  '#203853',
  '#132742',
  '#0a172a',
]
export function palette(w) {
  const t = smooth((w.sun[1] - 0.24) / 0.385)
  return worlds[w.place].map((c, i) =>
    w.night
      ? colorMix(
          night[i],
          ['#292053', '#d496a4', '#ffe1a6', '#9a6d92', '#5e557e', '#414267', '#2a2c53', '#181e37', '#10132d'][
            i
          ],
          t,
        )
      : colorMix(c, dusk[i], t),
  )
}
function stroke(c, points, ink, width = 1, fill = false) {
  c.beginPath()
  c.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i])
  if (fill) {
    c.closePath()
    c.fillStyle = ink
    c.fill()
  } else {
    c.strokeStyle = ink
    c.lineWidth = width
    c.stroke()
  }
}
const poly = (c, pts, ink) => stroke(c, pts, ink, 1, true)
function circle(c, x, y, r, ink) {
  c.fillStyle = ink
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function wash(c, a, b, stops) {
  const g = c.createLinearGradient(0, a, 0, b)
  for (let i = 0; i < stops.length; i++) g.addColorStop(i / (stops.length - 1), stops[i])
  return g
}
function noise(seed) {
  const rng = random(seed)
  const table = Array.from({ length: 1024 }, () => rng() * 2 - 1)
  return (x) => {
    const i = Math.floor(x),
      t = smooth(x - i)
    return mix(table[i & 1023], table[(i + 1) & 1023], t)
  }
}
function flecks(c, w, h, seed, count, skyInk) {
  const rng = random(seed + 552)
  for (let i = 0; i < count; i++) {
    const x = rng() * w,
      y = rng() * h
    circle(c, x, y, rng() ** 4 * 1.5 + 0.25, skyInk + (rng() > 0.8 ? 'cc' : '7f'))
    if (i % 41 === 0) {
      rect(c, x - 4, y, 8, 0.65, skyInk + '91')
      rect(c, x, y - 4, 0.65, 8, skyInk + '91')
    }
  }
}
function sky(c, w, s, p, rng) {
  const [sx, sy] = [s.sun[0] * w, s.sun[1] * 1000],
    r = Math.min(w * 0.151, 136)
  const [top, haze, sun] = p
  rect(c, 0, 0, w, 720, wash(c, 0, 590, [top, colorMix(top, haze, 0.64), haze]))
  const halo = c.createRadialGradient(sx, sy, r * 0.75, sx, sy, r * 3.4)
  halo.addColorStop(0, sun + '43')
  halo.addColorStop(1, sun + '00')
  rect(c, 0, 0, w, 750, halo)
  if (s.night) flecks(c, w, 520, s.seed, Math.round(w * 0.28), '#fff5d5')
  circle(c, sx, sy, r, wash(c, sy - r, sy + r, [sun, colorMix(sun, haze, 0.16)]))
  if (s.night) {
    c.save()
    c.beginPath()
    c.arc(sx, sy, r, 0, TAU)
    c.clip()
    for (let i = 0; i < 35; i++) {
      const angle = rng() * TAU,
        q = Math.sqrt(rng()) * r
      circle(c, sx + q * Math.cos(angle), sy + q * Math.sin(angle), rng() * 0.21 * r, top + '0b')
    }
    c.restore()
  }
  // Lacquered, elongated cloud banks with little detached ribbons.
  for (let i = 0; i < 15; i++) {
    const x = (rng() * 1.3 - 0.15) * w,
      y = 110 + rng() * 420
    const span = (0.12 + rng() * 0.36) * Math.min(w, 1860)
    const high = (4 + rng() * 30) * clamp(w / 1280, 0.43, 1)
    const points = [[x - span / 2, y]]
    for (let j = 0; j <= 90; j++) {
      const t = j / 90
      const crest = Math.sin(t * Math.PI) ** 2
      const bumps = 1 + 0.46 * Math.sin(16 * t + i) + 0.31 * Math.sin(34 * t) + 0.17 * Math.sin(61 * t + i)
      points.push([x + (t - 0.5) * span, y - high * crest * bumps])
    }
    const tint = s.night ? haze + '35' : '#fff6d8a8'
    points.push([x + span * 0.53, y + 1.3], [x - span * 0.32, y + 1.3])
    poly(c, points, tint)
    for (let j = 0; j < 4; j++)
      rect(
        c,
        x - span * (0.4 + rng() * 0.26),
        y + rng() * 12,
        span * (0.3 + 0.7 * rng()),
        0.2 + rng() * 2.3,
        tint,
      )
  }
}
function profile(w, state, layer, base, variation, roughness) {
  const rng = noise(state.seed + 101 * layer)
  const ridge = state.ridge
  const world = state.place
  const count = Math.ceil(w * 1.15)
  const points = []
  const anchors =
    world === 0
      ? [
          0.54, 0.42, 0.46, 0.35, 0.22, 0.39, 0.436, 0.57, 0.53, 0.46, 0.385, 0.44, 0.32, 0.39, 0.31, 0.44,
          0.5,
        ]
      : world === 1
        ? [0.45, 0.56, 0.59, 0.55, 0.6, 0.69, 0.7, 0.668, 0.66, 0.59, 0.55, 0.6, 0.56, 0.44, 0.47, 0.5, 0.43]
        : [
            0.43, 0.48, 0.51, 0.47, 0.41, 0.48, 0.52, 0.5, 0.47, 0.55, 0.51, 0.46, 0.47, 0.41, 0.46, 0.39,
            0.39,
          ]
  const pivot = (x, arr) => {
    const n = x * (arr.length - 1),
      i = Math.floor(n)
    return mix(arr[i], arr[Math.min(i + 1, arr.length - 1)], n - i)
  }
  for (let i = 0; i <= count; i++) {
    const x = i / count,
      xx = x * w
    let y = base + variation * rng(3.2 * x + 0.6)
    y += variation * (0.37 * rng(9 * x + layer) + 0.19 * rng(17 * x))
    let jag = 0
    for (let o = 0; o < 6; o++) jag += rng(x * 24 * 2 ** o + layer * 9) * 0.58 ** o
    if (layer === 2) {
      const primary = mix(490, pivot(x, anchors) * 1000, clamp(w / 1200, 0.59, 1)) + rng(x * 4) * 41
      const n = x * (ridge.length - 1),
        j = Math.floor(n)
      const a = ridge[j] || primary,
        b = ridge[Math.min(j + 1, ridge.length - 1)] || primary
      y = mix(a, b, n - j)
    }
    points.push([xx, y + jag * roughness])
  }
  return points
}
function range(c, w, s, p, index, ground, tint, base, amplitude, rough, detail = false) {
  const line = profile(w, s, index, base, amplitude, rough)
  const rng = random(s.seed + index * 371)
  const snow = colorMix(p[1], s.night ? '#9eaec2' : '#fff9ed', 0.65)
  const horizon = ground === 1001 ? 1001 : ground
  poly(c, [...line, [w, horizon], [0, horizon]], tint)
  if (detail) {
    c.save()
    c.clip()
    const face = colorMix(p[5], p[1], s.night ? 0.16 : 0.29)
    const lightSide = s.sun[0]
    for (let i = 0; i < line.length - 12; i += Math.ceil(4 + rng() * 19)) {
      const [x, y] = line[i]
      const direction = x / w < lightSide ? 1 : -1
      const len = 42 + rng() * 211
      const dx = direction * len * (0.38 + 0.86 * rng())
      const end = line[Math.min(i + Math.round(rng() * 36 + 4), line.length - 1)]
      const rise = end[1] - y
      const color = rise * direction > 0 ? face : p[5]
      const pts = [[x, y - 4], end]
      for (let j = 1; j <= 8; j++) {
        const t = j / 8
        pts.push([mix(end[0], x + dx, t) + rng() * 13, y + t * len + mix(rise, 0, t)])
      }
      for (let j = 6; j >= 1; j--) {
        const t = j / 8
        pts.push([x + dx * t - rng() * 11, y + t * len])
      }
      poly(c, pts, color + (rise * direction > 0 ? 'a0' : '95'))
      if (s.place === 0 && y < 416) {
        const depth = clamp((425 - y) * (0.21 + 0.62 * rng()), 6, 98)
        const tip = [[x, y - 3], end]
        for (let j = 1; j <= 8; j++) {
          const t = j / 8
          tip.push([mix(end[0], x, t) + direction * rng() * depth * 0.85, mix(end[1], y, t) + rng() * depth])
        }
        poly(c, tip, snow + (rise * direction > 0 ? 'd6' : '7b'))
      }
    }
    for (let j = 0; j < w * 0.48; j++) {
      const [x, y] = line[Math.floor(rng() * line.length)],
        len = 4 + rng() * 60
      stroke(
        c,
        [
          [x, y],
          [x + len * (x / w < lightSide ? 0.7 : -0.7), y + len],
        ],
        p[0] + '36',
        0.35 + rng() * 0.7,
      )
    }
    c.restore()
  }
  return line
}
function fir(c, x, y, h, ink, rng, close = false) {
  const ratio = 0.15 + rng() * 0.11,
    lean = (rng() - 0.5) * h * 0.08
  const tiers = close ? 24 : 8
  const tree = [[x + lean, y - h]]
  for (const side of [1, -1]) {
    for (let i = 0; i < tiers; i++) {
      const t = 0.07 + (0.85 / tiers) * (side === 1 ? i : tiers - 1 - i)
      const envelope = h * ratio * t ** 0.81 * (1 - 0.14 * t) * (0.62 + 0.5 * rng())
      const yy = y - (1 - t) * h
      const center = x + (1 - t) * lean
      const branch = [[center + side * envelope * 0.12, yy - 0.074 * h]]
      if (close)
        for (let j = 1; j <= 8; j++) {
          const u = j / 8
          const py = yy + h * (0.034 * u - 0.04 * Math.sin(u * Math.PI))
          branch.push(
            [center + side * u * envelope, py - h * rng() * 0.046],
            [center + side * (u - 0.08) * envelope, py],
          )
        }
      branch.push(
        [center + side * envelope, yy + h * rng() * 0.052],
        [center + side * envelope * 0.14, yy + 0.012 * h],
      )
      tree.push(...(side === 1 ? branch : branch.reverse()))
    }
    if (side === 1) tree.push([x + h * 0.014, y], [x - h * 0.014, y])
  }
  const scale = c.canvas.height / 1000
  if (typeof ink === 'string' || c.canvas.width >= c.canvas.height || scale >= 1 || h * scale >= tiers) {
    poly(c, tree, ink)
    return
  }
  // When shrinking a portrait below the native sheet size, a gradient fir
  // with subpixel tiers can knock out Skia's GPU context. Retain its entire
  // outline as a clip. Full-size prints keep their original antialiasing.
  c.save()
  c.beginPath()
  for (const [u, v] of tree) c.lineTo(u, v)
  c.closePath()
  c.clip()
  rect(c, x - h, y - 2 * h, 2 * h, 3 * h, ink)
  c.restore()
}
function woods(c, line, p, start, end, rng, close = false) {
  for (let i = 0; i < line.length;) {
    const [x, y] = line[i]
    const h = mix(start, end, rng() ** 2)
    fir(c, x, y + 3, h, p, rng, close)
    i += Math.max(1, Math.round(h * (close ? 0.52 : 0.17)))
  }
}
function water(c, w, s, p, rng) {
  const h = 667
  const sx = s.sun[0] * w
  const lakeTop = colorMix(p[0], p[1], 0.48)
  rect(c, 0, h, w, 1000 - h, wash(c, h, 977, [lakeTop, colorMix(p[0], p[6], 0.34), p[6]]))
  // Each broken line of reflected pigment samples the skyline independently.
  const mirror = document.createElement('canvas')
  mirror.width = Math.ceil(w)
  mirror.height = 405
  mirror
    .getContext('2d')
    .drawImage(
      c.canvas,
      0,
      (c.canvas.height * (h - 405)) / 1000,
      c.canvas.width,
      c.canvas.height * 0.405,
      0,
      0,
      mirror.width,
      405,
    )
  c.save()
  for (let y = 0; y < 334; y += 2) {
    const depth = y / 334
    c.globalAlpha = 0.59 - depth * 0.39
    const src = clamp(403 - y * 1.1 - rng() * 6, 0, 402)
    const off = (rng() - 0.5) * (7 + 50 * depth)
    c.drawImage(mirror, 0, src, mirror.width, 2, -21 + off, y + h, w + 42, 2)
  }
  c.restore()
  for (let i = 0; i < 2200; i++) {
    const t = rng() ** 1.4,
      x = rng() * w,
      y = h + t * (1000 - h)
    const glint = Math.abs(x - sx) / Math.min(w * 0.14, 229) < rng() ** 2
    const ink = glint ? p[1] + 'd8' : rng() > 0.4 ? p[1] + '59' : p[7] + '40'
    rect(c, x, y, 2 + rng() * 54 * (t + 0.3), 0.4 + rng() * (0.8 + t * 1.7), ink)
  }
}
function island(c, w, side, y, span, rise, color, seed) {
  const f = noise(seed)
  const points = []
  const n = Math.ceil(span)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const crest = (1 - t) ** 0.69 * (0.86 + 0.18 * f(t * 3) + 0.09 * f(t * 8) + 0.018 * f(70 * t))
    points.push([side === 1 ? t * span : w - t * span, y - rise * crest])
  }
  poly(c, [...points, [side === 1 ? 0 : w, y]], color)
  return points
}
function cottage(c, x, y, k, p, night) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  const wall = '#9c492f',
    shadow = p[8],
    window = night ? '#ffdb82' : '#ffe6a1'
  rect(c, -44, -32, 86, 35, shadow)
  poly(
    c,
    [
      [-43, 0],
      [-43, -31],
      [-21, -55],
      [2, -31],
      [2, 0],
    ],
    wall,
  )
  for (let i = 0; i < 14; i++) rect(c, -42 + i * 3, -29, 0.7, 28, '#321b1766')
  poly(
    c,
    [
      [-22, -57],
      [24, -57],
      [51, -28],
      [-1, -28],
    ],
    shadow,
  )
  stroke(
    c,
    [
      [-49, -27],
      [-22, -57],
      [22, -57],
      [52, -27],
    ],
    '#ffbd7a',
    3,
  )
  stroke(
    c,
    [
      [-22, -57],
      [2, -27],
    ],
    '#271819',
    3,
  )
  rect(c, 23, -66, 7, 17, shadow)
  rect(c, -28, -17, 12, 18, shadow)
  rect(c, -26, -41, 8, 7, window)
  for (const q of [-37, -10, 9, 30]) {
    rect(c, q, -24, 7, 10, window)
    rect(c, q + 3, -24, 1, 10, shadow)
    rect(c, q, -19, 7, 1, shadow)
  }
  if (night) {
    const halo = c.createRadialGradient(-6, -20, 0, -6, -20, 80)
    halo.addColorStop(0, '#ffbb4244')
    halo.addColorStop(1, '#ffab3800')
    rect(c, -95, -100, 180, 160, halo)
  }
  c.restore()
}
function boat(c, x, y, k, p, red) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  const sail = red ? '#df4d2f' : '#fff4cf'
  poly(
    c,
    [
      [-25, -5],
      [25, -6],
      [17, 0],
      [-17, 0],
    ],
    p[8],
  )
  rect(c, 0, -64, 1.6, 60, p[8])
  poly(
    c,
    [
      [-2, -61],
      [-2, -9],
      [-23, -9],
    ],
    sail,
  )
  poly(
    c,
    [
      [4, -50],
      [5, -10],
      [18, -13],
    ],
    '#ffedc1',
  )
  poly(
    c,
    [
      [1, -65],
      [15, -61],
      [1, -59],
    ],
    '#fa451f',
  )
  for (let j = 0; j < 6; j++)
    rect(c, -16 + Math.sin(j * 5) * 5, j * 4 + 2, 30 - j * 3, 1.4, j < 3 ? p[8] + 'a9' : sail + '9a')
  c.restore()
}
function lighthouse(c, x, y, k, p) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  const ash = p[8],
    white = '#f8e2b7',
    red = '#e5492d'
  poly(
    c,
    [
      [-20, 2],
      [-12, -105],
      [12, -105],
      [20, 2],
    ],
    white,
  )
  poly(
    c,
    [
      [-15, -68],
      [-14, -87],
      [14, -87],
      [15, -68],
    ],
    red,
  )
  poly(
    c,
    [
      [-18, -23],
      [-17, -43],
      [17, -43],
      [18, -23],
    ],
    red,
  )
  poly(
    c,
    [
      [8, -103],
      [12, -103],
      [20, 0],
      [7, 0],
    ],
    '#17172444',
  )
  rect(c, -19, -111, 38, 7, ash)
  rect(c, -12, -134, 24, 24, ash)
  rect(c, -9, -130, 18, 16, '#ffea98')
  rect(c, -1, -133, 2, 20, ash)
  poly(
    c,
    [
      [-17, -133],
      [0, -151],
      [17, -133],
    ],
    red,
  )
  rect(c, -1, -161, 2, 12, ash)
  rect(c, -3, -61, 6, 11, ash)
  rect(c, -4, -18, 8, 18, ash)
  c.restore()
}
function coast(c, w, s, p, rng) {
  const k = clamp(w / 1380, 0.54, 1.12)
  if (!s.place) {
    const far = island(c, w, 1, 715, w * 0.46, 105, p[6], s.seed + 22)
    woods(c, far, p[6], 4, 46, rng)
    const bank = island(c, w, -1, 774, w * 0.428, 137, p[7], s.seed * 2)
    woods(
      c,
      bank.filter((a) => a[0] > 0.79 * w),
      p[7],
      20,
      116,
      rng,
    )
    woods(
      c,
      bank.filter((a) => a[0] < 0.711 * w),
      p[7],
      3,
      32,
      rng,
    )
    const site = bank[Math.floor(bank.length * 0.58)]
    cottage(c, site[0], site[1] + 3, k, p, s.night)
    boat(c, w * 0.51, 780, k * 0.84, p, true)
    boat(c, w * 0.405, 736, k * 0.38, p, false)
  } else {
    const shoal = island(c, w, -1, 755, w * 0.32, 201, p[6], s.seed + 65)
    const head = shoal[Math.floor(shoal.length * 0.66)]
    lighthouse(c, head[0], head[1] + 2, k, p)
    for (let i = 0; i < 52; i++) {
      const [x, y] = shoal[Math.floor(rng() * shoal.length)]
      poly(
        c,
        [
          [x, y],
          [x - 15, y + 36],
          [x - 20, y + 61],
          [x - 3, y + 45],
        ],
        p[8] + '4c',
      )
    }
    boat(c, w * 0.34, 792, k * 1.28, p, false)
    boat(c, w * 0.56, 721, k * 0.54, p, true)
    boat(c, w * 0.62, 749, k * 0.34, p, false)
    for (let i = 0; i < 42; i++) rect(c, w * (0.66 + rng() * 0.33), 755 + rng() * 7, rng() * 40, 1.7, p[1])
  }
}
function dunes(c, w, p, rng, seed) {
  for (let i = 0; i < 4; i++) {
    const y = 585 + i * 76
    const h = profile(w, { place: 2, seed }, 6 + i, y, 41, 1.2)
    const shade = colorMix(p[4 + i], p[3], 0.58)
    poly(c, [...h, [w, 1002], [0, 1002]], wash(c, y - 70, y + 99, [shade, p[i + 4]]))
    for (let a = 0; a < 5; a++) {
      const index = Math.floor(((a + 0.35 * rng()) * h.length) / 5)
      const [x, v] = h[index]
      c.beginPath()
      c.moveTo(x, v)
      c.bezierCurveTo(x + w * 0.15, v + 91, x + w * 0.16, v - 45, x + w * 0.39, v + 107)
      c.lineTo(x + w * 0.13, v + 113)
      c.closePath()
      c.fillStyle = p[6] + '7d'
      c.fill()
    }
    if (i === 2) {
      for (let j = 0; j < 4; j++) {
        const [x, top] = h[Math.floor(h.length * (0.36 + j * 0.069))]
        c.save()
        c.translate(x, top + 2)
        const k = Math.min(1, w / 1090)
        c.scale(k, k)
        poly(
          c,
          [
            [-17, -20],
            [-21, -27],
            [-14, -23],
            [-10, -36],
            [-3, -33],
            [0, -38],
            [11, -27],
            [16, -24],
            [20, -48],
            [29, -44],
            [27, -40],
            [23, -41],
            [22, -21],
            [15, -15],
            [10, -15],
            [8, -1],
            [6, 0],
            [4, -15],
            [-9, -16],
            [-13, 0],
            [-16, 0],
            [-15, -19],
          ],
          p[8],
        )
        if (j % 2 === 1) {
          circle(c, 0, -44, 4, p[8])
          rect(c, -4, -42, 7, 12, p[8])
        }
        c.restore()
      }
    }
  }
}

function foreground(c, w, s, p, rng) {
  const isForest = s.place === 0
  const samples = profile(w, s, 14, 890, 26, 3)
  const profilePoints = samples.map(([x, y]) => {
    const t = x / w
    const rise = Math.max(0, (0.23 - t) * 900) + Math.max(0, (t - 0.8) * 526)
    return [x, y - rise * (isForest ? 1 : s.place === 1 ? 0.62 : 0.28) + 35 * Math.sin(t * Math.PI)]
  })
  poly(c, [...profilePoints, [w, 1020], [0, 1020]], p[8])
  if (isForest) {
    for (let i = 0; i < profilePoints.length; i += 6) {
      const [x, y] = profilePoints[i]
      const length = 20 + Math.pow(Math.abs(x / w - 0.5) * 2, 3.5) * 220
      fir(c, x, y + 13, length * (0.24 + 0.65 * rng()), p[8], rng)
    }
    for (const [x, h] of [
      [0.016, 318],
      [0.065, 444],
      [0.118, 305],
      [0.168, 191],
      [0.241, 129],
      [0.994, 422],
      [0.95, 358],
      [0.9, 276],
      [0.86, 219],
      [0.776, 135],
    ]) {
      const [u, v] = profilePoints[Math.floor(x * profilePoints.length)]
      fir(c, u, v + 36, h * clamp(w / 1360, 0.54, 1), p[8], rng, true)
    }
  }
  for (let i = 0; i < w / 2; i++) {
    const [x, y] = profilePoints[Math.floor(rng() * profilePoints.length)]
    const h = 1 + rng() ** 2 * (isForest ? 22 : s.place === 1 ? 55 : 32)
    const dx = (rng() - 0.7) * h
    stroke(
      c,
      [
        [x, y + 5],
        [x + dx * 0.3, y - h * 0.67],
        [x + dx, y - h],
      ],
      p[8],
      0.4 + rng() * 1.7,
    )
    if (s.place !== 0 && rng() > 0.73) circle(c, x + dx, y - h, rng() * 2.5, p[8])
  }
  rect(c, 0, 761, w, 239, wash(c, 761, 1000, [p[8] + '00', p[8] + '52', p[8] + 'd7']))
}
let grain
function paper(c, w) {
  if (!grain) {
    grain = document.createElement('canvas')
    grain.width = grain.height = 260
    const g = grain.getContext('2d'),
      data = g.createImageData(260, 260),
      rng = random(601)
    for (let i = 0; i < data.data.length; i += 4) {
      const n = rng() > 0.5 ? 255 : 0
      data.data[i] = data.data[i + 1] = data.data[i + 2] = n
      data.data[i + 3] = rng() * 35
    }
    g.putImageData(data, 0, 0)
  }
  c.save()
  c.globalCompositeOperation = 'overlay'
  c.fillStyle = c.createPattern(grain, 'repeat')
  c.fillRect(0, 0, w, 1000)
  c.restore()
}
export function landscapeArt(canvas, s) {
  const c = canvas.getContext('2d')
  const w = (canvas.width / canvas.height) * 1000
  c.setTransform(canvas.height / 1000, 0, 0, canvas.height / 1000, 0, 0)
  const p = palette(s),
    rng = random(s.seed)
  sky(c, w, s, p, rng)
  range(c, w, s, p, 1, 1001, colorMix(p[1], p[3], 0.52), s.place === 0 ? 438 : 511, 52, 15)
  range(
    c,
    w,
    s,
    p,
    2,
    1001,
    wash(c, 270, 665, [p[5], p[4], colorMix(p[4], p[1], 0.55)]),
    0,
    0,
    s.place === 2 ? 8 : 15,
    true,
  )
  if (s.place === 2) dunes(c, w, p, rng, s.seed)
  else {
    const forest = s.place === 0
    for (let j = 0; j < 3; j++) {
      const tint = wash(c, 440 + j * 76, 690, [p[j + 4], colorMix(p[j + 5], p[1], 0.15)])
      const line = range(
        c,
        w,
        s,
        p,
        3 + j,
        1001,
        tint,
        forest ? 526 + 56 * j : 606 + j * 47,
        forest ? 65 : 42,
        forest ? 4 : 5,
      )
      if (forest) woods(c, line, tint, 2, 9 + j * 4, rng)
      if (j !== 2)
        rect(c, 0, 503 + j * 59, w, 180, wash(c, 503 + j * 59, 657 + j * 59, [p[1] + '00', p[1] + '81']))
    }
    water(c, w, s, p, rng)
    coast(c, w, s, p, rng)
  }
  foreground(c, w, s, p, rng)
  paper(c, w)
}
export function life(canvas, s, time, overlay = false) {
  const c = canvas.getContext('2d'),
    w = (canvas.width / canvas.height) * 1000,
    p = palette(s)
  c.setTransform(canvas.height / 1000, 0, 0, canvas.height / 1000, 0, 0)
  if (overlay) c.clearRect(0, 0, w, 1000)
  const wind = (time * 0.016 + 0.08) % 1
  const flock = s.place === 1 ? 0.55 : 0.31
  for (let i = 0; i < 8; i++) {
    const x = (flock + wind) * w + i * 24 - w * Math.floor(flock + wind)
    const y = 245 - 39 * Math.sin(0.6 * i + 0.72 * time * 0.19) - 9 * Math.cos(i * 3)
    const k = (0.56 + 0.48 * Math.sin(i * 0.715) ** 2) * Math.min(1, w / 850)
    const flap = 3 + Math.sin(i * 1.6 + time * 4) * 3
    c.beginPath()
    c.moveTo(x - k * 11, y - k * flap)
    c.quadraticCurveTo(x - 3 * k, y - k * (flap + 1), x, y)
    c.quadraticCurveTo(x + 3 * k, y - k * (flap + 3), x + k * 11, y - k * flap - 2)
    c.strokeStyle = p[8] + 'da'
    c.lineWidth = 1.7 * k
    c.stroke()
  }
  if (s.place !== 2) {
    const rng = random(s.seed + 90)
    for (let n = 0; n < 150; n++) {
      const x = (0.24 + rng() * 0.39) * w,
        y = 770 + rng() * 98
      const alpha = Math.sin(n + time * 1.9) * 0.5 + 0.5
      c.globalAlpha = alpha ** 3 * 0.87
      rect(c, x, y, alpha * 18, 0.7 + rng() * 1.9, '#fff2c4')
    }
    c.globalAlpha = 1
  }
}
