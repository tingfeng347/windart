import { TAU, random, clamp } from './math.js'
import { inks, pleat, sheetLayout } from './folds.js'

function ball(c, x, y, r) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
function star(c, x, y, r) {
  c.beginPath()
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8
    const k = j % 2 ? r * 0.29 : r
    c.lineTo(x + k * Math.cos(a), y + k * Math.sin(a))
  }
  c.closePath()
  c.fill()
}
function ray(c, x, y, angle, len, r) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.fillRect(-r, -len, r * 2, len)
  c.restore()
}
function sunMoon(c, side, paper, ink) {
  const x = 500,
    y = 803
  if (side === 0) {
    for (let k = -8; k <= 8; k++) {
      const a = (k * Math.PI) / 16
      ray(c, x + 249 * Math.sin(a), y - 249 * Math.cos(a), a, k % 2 ? 69 : 127, 16)
    }
    ball(c, x, y, 217)
  } else {
    ball(c, x, y - 139, 211)
    c.fillStyle = paper
    ball(c, x + 93, y - 226, 201)
    c.fillStyle = ink
    for (const [a, b, k] of [
      [205, 570, 68],
      [770, 513, 54],
      [852, 698, 91],
      [612, 600, 82],
      [128, 731, 42],
      [417, 449, 28],
      [284, 693, 22],
    ])
      star(c, a, b, k)
  }
  c.fillStyle = paper
  c.fillRect(0, y - 5, 1000, 182)
  c.fillStyle = ink
  for (let j = 0; j < 5; j++) c.fillRect(56, y + 7 + j * 28, 888, 23 - j * 4)
}
function gaze(c, side, paper, ink) {
  const point = (x) => Math.sin(((x - 66) / 868) * Math.PI) ** 0.76
  c.lineWidth = 18
  c.strokeStyle = ink
  for (let j = 0; j < 17; j++) {
    const x = 66 + (868 * j) / 16
    const y = 686 + (side ? 1 : -1) * point(x) * 145
    ray(c, x, y, side ? Math.PI + (8 - j) * 0.159 : (j - 8) * 0.159, j % 2 ? 64 : 110, 12)
  }
  c.beginPath()
  c.moveTo(55, 684)
  c.bezierCurveTo(284, 922, 704, 922, 945, 684)
  if (side) c.bezierCurveTo(693, 1001, 300, 1001, 55, 684)
  else c.bezierCurveTo(693, 418, 300, 418, 55, 684)
  c.fill()
  if (!side) {
    c.fillStyle = paper
    ball(c, 500, 670, 169)
    c.fillStyle = ink
    ball(c, 500, 670, 132)
    c.fillStyle = paper
    star(c, 552, 620, 56)
    ball(c, 446, 743, 15)
  } else {
    star(c, 405, 573, 94)
    star(c, 746, 592, 46)
    star(c, 658, 459, 30)
    star(c, 214, 595, 58)
  }
}
function terrain(c, side) {
  if (!side) ball(c, 724, 540, 96)
  c.lineWidth = 19
  c.lineJoin = 'round'
  for (let i = 0; i < 17; i++) {
    c.beginPath()
    for (let x = -1; x <= 1000; x += 3) {
      const wave = 78 * Math.sin(x * 0.014 + 1) + 8 * Math.sin(x * 0.027 + i * 0.13)
      const peak = Math.max(0, 1 - Math.abs((x - 390) / 344)) ** 1.04
      const y = side ? 507 + wave + i * 36 : 779 - peak * 315 + i * 36
      c.lineTo(x, y)
    }
    c.stroke()
  }
}
function pulse(c, side, paper, ink) {
  c.lineWidth = 16
  for (let i = 0; i < 28; i++) {
    const x = 500 + Math.cos(i * 0.16) * i * 7
    const r = 22 + i * 13
    c.save()
    c.translate(x, 687)
    c.rotate((side ? -0.032 : 0.032) * i)
    c.beginPath()
    c.ellipse(0, 0, r * 1.04, r * 0.58, 0, 0, TAU)
    c.stroke()
    c.restore()
  }
  c.fillStyle = paper
  ball(c, 500, 683, 74)
  c.fillStyle = ink
  ball(c, 500, 683, 38)
}
function typeLines(c, word) {
  const glyphs =
    typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word), (g) => g.segment)
      : Array.from(word)
  const width = (s) => c.measureText(s).width
  const span = width(word)
  if (span < 1950 || glyphs.length < 6) return [word]
  // Choose a balanced break, preferring spaces and punctuation. A grapheme
  // is indivisible even when the user types an emoji or an accented name.
  const lines = []
  let from = 0
  const n = span > 4900 ? 3 : 2
  for (let row = 0; row < n - 1; row++) {
    const target = width(glyphs.slice(from).join('')) / (n - row)
    let best = Infinity,
      stop = from + 1
    for (let j = from + 1; j <= glyphs.length - (n - row - 1); j++) {
      const piece = glyphs.slice(from, j).join('')
      if (!piece.trim() || !glyphs.slice(j).join('').trim()) continue
      const score =
        Math.abs(width(piece) - target) / target +
        (/[a-zA-Z]$/.test(piece) && /^[a-zA-Z]/.test(glyphs[j]) ? 0.37 : 0) +
        (/^[，；。、,!?？！]/.test(glyphs[j]) ? 0.33 : 0)
      if (score < best) {
        best = score
        stop = j
      }
    }
    lines.push(glyphs.slice(from, stop).join('').trim())
    from = stop
  }
  return [...lines, glyphs.slice(from).join('').trim()].filter(Boolean)
}

// Work in a square design grid; measure the actual glyph bounds to fit CJK,
// Latin and custom type without relying on an average character width.
export function drawFace(canvas, state, side) {
  const c = canvas.getContext('2d')
  c.setTransform(canvas.width / 1000, 0, 0, canvas.height / 1000, 0, 0)
  const [paper, ink] = inks[state.ink][side ? 'b' : 'a']
  c.fillStyle = paper
  c.fillRect(0, 0, 1000, 1000)
  c.fillStyle = c.strokeStyle = ink
  c.font = '500 21px "Studio Mono",monospace'
  c.textAlign = 'left'
  c.textBaseline = 'alphabetic'
  c.fillText('FOLD TYPE', 54, 55)
  c.fillText(side ? '[ B ]' : '[ A ]', 884, 55)
  c.fillRect(204, 45, 589, 2.5)
  c.fillRect(823, 27, 31, 30)
  c.save()
  const word = state.words[side].trim() || (side ? 'B' : 'A')
  c.font = '900 340px "Studio Sans","PingFang SC","Microsoft YaHei",sans-serif'
  c.textAlign = 'left'
  if ('letterSpacing' in c) c.letterSpacing = '-11px'
  const lines = typeLines(c, word)
  const lineHeight = 317 / lines.length
  for (const [i, line] of lines.entries()) {
    c.save()
    const box = c.measureText(line)
    const actual = Math.max(1, box.actualBoundingBoxLeft + box.actualBoundingBoxRight)
    const height = Math.max(1, box.actualBoundingBoxAscent + box.actualBoundingBoxDescent)
    c.translate(55, 95 + lineHeight * i)
    c.scale(890 / actual, (lineHeight - 17) / height)
    c.fillText(line, box.actualBoundingBoxLeft, box.actualBoundingBoxAscent)
    if (/[\u3000-\u9fff]/.test(line)) {
      c.lineWidth = 7
      c.lineJoin = 'round'
      c.strokeText(line, box.actualBoundingBoxLeft, box.actualBoundingBoxAscent)
    }
    c.restore()
  }
  c.restore()
  c.save()
  c.beginPath()
  c.rect(52, 427, 896, 524)
  c.clip()
  ;[sunMoon, gaze, terrain, pulse][state.id](c, side, paper, ink)
  c.restore()
  const rng = random(state.id + 55)
  for (let i = 0; i < 18500; i++) {
    const r = 0.2 + rng() * 1.65
    c.fillStyle = i % 3 ? '#1310121b' : '#ffffff51'
    c.fillRect(rng() * 1000, rng() * 1000, r, r * 0.93)
  }
}
function edgePath(c, fold, edge, cos, sin) {
  const path = new Path2D()
  const { strips, width, depth } = fold
  const point = (x, z, h) => [edge * (x - width / 2), edge * ((h - 0.5) * cos + (z - depth / 2) * sin)]
  for (const f of strips) path.lineTo(...point(f.x, f.z, 0))
  path.lineTo(...point(width, depth, 0))
  path.lineTo(...point(width, depth, 1))
  for (let j = strips.length - 1; j >= 0; j--) {
    const f = strips[j]
    path.lineTo(...point(f.x, f.z, 1))
  }
  path.closePath()
  return path
}
export function showFold(canvas, faces, ridges, turn) {
  const c = canvas.getContext('2d')
  const { width: w, height: h } = canvas
  const fold = pleat(ridges, turn)
  const angle = 0.136 * (1 - Math.abs(turn) ** 6),
    cos = Math.cos(angle),
    sin = Math.sin(angle)
  const edge = Math.min(w / 1.46, h / 1.27)
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, w, h)
  c.save()
  c.translate(w * 0.5, h * 0.483)
  c.rotate(-0.044)
  const path = edgePath(c, fold, edge, cos, sin)
  c.save()
  c.shadowColor = '#20161d67'
  c.shadowBlur = 0.053 * edge
  c.shadowOffsetY = 0.041 * edge
  c.shadowOffsetX = 0.018 * edge
  c.fillStyle = '#3c3027'
  c.fill(path)
  c.shadowBlur = 0
  c.shadowColor = 'transparent'
  c.translate(0.003 * edge, 0.005 * edge)
  c.fillStyle = '#2b292c'
  c.fill(path)
  c.restore()
  c.clip(path)
  c.fillStyle = '#dfdbd4'
  c.fill(path)
  for (const s of fold.strips) {
    if (s.w * edge < 0.1) continue
    const source = faces[s.face],
      sx = (source.width * s.i) / ridges
    const height = edge * cos
    const width = edge * s.w
    c.save()
    c.translate(edge * (s.x - fold.width * 0.5), edge * ((s.z - fold.depth * 0.5) * sin - cos * 0.5))
    c.transform(1, (edge * s.dz * sin) / width, 0, 1, 0, 0)
    c.drawImage(source, sx, 0, source.width / ridges, source.height, -0.55, -1, width + 1.1, height + 2)
    const gradient = c.createLinearGradient(0, 0, width, 0)
    const contrast = clamp(1 - (width * ridges) / edge)
    const shade = 0.043 + 0.52 * contrast
    gradient.addColorStop(0, s.face ? 'rgba(255,255,255,.16)' : 'rgba(18,11,16,' + (shade + 0.083) + ')')
    gradient.addColorStop(0.045, 'rgba(30,16,27,' + (s.face ? shade * 0.46 : shade * 0.76) + ')')
    gradient.addColorStop(0.82, 'rgba(20,12,18,' + (s.face ? shade * 0.79 : shade * 0.16) + ')')
    gradient.addColorStop(1, s.face ? 'rgba(18,12,28,' + (shade + 0.126) + ')' : 'rgba(255,255,255,.20)')
    c.fillStyle = gradient
    c.fillRect(0, -1, width + 0.12, height + 2)
    c.restore()
  }
  c.restore()
}
export function drawSheet(canvas, faces, ridges, lang) {
  const c = canvas.getContext('2d'),
    { width: w, height: h } = canvas
  const { left, top, edge, stripe, lines } = sheetLayout(ridges, w, h)
  const tr = (a, b) => (lang === 'zh' ? a : b)
  c.fillStyle = 'white'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < ridges; i++)
    for (let side = 0; side < 2; side++) {
      const img = faces[side]
      c.drawImage(
        img,
        (i * img.width) / ridges,
        0,
        img.width / ridges,
        img.height,
        left + (2 * i + side) * stripe,
        top,
        stripe,
        edge,
      )
    }
  c.fillStyle = '#111'
  c.textAlign = 'left'
  c.font = '900 86px "Studio Sans",sans-serif'
  c.fillText('Fold Type', left, top * 0.39)
  c.font = '550 40px "Studio Sans","PingFang SC",sans-serif'
  c.textAlign = 'right'
  c.fillText(
    tr('实线向外折    ·    虚线向内折', 'Solid = mountain fold     /     Dashed = valley fold'),
    w - left,
    top * 0.39,
  )
  c.lineWidth = 3
  c.strokeStyle = '#151515'
  for (const { x, kind } of lines) {
    c.setLineDash(kind === 'valley' ? [10, 9] : [])
    c.beginPath()
    c.moveTo(x, top - 112)
    c.lineTo(x, top - 15)
    c.moveTo(x, top + edge + 15)
    c.lineTo(x, top + edge + 112)
    c.stroke()
    if (kind === 'trim') continue
    c.save()
    c.globalAlpha = 0.18
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(x, top)
    c.lineTo(x, top + edge)
    c.stroke()
    c.restore()
  }
  c.setLineDash([])
  for (const y of [top, top + edge]) {
    c.beginPath()
    c.moveTo(left - 74, y)
    c.lineTo(left - 14, y)
    c.moveTo(w - left + 14, y)
    c.lineTo(w - left + 74, y)
    c.stroke()
  }
  c.textAlign = 'center'
  c.font = '500 42px "Studio Sans","PingFang SC",sans-serif'
  c.fillText(
    tr(
      '彩面朝上，按记号交替折叠。沿外沿裁齐后，从左右两侧看画面。',
      'With the art facing up, alternate the folds. Trim the margins, then view from either side.',
    ),
    w / 2,
    h - top * 0.29,
  )
}
