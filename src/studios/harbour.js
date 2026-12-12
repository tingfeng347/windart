import { TAU, clamp, colorMix, random, mix } from './math.js'
import { stations, routes } from './railway.js'

export function townView(w, h, top, bottom) {
  const aspect = w / h,
    pitch = clamp(0.48 + (1.1 - aspect) * 0.57, 0.48, 0.79)
  const scale = Math.min(w / (aspect < 1 ? 6.53 : 6.8), (h - top - bottom) / (6.18 * pitch + 0.497))
  const cx = w * 0.5,
    cy = (h + top - bottom) * 0.5 + scale * 0.09
  const point = (x, y, z = 0) => [cx + (x - y) * scale, cy + ((x + y - 2) * pitch - z) * scale]
  const nodes = stations.map((s) => point(s.x, s.y, 0.15))
  return { w, h, top, bottom, cx, cy, scale, pitch, point, nodes }
}
const poly = (c, points, fill) => {
  c.fillStyle = fill
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.closePath()
  c.fill()
}
const line = (c, a, b, color, size) => {
  c.lineWidth = size
  c.strokeStyle = color
  c.beginPath()
  c.moveTo(...a)
  c.lineTo(...b)
  c.stroke()
}
function disk(c, x, y, r, color, ry = r) {
  c.beginPath()
  c.ellipse(x, y, r, ry, 0, 0, TAU)
  c.fillStyle = color
  c.fill()
}
function glow(c, x, y, r, tone) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, tone + 'b5')
  light.addColorStop(0.3, tone + '50')
  light.addColorStop(1, tone + '00')
  c.fillStyle = light
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
function place(c, view) {
  c.save()
  c.translate(view.cx, view.cy)
  c.scale(view.scale, view.scale)
}
function arch(c, pitch, night) {
  const pr = (x, y, z = 0) => [x - y, (x + y - 2) * pitch - z]
  const rect = (x, y, w, d, z, col) =>
    poly(
      c,
      [
        pr(x - w / 2, y - d / 2, z),
        pr(x + w / 2, y - d / 2, z),
        pr(x + w / 2, y + d / 2, z),
        pr(x - w / 2, y + d / 2, z),
      ],
      col,
    )
  const box = (
    x,
    y,
    w,
    d,
    z,
    h,
    color,
    front = colorMix(color, '#326a71', 0.19),
    side = colorMix(color, '#26384f', 0.29),
  ) => {
    const a = pr(x - w / 2, y + d / 2, z),
      b = pr(x + w / 2, y + d / 2, z),
      f = pr(x + w / 2, y - d / 2, z)
    const up = ([u, v]) => [u, v - h]
    poly(c, [a, b, up(b), up(a)], front)
    poly(c, [b, f, up(f), up(b)], side)
    rect(x, y, w, d, z + h, color)
  }
  const shadow = (x, y, a, b, size = 0.16) =>
    poly(
      c,
      [
        pr(x - a / 2, y + b / 2),
        pr(x + a / 2, y + b / 2),
        pr(x + a / 2 + size, y + b / 2 - size * 0.32),
        pr(x + a / 2 + size, y - b / 2 - size * 0.32),
        pr(x - a / 2, y - b / 2),
      ],
      '#30543835',
    )
  const tree = (x, y, h, pine = false, leaf = '#77bd4c') => {
    const [a, b] = pr(x, y)
    disk(c, a + h * 0.26, b + h * 0.06, h * 0.61, '#3053393d', h * 0.24)
    line(c, [a, b], [a, b - h * 0.71], '#654b38', h * 0.104)
    const dark = colorMix(leaf, '#064b47', 0.45)
    if (!pine) {
      disk(c, a, b - h * 0.71, h * 0.345, dark, h * 0.43)
      disk(c, a - h * 0.072, b - h * 0.813, h * 0.287, leaf, h * 0.33)
      disk(c, a - h * 0.143, b - h * 0.932, h * 0.155, colorMix(leaf, '#fff4a6', 0.38), h * 0.17)
    } else {
      for (const [k, z] of [
        [0.36, 0.22],
        [0.286, 0.47],
        [0.19, 0.71],
      ]) {
        const top = b - h * (z + 1.66 * k)
        poly(
          c,
          [
            [a - k * h, b - z * h],
            [a, top],
            [a + k * h, b - z * h],
            [a, b - z * h * 0.75],
          ],
          dark,
        )
        poly(
          c,
          [
            [a - k * h, b - z * h],
            [a, top],
            [a, b - z * h * 0.75],
          ],
          leaf,
        )
      }
    }
  }
  return { pr, rect, box, shadow, tree, night }
}
// Keep roofs on their own layer so a moving train can pass behind them.
export function townTerrain(canvas, skyline, view, night) {
  const ground = canvas.getContext('2d'),
    front = skyline.getContext('2d'),
    { w, h, pitch } = view
  let c = ground
  front.setTransform(skyline.width / w, 0, 0, skyline.height / h, 0, 0)
  front.clearRect(0, 0, w, h)
  front.lineCap = 'round'
  front.lineJoin = 'round'
  const rng = random(442)
  c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  c.clearRect(0, 0, w, h)
  const water = c.createLinearGradient(w * 0.26, 0, w * 0.6, h)
  water.addColorStop(0, night ? '#133a5e' : '#abeadc')
  water.addColorStop(1, night ? '#071d3b' : '#39b9c8')
  c.fillStyle = water
  c.fillRect(0, 0, w, h)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const waves = night ? '#6bdaee26' : '#e4fef88c'
  for (let i = 0; i < (w * h) / 940; i++) {
    const x = rng() * w,
      y = rng() * h
    const l = (0.035 + 0.133 * rng()) * view.scale
    line(
      c,
      [x, y],
      [x + l, y],
      i % 6 ? waves : night ? '#15466f' : '#247d9735',
      clamp(view.scale * 0.012, 1, 4),
    )
    if (i % 5 === 0) line(c, [x + l * 0.5, y + 4], [x + l * 1.55, y + 4], waves, 1)
  }
  place(c, view)
  place(front, view)
  const base = arch(ground, pitch, night),
    art = arch(front, pitch, night)
  let { pr, rect, box, shadow, tree } = base
  const windowColor = () =>
    night ? (rng() > 0.32 ? '#ffe694' : '#175579') : rng() > 0.25 ? '#488099' : '#92d6cd'
  const lights = []
  const leaf = ['#3f9955', '#5ba94a', '#8ebc3e', '#abd453', '#e6b535', '#e98454', '#fa9b9b']
  const roofColors = ['#e35846', '#2f92a1', '#ea9b32', '#e3683a', '#5c699a']
  const roof = (x, y, w, d, z, tone) => {
    const b = z + 0.012,
      top = b + d * 0.35
    const a = x - w / 2,
      f = x + w / 2
    poly(c, [pr(a, y + d / 2, b), pr(a, y - d / 2, b), pr(a, y, top)], '#fff4dc')
    poly(c, [pr(f, y + d / 2, b), pr(f, y - d / 2, b), pr(f, y, top)], '#d7cfc4')
    poly(c, [pr(a, y, top), pr(f, y, top), pr(f, y + d / 2, b), pr(a, y + d / 2, b)], tone)
    line(c, pr(a, y, top), pr(f, y, top), colorMix(tone, '#fff0b7', 0.44), 0.016)
    line(c, pr(a, y + d / 2, b), pr(f, y + d / 2, b), colorMix(tone, '#723c39', 0.21), 0.018)
    for (let i = 1; i <= 6; i++)
      line(c, pr(a + (i * w) / 7, y, top), pr(a + (i * w) / 7, y + d / 2, b), '#a63a2d28', 0.0045)
  }
  const house = (x, y, w, d, floors, tone, modern = false) => {
    const ht = floors * 0.106 + 0.042
    shadow(x, y, w, d, ht * 0.54)
    box(x, y, w + 0.024, d + 0.024, 0, 0.015, '#e6cd9b')
    box(x, y, w, d, 0.015, ht, '#fff5db', rng() < 0.37 ? '#ffdd9f' : '#fff0dd', '#d2c5bc')
    if (modern) {
      box(x, y, w + 0.028, d + 0.028, ht + 0.015, 0.038, tone)
      rect(x, y, w - 0.032, d - 0.032, ht + 0.054, '#fff4e2')
      box(x + 0.014, y - 0.03, 0.084, 0.087, ht + 0.054, 0.038, '#b2c5c0')
      if (floors >= 4) {
        const pole = pr(x, y, ht + 0.23)
        line(c, pr(x, y, ht + 0.083), pole, '#384d60', 0.014)
        disk(c, ...pole, 0.021, '#f84831')
        lights.push(pole)
      }
    } else {
      roof(x, y, w + 0.052, d + 0.044, ht + 0.018, tone)
      if (rng() < 0.56) box(x - w * 0.25, y, 0.045, 0.04, ht + 0.049, 0.136, '#d67156')
    }
    for (let j = 0; j < floors; j++) {
      const z = 0.06 + j * 0.104
      const n = Math.max(2, Math.floor(w / 0.077))
      for (let i = 0; i < n; i++) {
        const a = x - w * 0.5 + ((i + 0.5) * w) / n
        const shade = windowColor()
        line(c, pr(a, y + d / 2, z), pr(a, y + d / 2, z + 0.036), shade, modern ? 0.047 : 0.031)
        if (night && shade === '#ffe694') lights.push(pr(a, y + d / 2, z))
      }
      for (let i = 0; i < 2; i++) {
        const q = pr(x + w * 0.5, y + (i - 0.5) * 0.09, z)
        line(c, q, [q[0], q[1] - 0.034], windowColor(), 0.027)
      }
      if (modern && j !== floors - 1) box(x, y, w + 0.012, d + 0.012, z + 0.063, 0.015, '#faeed7')
    }
    box(x, y + d * 0.5, 0.06, 0.02, 0.01, 0.069, '#a57153')
    if (rng() < 0.42 && !modern) {
      for (let i = 0; i < 6; i++)
        box(x + (i - 2.5) * 0.027, y + d * 0.5 + 0.025, 0.0271, 0.064, 0.09, 0.016, i % 2 ? '#fff6e1' : tone)
    }
  }
  const tower = (x, y) => {
    shadow(x, y, 0.24, 0.24, 0.42)
    for (let j = 0; j < 6; j++) {
      const ww = 0.21 - j * 0.016
      box(x, y, ww, ww, j * 0.084, 0.086, j % 2 ? '#e45442' : '#fef6d9')
    }
    box(x, y, 0.215, 0.215, 0.5, 0.038, '#3d5868')
    box(x, y, 0.125, 0.125, 0.538, 0.092, night ? '#ffdf84' : '#ffdf49', '#ffdc65', '#ffb535')
    box(x, y, 0.19, 0.19, 0.63, 0.028, '#bf382d')
    const tip = pr(x, y, 0.77)
    const mid = pr(x + 0.092, y + 0.092, 0.65)
    poly(c, [pr(x - 0.092, y + 0.092, 0.65), tip, mid], '#ef5b3c')
    poly(c, [pr(x + 0.092, y - 0.092, 0.65), tip, mid], '#a94a34')
    lights.push(pr(x, y, 0.576))
  }
  const fan = (x, y) => {
    shadow(x, y, 0.19, 0.21, 0.31)
    box(x, y, 0.17, 0.18, 0, 0.357, '#ffe8b1')
    roof(x, y, 0.21, 0.25, 0.361, '#dc6848')
    const [u, v] = pr(x, y + 0.136, 0.36)
    for (let j = 0; j < 4; j++) {
      const a = TAU * (j / 4 + 0.09)
      c.save()
      c.translate(u, v)
      c.rotate(a)
      line(c, [0, 0], [0, -0.24], '#755137', 0.019)
      poly(
        c,
        [
          [0, -0.067],
          [0, -0.26],
          [0.052, -0.23],
          [0.037, -0.097],
        ],
        '#fffce8',
      )
      c.restore()
    }
    disk(c, u, v, 0.032, '#b0442f')
  }
  const terrain = [
    '#8bc359',
    '#b2d857',
    '#b5ce6a',
    '#9ece57',
    '#ead6b1',
    '#aace60',
    '#b7d848',
    '#a1c656',
    '#e8d195',
  ]
  // The edge of each district is a separate sea wall. A double-width canal
  // between the last row and the centre makes the southern viaducts legible.
  const sorted = stations.map((s, i) => ({ ...s, i })).sort((a, b) => a.x + a.y - b.x - b.y)
  const size = (x, y) => [x === 2 ? 0.895 : 0.961, y === 2 ? 0.848 : 0.926]
  for (const { x, y } of sorted) {
    const [a, b] = size(x, y)
    rect(x + 0.073, y - 0.009, a + 0.09, b + 0.09, -0.13, night ? '#0e243c' : '#178c9b99')
    rect(x, y, a + 0.065, b + 0.065, -0.125, night ? '#247194' : '#a7f1d8')
  }
  for (const { x, y, i } of sorted) {
    const [a, b] = size(x, y)
    box(x, y, a, b, -0.124, 0.107, '#eadab6', '#cd9966', '#8d7a65')
    for (let j = 0; j < 6; j++) box(x + ((j - 2.5) * a) / 6, y + b * 0.5, 0.028, 0.03, -0.115, 0.1, '#a98161')
    box(x, y, a + 0.01, b + 0.01, -0.024, 0.026, '#fff2cf')
    rect(x, y, a - 0.025, b - 0.027, 0, terrain[i])
    rect(x, y, a, 0.214, 0, '#eadcbd')
    rect(x, y, 0.214, b, 0, '#eadcbd')
    rect(x, y, a, 0.165, 0, '#9da99c')
    rect(x, y, 0.165, b, 0, '#9da99c')
    for (let k = 0; k < 9; k++) {
      rect(x + (k - 4) * 0.102, y, 0.056, 0.014, 0, '#f9edc1')
      rect(x, y + (k - 4) * 0.095, 0.013, 0.051, 0, '#f9edc1')
    }
    for (let k = 0; k < 70; k++) {
      const u = x + (rng() - 0.5) * (a - 0.08),
        v = y + (rng() - 0.5) * (b - 0.08)
      if (Math.abs(u - x) < 0.13 || Math.abs(v - y) < 0.13) continue
      rect(u, v, 0.02, 0.014, 0, k % 2 ? '#fbf6a39c' : '#50723036')
    }
    c = front
    ;({ rect, box, shadow, tree } = art)
    for (let n = 0; n < 4; n++) {
      const du = n % 2 ? 1 : -1,
        dv = n >= 2 ? 1 : -1
      const u = x + du * 0.273,
        v = y + dv * 0.269
      const code = ['GGHG', 'HHGH', 'LTGG', 'WGHH', 'SSHH', 'HHGG', 'TGTG', 'HPHG', 'GGHH'][i][n]
      if (code === 'L') tower(u, v)
      if (code === 'W') fan(u, v)
      if (code === 'H' || code === 'S')
        house(
          u,
          v,
          0.226,
          0.187,
          code === 'S' ? (n === 0 ? 3 : 2) : n === 0 ? 2 : 1,
          roofColors[(i + n * 4) % 5],
          code === 'S' || i === 1,
        )
      if (code === 'P') {
        shadow(u, v, 0.21, 0.21, 0.14)
        disk(c, ...pr(u, v), 0.19, '#f5edbf', 0.19 * pitch)
        disk(c, ...pr(u, v, 0.018), 0.16, '#48cbd8', 0.16 * pitch)
        for (const dir of [-1, 1]) line(c, pr(u, v, 0.16), pr(u + dir * 0.055, v, 0.076), '#eafffc', 0.019)
        disk(c, ...pr(u, v, 0.162), 0.025, '#fffae1')
      }
      if (code === 'G' || code === 'T') {
        for (let j = 0; j < 4; j++) {
          const dx = j % 2 ? 0.07 : -0.079,
            dy = j > 1 ? 0.065 : -0.067
          const h = (i === 0 ? 0.29 : 0.13) + rng() * 0.15
          const shade = leaf[i === 7 ? 6 : i === 6 && j === 2 ? 5 : Math.floor(rng() * 4)]
          tree(u + dx, v + dy, h, i === 0 || code === 'T', shade)
        }
      } else {
        tree(u - 0.103, v + 0.109, 0.133 + rng() * 0.06, false, leaf[i === 7 ? 6 : i % 4])
      }
    }
    c = ground
    ;({ rect, box, shadow, tree } = base)
    if (i === 8 || i === 6) {
      const dx = i === 8 ? 0.32 : -0.32
      for (let j = 0; j < 11; j++) box(x + dx, y + 0.43 + j * 0.034, 0.11, 0.031, -0.084, 0.04, '#c38b57')
      for (const j of [0, 1]) box(x + dx + 0.044, y + 0.55 + 0.18 * j, 0.033, 0.032, -0.109, 0.106, '#fff3d8')
    }
    for (const dy of [-0.13, 0.125]) {
      const q = pr(x + 0.118, y + dy, 0.088)
      line(c, pr(x + 0.118, y + dy), q, '#52615a', 0.013)
      disk(c, ...q, 0.022, '#fff297')
      lights.push(q)
    }
  }
  c.restore()
  front.restore()
  if (night) {
    c.save()
    c.globalCompositeOperation = 'multiply'
    c.fillStyle = '#5775ab'
    c.fillRect(0, 0, w, h)
    c.restore()
    c = front
    c.save()
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = '#031640ab'
    c.fillRect(0, 0, w, h)
    c.restore()
    place(c, view)
    for (const [x, y] of lights) {
      glow(c, x, y, 0.092, '#ffb344')
      disk(c, x, y, 0.0125, '#ffef9c')
    }
    c.restore()
  }
}

function boats(c, view, time, night) {
  const { w, h } = view
  const tall = w / h < 1
  const size = clamp(view.scale * 0.27, 17, 63)
  for (const [x, y, k, phase] of [
    [0.115, tall ? 0.25 : 0.34, 0.84, 1],
    [0.847, tall ? 0.7 : 0.73, 1.13, 3],
    [0.779, tall ? 0.26 : 0.237, 0.8, 5],
    [0.15, tall ? 0.665 : 0.68, 0.7, 0],
  ]) {
    c.save()
    c.translate(w * (x + Math.cos(time * 0.074 + phase) * 0.032), h * y + Math.sin(time * 0.71 + phase) * 2)
    c.scale(size * k, size * k)
    c.rotate(Math.sin(time * 0.73 + phase) * 0.05)
    disk(c, 0, 0.12, 0.73, '#07346c4a', 0.085)
    line(c, [-1.18, 0.19], [-0.1, 0.15], night ? '#5984a3' : '#e2fff9', 0.038)
    line(c, [-0.88, 0.045], [-0.38, 0.04], '#affcff', 0.033)
    poly(
      c,
      [
        [-0.59, -0.069],
        [0.68, -0.1],
        [0.42, 0.13],
        [-0.407, 0.13],
      ],
      night ? '#6385a0' : '#ffefcc',
    )
    line(c, [-0.52, 0], [0.54, -0.027], '#df5b3a', 0.047)
    line(c, [0, 0], [0, -1.1], '#78594d', 0.04)
    poly(
      c,
      [
        [0.038, -1.04],
        [0.046, -0.164],
        [0.569, -0.202],
      ],
      night ? '#88acc7' : '#fffdf0',
    )
    poly(
      c,
      [
        [-0.052, -0.874],
        [-0.064, -0.176],
        [-0.501, -0.139],
      ],
      phase === 1 ? '#e9703c' : '#f1bc48',
    )
    if (night) glow(c, 0, -1.1, 0.216, '#fff2b6')
    c.restore()
  }
}
function routeOffsets(lines) {
  const sides = new Map()
  for (const [k, path] of lines.entries())
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        key = Math.min(a, b) * 10 + Math.max(a, b)
      if (!sides.has(key)) sides.set(key, [])
      sides.get(key).push(k)
    }
  return (k, a, b) => {
    const indexes = sides.get(Math.min(a, b) * 10 + Math.max(a, b))
    return (indexes.indexOf(k) - (indexes.length - 1) * 0.5) * 0.076
  }
}
function tracks(c, view, town, night, offset) {
  const { pitch } = view
  const { pr, box } = arch(c, pitch, night)
  for (let i = 0; i < 9; i++) {
    const { x, y } = stations[i]
    for (const [a, b] of [
      [x + 1, y],
      [x, y + 1],
    ]) {
      if (a > 2 || b > 2) continue
      const horizontal = a !== x
      for (const t of [0.39, 0.61])
        box(mix(x, a, t), mix(y, b, t), 0.045, 0.045, -0.117, 0.166, night ? '#254474' : '#afa486')
      const pa = pr(x, y, 0.046),
        pb = pr(a, b, 0.046)
      line(c, pa, pb, night ? '#244771' : '#b0b1a0', 0.152)
      line(c, pr(x, y, 0.063), pr(a, b, 0.063), night ? '#617fa5' : '#f1d5a5', 0.135)
      for (let k = 0; k < 14; k++) {
        const t = k / 14 + 0.035,
          px = mix(x, a, t),
          py = mix(y, b, t)
        const ex = horizontal ? 0 : 0.064,
          ey = horizontal ? 0.064 : 0
        line(
          c,
          pr(px - ex, py - ey, 0.068),
          pr(px + ex, py + ey, 0.068),
          night ? '#2c475d' : '#82614a',
          0.021,
        )
      }
      for (const sign of [-0.032, 0.032]) {
        const dx = horizontal ? 0 : sign,
          dy = horizontal ? sign : 0
        line(c, pr(x + dx, y + dy, 0.069), pr(a + dx, b + dy, 0.069), night ? '#96abc5' : '#525863', 0.015)
      }
    }
  }
  for (const [k, path] of town.lines.entries())
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        s = stations[a],
        e = stations[b]
      const lane = offset(k, a, b)
      const lift = 0.082 + lane
      const u = pr(s.x, s.y, lift),
        v = pr(e.x, e.y, lift)
      line(c, u, v, night ? '#d5e4ef' : '#fff7e0', 0.084)
      line(c, u, v, routes[k].color, 0.059)
      line(c, pr(s.x, s.y, lift + 0.012), pr(e.x, e.y, lift + 0.012), '#ffffff59', 0.011)
    }
}
function runTrain(c, view, vehicle, path, night, offset) {
  const { index, dir, t, line: k } = vehicle
  if (path.length < 2) return
  const start = path[index],
    end = path[index + dir]
  const a = stations[start],
    b = stations[end]
  const { pr, box } = arch(c, view.pitch, night)
  const lane = offset(k, start, end)
  const z = 0.093 + lane
  const horizontal = a.y === b.y
  const tone = routes[k].color
  const phase = 0.5 - 0.5 * Math.cos(TAU * 0.5 * t)
  const front = clamp(phase * 0.88 + 0.17, 0.14, 1.02)
  const cars = [front, front - 0.213].sort((i, j) => (i - j) * Math.sign(end - start))
  for (const f of cars) {
    const x = mix(a.x, b.x, f),
      y = mix(a.y, b.y, f)
    const d = horizontal ? 0.094 : 0.193,
      w = horizontal ? 0.193 : 0.094
    box(x, y, w, d, z, 0.034, '#1c2d49')
    box(x, y, w, d, z + 0.029, 0.107, tone)
    box(x, y, w + 0.002, d + 0.002, z + 0.06, 0.061, '#fff9e6')
    box(x, y, w - 0.018, d - 0.018, z + 0.136, 0.019, '#fffbdf')
    for (let i = 0; i < 3; i++) {
      const px = horizontal ? x + (i - 1) * 0.056 : x + w * 0.5 + 0.003
      const py = horizontal ? y + d * 0.5 + 0.003 : y + (i - 1) * 0.056
      line(c, pr(px, py, z + 0.08), pr(px, py, z + 0.104), night ? '#ffcf59' : '#2a4257', 0.035)
    }
    const cap = pr(x + (horizontal ? w / 2 : 0), y + (horizontal ? 0 : d / 2), z + 0.09)
    line(c, [cap[0], cap[1] - 0.014], [cap[0], cap[1] + 0.018], '#214060', 0.058)
    disk(c, cap[0], cap[1] + 0.049, 0.016, '#ffffa1')
    if (night) glow(c, cap[0], cap[1] + 0.049, 0.11, '#ffed69')
  }
}
export function townFrame(canvas, terrain, skyline, view, town, activeLine, night, preview, focus) {
  const c = canvas.getContext('2d'),
    { nodes, scale, w, h } = view
  const time = town.seconds
  c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  c.drawImage(terrain, 0, 0, w, h)
  boats(c, view, time, night)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  place(c, view)
  c.translate(0, -0.055)
  const offset = routeOffsets(town.lines)
  tracks(c, view, town, night, offset)
  for (const v of town.trains) runTrain(c, view, v, town.lines[v.line], night, offset)
  c.restore()
  c.drawImage(skyline, 0, 0, w, h)
  const path = town.lines[activeLine]
  const pathEnd = path.at(-1)
  const color = routes[activeLine].color
  const r = clamp(scale * 0.122, 11.2, 27)
  if (preview && path.length) {
    c.setLineDash([5, 5])
    line(c, nodes[pathEnd], preview, color, 3)
    c.setLineDash([])
  }
  for (const [i, xy] of nodes.entries()) {
    const [x, y] = xy
    const selected = i === pathEnd
    const stops = routes.filter((_, k) => town.lines[k].includes(i))
    const highlighted = focus === i
    if (selected || highlighted) {
      const circle = r * (1.47 + 0.12 * Math.sin(time * 4))
      disk(c, x, y, circle, color + '5b')
      c.beginPath()
      c.arc(x, y, circle, 0, TAU)
      c.lineWidth = 2
      c.strokeStyle = color
      c.stroke()
    }
    disk(c, x, y + r * 0.19, r * 1.05, '#172d49b8')
    disk(c, x, y, r * 1.08, '#fffce8')
    disk(c, x, y, r, stops.length ? (selected ? color : '#112f4f') : '#fffde7')
    if (!stops.length) {
      c.beginPath()
      c.arc(x, y, r * 0.96, 0, TAU)
      c.strokeStyle = '#163054'
      c.lineWidth = r * 0.123
      c.stroke()
    }
    for (const [j, s] of stops.entries()) {
      c.strokeStyle = s.color
      c.lineWidth = r * 0.21
      c.beginPath()
      c.arc(
        x,
        y,
        r * 1.015,
        (j / stops.length) * TAU - Math.PI * 0.5 + 0.042,
        ((j + 1) / stops.length) * TAU - Math.PI * 0.5 - 0.042,
      )
      c.stroke()
    }
    c.fillStyle = stops.length && !(selected && activeLine === 2) ? '#fffce9' : '#102644'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '850 ' + r * 1.14 + 'px "Studio Sans", sans-serif'
    c.fillText(String(i + 1), x, y + r * 0.057)
    const n = Math.min(5, town.waiting[i].length)
    for (let k = 0; k < n; k++) {
      const x1 = x + (k - (n - 1) * 0.5) * r * 0.47,
        y1 = y - r * 1.54
      disk(c, x1, y1, r * 0.221, '#1a3453')
      disk(c, x1, y1, r * 0.146, '#ffedb0')
    }
  }
}
