// Game logic uses a 160 x 144 coordinate system. Draw in quarter units on an
// independent 640 x 576 raster so physics and replays do not depend on DPI.
export const scale = 4
export const width = 160 * scale
export const height = 144 * scale
export const white = '#fffee8'
export const gold = '#ffdc62'
export const aqua = '#56e7ff'
export const ink = '#07122b'
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export const mod = (v, n) => ((v % n) + n) % n
export const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
export const distance = (x, y, obj) => Math.hypot(obj.x - x, obj.y - y)

// Each row of the HUD font is a five-bit integer. Store runs so fully
// filled stems and bars are painted with a single operation.
const patterns = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [14, 16, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 1, 14],
  '-': [0, 0, 0, 31, 0, 0, 0],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '/': [1, 1, 2, 4, 8, 16, 16],
  '.': [0, 0, 0, 0, 0, 6, 6],
}
const letters = {}
for (const [glyph, rows] of Object.entries(patterns)) {
  letters[glyph] = []
  rows.forEach((row, y) => {
    let start = -1
    for (let x = 0; x <= 5; x++) {
      if (x < 5 && row & (16 >> x)) {
        if (start < 0) start = x
      } else if (start >= 0) {
        letters[glyph].push([start, y, x - start])
        start = -1
      }
    }
  })
}

const circles = new Map()
function spans(radius) {
  if (circles.has(radius)) return circles.get(radius)
  const spans = []
  for (let y = -radius; y < radius; y++) {
    const half = Math.round(Math.sqrt(radius * radius - (y + 0.5) ** 2))
    if (spans.length && spans.at(-1)[0] === half) spans.at(-1)[2]++
    else spans.push([half, y, 1])
  }
  circles.set(radius, spans)
  return spans
}

const snap = (v) => Math.round(v * scale)
export function createInk(canvas) {
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  let skipped = false
  function rect(x, y, w, h, color) {
    if (skipped) return
    const l = snap(x),
      top = snap(y)
    ctx.fillStyle = color
    ctx.fillRect(l, top, snap(x + w) - l, snap(y + h) - top)
  }
  function gradient(x, y, w, h, colors) {
    if (skipped) return
    const fill = ctx.createLinearGradient(0, snap(y), 0, snap(y + h))
    colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color))
    rect(x, y, w, h, fill)
  }
  function halo(x, y, r, color) {
    if (skipped) return
    const cx = snap(x),
      cy = snap(y),
      size = snap(r)
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size)
    glow.addColorStop(0, color)
    glow.addColorStop(1, color.slice(0, 7) + '00')
    rect(x - r, y - r, 2 * r, 2 * r, glow)
  }
  function sky(...colors) {
    gradient(0, 0, 160, 144, colors)
  }
  function disc(x, y, r, color) {
    if (skipped || r <= 0) return
    const cx = snap(x),
      cy = snap(y)
    ctx.fillStyle = color
    for (const [w, dy, h] of spans(snap(r))) ctx.fillRect(cx - w, cy + dy, w * 2, h)
  }
  function line(x1, y1, x2, y2, color, size = 1) {
    if (skipped) return
    const sx = snap(x1),
      sy = snap(y1),
      dx = snap(x2) - sx,
      dy = snap(y2) - sy
    const n = Math.max(1, Math.abs(dx), Math.abs(dy)),
      d = Math.max(1, snap(size))
    ctx.fillStyle = color
    if (!dx || !dy) {
      ctx.fillRect(Math.min(sx, sx + dx), Math.min(sy, sy + dy), Math.abs(dx) + d, Math.abs(dy) + d)
      return
    }
    for (let i = 0; i <= n; i++)
      ctx.fillRect(sx + Math.round((dx * i) / n), sy + Math.round((dy * i) / n), d, d)
  }
  function sprite(x, y, map, colors, size = 1, flip = false) {
    if (skipped) return
    const baseX = snap(x),
      baseY = snap(y),
      unit = snap(size)
    for (let j = 0; j < map.length; j++) {
      const row = map[j]
      for (let i = 0; i < row.length; i++) {
        const key = row[i],
          color = colors[key]
        if (!color) continue
        const l = baseX + (flip ? row.length - 1 - i : i) * unit,
          t = baseY + j * unit
        const top = map[j - 1]?.[i] !== key,
          bottom = map[j + 1]?.[i] !== key
        const left = row[i + (flip ? 1 : -1)] !== key,
          right = row[i + (flip ? -1 : 1)] !== key
        ctx.fillStyle = color
        ctx.fillRect(l, t, unit, unit)
        if (unit >= 4) {
          if (top || left) {
            ctx.fillStyle = '#fffbda32'
            if (top) ctx.fillRect(l, t, unit, 1)
            if (left) ctx.fillRect(l, t + 1, 1, unit - 1)
          }
          if (bottom || right) {
            ctx.fillStyle = '#020d2e40'
            if (bottom) ctx.fillRect(l, t + unit - 1, unit, 1)
            if (right) ctx.fillRect(l + unit - 1, t, 1, unit - 1)
          }
        }
      }
    }
  }
  function text(label, x, y, color = white, size = 1, center = false, spacing = 1) {
    if (skipped) return
    const u = size * 0.75,
      advance = 5 * u + Math.max(0.5, spacing - 0.6)
    if (center) x -= ((label.length - 1) * advance + 5 * u) / 2
    ctx.fillStyle = color
    for (const glyph of label) {
      for (const [gx, gy, w] of letters[glyph] || [])
        ctx.fillRect(snap(x + gx * u), snap(y + gy * u), snap(w * u), snap(u))
      x += advance
    }
  }
  function spark(x, y, color = white, radius = 2) {
    if (skipped) return
    rect(x - radius, y - 0.25, radius * 2, 0.5, color)
    rect(x - 0.25, y - radius, 0.5, radius * 2, color)
    rect(x - 0.5, y - 0.5, 1, 1, white)
    if (radius > 2) {
      rect(x - 1, y - 0.5, 2, 1, white)
      rect(x - 0.5, y - 1, 1, 2, white)
    }
  }
  function caption(label, x, y, color = white, size = 11) {
    if (skipped) return
    ctx.fillStyle = color
    ctx.font = 'bold ' + snap(size) + 'px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, snap(x), snap(y))
  }
  return {
    rect,
    sky,
    gradient,
    halo,
    disc,
    line,
    sprite,
    text,
    spark,
    caption,
    skip(v) {
      skipped = v
    },
  }
}
