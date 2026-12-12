import { makeCanvas } from './common.js'
import { random, TAU, colorMix, clamp } from './math.js'
import { seasons } from './garden-state.js'

// Painted on separate transparent sheets: the view beyond the garden, the
// opposite bank and a branch close to the window all move at different depths.
export const paperW = 2000,
  paperH = 1320,
  shore = 792
const paper = () => makeCanvas(paperW, paperH).getContext('2d')
function ellipse(c, x, y, a, b, color, r = 0) {
  c.beginPath()
  c.ellipse(x, y, a, b, r, 0, TAU)
  c.fillStyle = color
  c.fill()
}
function line(c, x, y, u, v, width, color) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function box(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function gradient(c, y, end, ...colors) {
  const g = c.createLinearGradient(0, y, 0, end)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function brush(c, path, color, stroke = 0) {
  const p = new Path2D(path)
  if (stroke) {
    c.lineWidth = stroke
    c.strokeStyle = color
    c.stroke(p)
  } else {
    c.fillStyle = color
    c.fill(p)
  }
}
function grove(c, rng, x, y, w, h, palette, steps) {
  for (let i = 0; i < steps; i++) {
    const k = rng() * TAU
    const r = Math.sqrt(rng())
    const u = x + Math.cos(k) * r * w,
      v = y + Math.sin(k) * r * h
    const ink =
      palette[
        clamp(
          Math.floor((0.42 - 0.33 * Math.sin(k) * r + 0.55 * (rng() - 0.5)) * palette.length),
          0,
          palette.length - 1,
        )
      ]
    const radius = (0.75 + rng() * 0.56) * (1.8 + Math.min(7, h * 0.21))
    ellipse(c, u, v, radius, radius * (0.4 + 0.37 * rng()), ink, (rng() - 0.5) * 1.5)
  }
}

export function mountains() {
  const c = paper(),
    wash = makeCanvas(paperW, shore).getContext('2d'),
    rng = random(4096)
  for (let layer = 0; layer < 5; layer++) {
    const ground = 485 + layer * 60
    const peaks = Array.from({ length: 11 }, () => [rng() * paperW, 65 + rng() * 125, rng() * 110 + 84])
    const ridge = []
    const mix = layer / 4
    const tone = colorMix('#b6c8c4', '#416a65', mix)
    let detail = 0
    c.beginPath()
    for (let x = 0; x <= paperW; x++) {
      detail = detail * 0.93 + 2.8 * (rng() - 0.5)
      const h = peaks.reduce((a, [p, w, h]) => Math.max(a, h * Math.exp(-(((x - p) / w) ** 2))), 0)
      const valley = 0.41 + 0.56 * Math.abs(Math.cos((x + layer * 44) * 0.0041))
      const y =
        ground -
        h * valley +
        15 * Math.sin(x * 0.012 + layer) -
        10 * Math.cos(x * 0.038 + layer) +
        4 * Math.sin(x * 0.084) +
        detail
      ridge.push(y)
      c.lineTo(x, y)
    }
    c.lineTo(paperW, 790)
    c.lineTo(0, 790)
    c.closePath()
    c.fillStyle = gradient(c, ground - 153, ground + 50, tone, colorMix(tone, '#e7e8db', 0.45), '#e7e8db')
    c.fill()
    // Clip the finished wash once per ridge. Replaying each stroke under the
    // 2,000-point clip stalls the first frame in WebKit, including postcards.
    wash.clearRect(0, 0, paperW, shore)
    for (let i = 0; i < 3200; i++) {
      const x = Math.floor(rng() * paperW),
        y = ridge[x] + rng() ** 2 * 163
      const stroke = rng() ** 2 * 74
      line(wash, x, y, x - stroke * 0.54, y + stroke, 1 + 5 * rng(), rng() > 0.6 ? '#fff6d916' : '#143e3b0a')
    }
    c.save()
    c.clip()
    c.drawImage(wash.canvas, 0, 0)
    c.restore()
    if (layer < 2) continue
    for (let i = 0; i < paperW; i += 2) {
      const w = 1 + rng() ** 4 * layer * 1.7
      ellipse(c, i, ridge[i] + 1, w, w * 1.4, tone + '87')
    }
    if (layer === 3) {
      c.save()
      c.translate(660, ridge[660] + 9)
      c.globalAlpha = 0.65
      box(c, -10, -90, 20, 100, tone)
      for (let i = 0; i < 5; i++) {
        const w = 14 + i * 2,
          y = -83 + i * 17
        brush(c, `M${-w} ${y}q${w} 4 ${w} -16q0 16 ${w} 16q${-w} 8 ${-w * 2} 0`, tone)
      }
      line(c, 0, -82, 0, -117, 1.7, tone)
      c.restore()
    }
  }
  box(c, 0, 616, 2000, 180, gradient(c, 616, 795, '#e5ebe000', '#e5ebe078', '#e5ebe0'))
  return c.canvas
}

function roof(c, x, y, w, rise, snow) {
  // Tile rows follow the curvature of each hip and the upturned eave.
  const ink = '#273a3b'
  const point = (u, v) => [
    x + u * w * (0.32 + v * 0.68),
    y - rise * (1 - v) ** 1.7 - 26 * Math.abs(u) ** 3 * (0.52 + 0.48 * v),
  ]
  const overhang = (u) => y - 26 * Math.abs(u) ** 3
  c.beginPath()
  for (let i = -100; i <= 100; i++) c.lineTo(...point(i / 100, 0))
  for (let i = 100; i >= -100; i--) c.lineTo(...point(i / 100, 1))
  c.closePath()
  c.fillStyle = gradient(c, y - rise - 10, y, '#172b2c', '#526563', '#344747')
  c.fill()
  for (let i = -45; i <= 45; i++) {
    const u = i / 45
    c.beginPath()
    for (let j = 0; j <= 12; j++) c.lineTo(...point(u, j / 12))
    c.strokeStyle = snow ? '#ecf4f3' : '#162e32'
    c.lineWidth = snow ? 3.7 : 2.2
    c.stroke()
    c.translate(0.95, 0)
    c.strokeStyle = snow ? '#f8ffff' : '#adbcad'
    c.lineWidth = 0.73
    c.stroke()
    c.translate(-0.95, 0)
    const [a, b] = point(u, 1)
    ellipse(c, a, b, w / 92, 3, '#1b3030')
  }
  for (const height of [0, 6, 10]) {
    c.beginPath()
    for (let j = -70; j <= 70; j++) c.lineTo(x + (j * w) / 70, overhang(j / 70) + height)
    c.strokeStyle = height === 6 ? '#895638' : ink
    c.lineWidth = height === 0 ? 4 : 3
    c.stroke()
  }
  for (const sign of [-1, 1]) {
    const edge = point(sign, 1)
    c.beginPath()
    c.moveTo(x + sign * 10, y - rise - 21)
    c.bezierCurveTo(x + sign * w * 0.39, y - rise - 19, x + sign * w * 0.55, y - 7, ...edge)
    c.lineTo(edge[0] + sign * 9, edge[1] - 17)
    c.strokeStyle = ink
    c.lineWidth = 9
    c.stroke()
    c.strokeStyle = snow ? '#ffffff' : '#a2ada0'
    c.lineWidth = 2
    c.stroke()
    ellipse(c, edge[0] + sign * 8, edge[1] - 18, 4, 5, ink)
  }
  line(c, x, y - rise - 15, x, y - rise - 55, 4, ink)
  ellipse(c, x, y - rise - 39, 7, 8, '#344445')
}
function pavilion(c, x, y, s, snow) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  box(c, -157, -14, 314, 18, '#4e5d59')
  box(c, -162, -17, 324, 6, '#b2b4a0')
  for (let i = 0; i < 5; i++) {
    const j = -110 + 55 * i
    box(c, j - 6, -166, 12, 150, gradient(c, -166, -20, '#281f1e', '#95533c', '#4e2d27'))
    box(c, j - 5, -149, 2.6, 118, '#c88959')
    box(c, j - 9, -23, 18, 9, '#303e3b')
    if (i === 4) continue
    for (let k = 0; k < 6; k++) {
      const a = j + k * 8.6
      box(c, a, -60, 3, 44, '#683729')
      box(c, a, -160, 2, 27, '#59362c')
    }
    box(c, j, -61, 55, 5, '#3c2d25')
    box(c, j, -135, 55, 4, '#3c2d25')
  }
  box(c, -124, -172, 248, 21, '#392b25')
  box(c, -114, -170, 228, 4, '#b17b4c')
  for (const j of [-95, 95]) {
    line(c, j, -167, j, -108, 1.3, '#57352a')
    ellipse(c, j, -111, 9, 13, '#b44226')
    ellipse(c, j - 2, -113, 4, 9, '#ffaf55')
    line(c, j, -100, j, -88, 2, '#b73b2b')
  }
  roof(c, 0, -170, 175, 94, snow)
  c.restore()
}
function bridge(c, x, y) {
  c.save()
  c.translate(x, y)
  const dark = '#425050'
  const gradientStone = gradient(c, -115, 0, '#e4deca', '#a4a998', '#596862')
  brush(c, 'M-252 1Q0 -225 252 1H127C90 -112 -90 -112 -127 1Z', gradientStone)
  brush(c, 'M-129 1C-93 -113 93 -113 129 1', dark, 5)
  for (let j = 0; j < 18; j++) {
    const a = (j * Math.PI) / 17
    const u = 128 * Math.cos(a),
      v = -85 * Math.sin(a)
    line(c, u, v, u * 1.12, v * 1.14, 2, '#596863')
    line(c, u - 1, v, u * 1.12 - 2, v * 1.14, 1, '#ececd7')
  }
  for (const dy of [0, -5, -33]) {
    c.beginPath()
    c.moveTo(-249, dy)
    c.quadraticCurveTo(0, -221 + dy, 249, dy)
    c.lineWidth = dy === 0 ? 5 : 4
    c.strokeStyle = dy === -5 ? '#f2eddb' : dark
    c.stroke()
  }
  for (let j = -7; j <= 7; j++) {
    const u = 33 * j,
      v = -110.5 * (1 - (u / 249) ** 2)
    box(c, u - 4, v - 39, 8, 40, dark)
    box(c, u - 2, v - 38, 4, 37, '#e0dcca')
    ellipse(c, u, v - 40, 5.5, 6, dark)
    ellipse(c, u - 1, v - 42, 4, 3, '#ebead7')
  }
  c.restore()
}

function pine(c, rng, x, y, h, palette) {
  let u = x,
    v = y
  for (let j = 0; j < 6; j++) {
    const nx = u + (rng() - 0.47) * h * 0.19,
      ny = v - h / 6
    line(c, u, v, nx, ny, h * 0.049 * (1 - j * 0.128), '#303d35')
    if (j > 1) {
      for (const d of [-1, 1]) {
        const end = nx + d * (0.38 - j * 0.035) * h * (0.68 + rng() * 0.8)
        const b = ny - rng() * h * 0.1
        line(c, nx, ny + 6, end, b, h * 0.019, '#293e36')
        grove(c, rng, end, b - 6, h * 0.17, h * 0.057, palette, 80)
      }
    }
    u = nx
    v = ny
  }
  grove(c, rng, u, v, h * 0.15, h * 0.069, palette, 110)
}
// A pierced limestone outcrop. The saddle between overlapping lobes has a
// softer edge than the erosion holes. Shade the resulting height field so
// that the hollows, ridges and winter snow share the same relief.
function lakeStone(c, snow) {
  const w = 286,
    h = 273,
    rng = random(117)
  const stone = makeCanvas(w, h),
    brush = stone.getContext('2d')
  const image = brush.createImageData(w, h)
  const depth = new Float32Array(w * h)
  const lobes = [
    [55, 231, 46, 50],
    [104, 205, 65, 84],
    [176, 216, 66, 67],
    [143, 141, 58, 66],
    [95, 100, 41, 59],
    [150, 67, 44, 49],
    [198, 110, 41, 55],
    [108, 40, 43, 26],
    [222, 197, 30, 60],
  ]
  const holes = [
    [133, 103, 23, 31],
    [115, 181, 17, 30],
    [161, 153, 11, 6],
    [181, 206, 13, 23],
    [109, 40, 17, 9],
    [197, 110, 16, 11],
  ]
  const d = (x, y, [a, b, s, t]) => 1 - ((x - a) / s) ** 2 - ((y - b) / t) ** 2
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const X =
        x +
        8 * Math.sin(y * 0.081 + x * 0.012) +
        4 * Math.sin(y * 0.167 - x * 0.087) +
        1.3 * Math.sin(y * 0.57 + x * 0.2)
      const Y = y + 4 * Math.sin(x * 0.126 + y * 0.093) + 2 * Math.sin(x * 0.39 - y * 0.063)
      let height = -1
      for (const lobe of lobes) height = Math.max(height, d(X, Y, lobe))
      for (const pit of holes) height = Math.min(height, -d(X, Y, pit) * 0.52)
      if (height > 0)
        depth[y * w + x] =
          Math.sqrt(height) * 38 +
          1.8 * Math.sin(X * 0.41 + Y * 0.085) +
          0.78 * Math.sin(Y * 0.62) +
          rng() * 1.4
    }
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (!depth[i]) continue
      const a = depth[i + 1] - depth[i - 1],
        b = depth[i + w] - depth[i - w]
      const t = clamp(0.27 + ((b - a * 0.53) * 0.56) / Math.sqrt(5 + a * a + b * b) + depth[i] * 0.004)
      const lit = snow && b > 2.5 && t > 0.67
      const v = lit ? 221 + t * 23 : 36 + 125 * t + rng() * 16
      image.data.set([v - 8, v + 3, v - 1, 255], 4 * i)
    }
  brush.putImageData(image, 0, 0)
  c.drawImage(stone, 478, 522)
}

export function bank(season) {
  const c = paper(),
    rng = random(8187),
    snow = season === 3,
    colors = seasons[season].bank
  c.lineJoin = c.lineCap = 'round'
  const pineInk = ['#173a34', '#274e40', snow ? '#b8c8c6' : '#47664b']
  for (let j = 0; j < 24; j++) {
    const x = 240 + j * 68
    if (x > 840 && x < 1130) continue
    pine(c, rng, x, 770, 102 + rng() ** 2 * 190, pineInk)
  }
  for (const dir of [-1, 1]) {
    c.save()
    c.translate(984, 0)
    c.scale(dir, 1)
    box(c, 170, 643, 900, 143, gradient(c, 643, 771, '#756f61', '#f6f0df', '#cacabb'))
    for (let i = 0; i < 700; i++) {
      const x = 170 + rng() * 840
      box(c, x, 646, 1 + rng() * 2, rng() ** 3 * 110, '#655c4311')
    }
    for (let j = 0; j < 6; j++) {
      const x = 170 + j * 130
      box(c, x, 648, 8, 124, '#827d68')
      box(c, x + 28, 674, 77, 63, '#3f504d')
      for (let i = 0; i < 7; i++) box(c, x + 30 + 11 * i, 674, 3, 63, '#b3ad94')
      for (let i = 0; i < 6; i++) box(c, x + 28, 680 + 10 * i, 77, 2, '#b3ad94')
    }
    for (let j = 0; j < 126; j++) {
      const x = 168 + j * 7,
        y = 632 - 19 * Math.cos(j / 23)
      box(c, x, y, 7, 22, '#233b3d')
      line(c, x, y, x + 5, y + 14, 3, snow ? '#f9fcf4' : '#657471')
      ellipse(c, x + 4, y + 15, 3.5, 3, '#243535')
    }
    c.restore()
  }
  for (let j = 0; j < 28; j++) {
    const x = 140 + rng() * 1700
    if (x > 826 && x < 1150) continue
    pine(c, rng, x, 782, 55 + rng() * 112, pineInk)
  }
  pavilion(c, 1290, 754, 0.91, snow)
  bridge(c, 975, shore)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 61; i++) {
      const x = 975 + side * (157 + rng() * 823)
      const y = 768 + rng() * 15
      grove(c, rng, x, y, 62, 18 + rng() ** 2 * 49, colors, 85)
    }
    for (let j = 0; j < 39; j++) {
      const x = 975 + side * (145 + j * 21),
        y = shore - rng() * 13
      ellipse(c, x, y, 19 + rng() * 17, 9 + rng() * 9, '#45544e')
      ellipse(c, x - 3, y - 5, 21, 7, snow ? '#eef0ec' : '#8b9480')
    }
  }
  lakeStone(c, snow)
  for (let i = 0; i < 70; i++) {
    const x = 320 + rng() * 442
    grove(c, rng, x, 777, 34, 18 + rng() * 20, colors, 56)
  }
  return c.canvas
}
