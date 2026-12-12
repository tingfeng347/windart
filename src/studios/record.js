import { random, TAU } from './math.js'
import { tracks, isOn } from './beats.js'
const outer = 0.431,
  stepSize = 0.052
const ring = (i) => outer - i * stepSize
const sector = TAU / 16
function circle(ctx, r, start = 0, end = TAU) {
  ctx.beginPath()
  ctx.arc(0, 0, r, start, end)
}
export function cellAt(x, y) {
  const radius = Math.hypot(x, y)
  const track = Math.round((outer - radius) / stepSize)
  const step = (16 + Math.round(Math.atan2(x, -y) / sector)) % 16
  return track < 0 || track >= tracks.length ? null : { track, step }
}
const arcGradient = (ctx, colors, angle = 0) => {
  if (!ctx.createConicGradient) return colors[0]
  const gradient = ctx.createConicGradient(angle, 0, 0)
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}
export function vinyl(canvas, beat) {
  const width = Math.min(
    2200,
    Math.max(620, Math.round(canvas.clientWidth * Math.max(1.5, devicePixelRatio))),
  )
  const scale = width / 1000
  canvas.width = canvas.height = width
  const c = canvas.getContext('2d')
  const rng = random(108)
  c.translate(width / 2, width / 2)
  c.scale(scale, scale)
  function disc(r, fill) {
    circle(c, r)
    c.fillStyle = fill
    c.fill()
  }
  function rim(r, line, ink) {
    circle(c, r)
    c.lineWidth = line
    c.strokeStyle = ink
    c.stroke()
  }
  const metal = arcGradient(
    c,
    ['#8b8981', '#343837', '#202322', '#666764', '#fffef1', '#999993', '#5a5b54', '#2a2b28', '#8b8981'],
    0.3,
  )
  disc(499, metal)
  rim(497, 1.7, '#dadbd69c')
  disc(494, '#121312')
  for (let j = 0; j < 330; j++) {
    const a = (j * TAU) / 330
    circle(c, 490, a, a + 0.009)
    c.strokeStyle = metal
    c.lineWidth = 5
    c.stroke()
  }
  disc(486, '#050505')
  rim(483, 2.5, '#95989773')
  const lacquer = arcGradient(
    c,
    [
      '#161619',
      '#35383a',
      '#171819',
      '#0a0a0c',
      '#07080a',
      '#141416',
      '#343538',
      '#151517',
      '#0b0c0e',
      '#070809',
      '#161619',
    ],
    0.2,
  )
  disc(480, lacquer)
  for (let r = 25; r < 480; r += 0.73 + rng() * 0.96) {
    rim(r, 0.54 + rng() * 0.95, rng() > 0.55 ? '#ffffff11' : '#00000085')
  }
  for (let j = 0; j < 128; j++) {
    const a = (sector * j) / 8 - Math.PI / 2
    const major = j % 8 === 0
    c.save()
    c.rotate(a)
    c.fillStyle = major ? '#f1ebe3' : '#edece889'
    c.fillRect(major ? 470 : 473, -1, major ? 8 : 4, major ? 2.1 : 1)
    c.restore()
    if (major) {
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '500 17px "Studio Mono",monospace'
      c.fillStyle = j % 32 === 0 ? '#ff7443' : '#e9e6df'
      c.fillText(String(j / 8 + 1).padStart(2, '0'), Math.cos(a) * 457, Math.sin(a) * 457)
    }
  }
  for (let track = 0; track < tracks.length; track++) {
    const r = 1000 * ring(track),
      color = tracks[track].ink,
      muted = beat.muted & (1 << track)
    rim(r + 24, 1.35, '#87888a57')
    rim(r + 22.6, 1.2, '#070707')
    for (let step = 0; step < 16; step++) {
      const a = -Math.PI / 2 + sector * step
      const active = isOn(beat, track, step)
      c.save()
      c.globalAlpha = muted ? 0.23 : 1
      const arc = (length, size, ink) => {
        const half = (length * 0.5) / r
        circle(c, r, a - half, a + half)
        c.strokeStyle = ink
        c.lineWidth = size
        c.stroke()
      }
      c.lineCap = 'round'
      const len = sector * r * 0.67 - 13
      if (active) {
        c.shadowColor = color + '48'
        c.shadowBlur = 21 * scale
        arc(len, 27, '#050607')
        c.shadowBlur = 0
        arc(len, 23, color)
        arc(len * 0.98, 12, '#ffffff21')
        arc(len * 0.92, 2.2, '#ffffff60')
      } else {
        arc(len, 22, '#00000059')
        arc(len, 19, step % 4 === 0 ? '#e3e5e42b' : '#ffffff11')
        arc(1, step % 4 === 0 ? 7 : 5, '#c9c7c18c')
      }
      c.restore()
    }
  }
  rim(196, 1.5, '#ffffff5f')
  rim(188, 1.8, '#ffffff4c')
  rim(180, 1.5, '#060608')
  rim(177, 2.4, '#111114')
  // Painted paper label with a machined centre boss.
  const paper = c.createLinearGradient(-120, -120, 90, 160)
  paper.addColorStop(0, '#ff7943')
  paper.addColorStop(1, '#fa471e')
  disc(172, paper)
  for (let n = 0; n < 4500; n++) {
    const r = Math.sqrt(rng()) * 171,
      a = rng() * TAU
    c.fillStyle = rng() > 0.5 ? '#ffffff2a' : '#00000012'
    c.fillRect(r * Math.cos(a), r * Math.sin(a), 0.55 + rng(), 1)
  }
  rim(157, 1.8, '#10100ece')
  rim(99, 1.1, '#341c0f89')
  c.font = '500 22px "Studio Mono",monospace'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#151614'
  const text =
    'G R O O V E   •   S I D E   ' + String.fromCharCode(65 + beat.kit) + '   •   1 6   S T E P S   •   '
  for (let i = 0; i < text.length; i++) {
    c.save()
    c.rotate((i * TAU) / text.length)
    c.fillText(text[i], 0, -129)
    c.restore()
  }
  for (let i = 0; i < 7; i++) {
    circle(c, 39 + i * 6, Math.PI * 1.15, Math.PI * 1.85)
    c.strokeStyle = '#131313'
    c.lineWidth = 3.4
    c.stroke()
  }
  c.font = '900 24px "Studio Sans", sans-serif'
  c.fillText('S—16', 0, 55)
  disc(23, '#252624')
  disc(18, metal)
  disc(11, '#070809')
  disc(8, metal)
  rim(5, 0.9, '#d6d7d4')
}
export function needle(canvas, beat, step, fraction, highlight, playing) {
  const w = Math.min(1750, Math.max(650, Math.round(canvas.clientWidth * (devicePixelRatio || 1))))
  if (canvas.width !== w) canvas.width = canvas.height = w
  const c = canvas.getContext('2d')
  c.clearRect(0, 0, w, w)
  c.save()
  c.translate(w / 2, w / 2)
  c.scale(w / 1000, w / 1000)
  if (highlight) {
    const { track, step: s } = highlight
    const angle = s * sector - Math.PI / 2
    c.lineWidth = 37
    c.strokeStyle = tracks[track].ink + '60'
    c.lineCap = 'round'
    circle(c, 1000 * ring(track), angle - sector * 0.32, angle + sector * 0.32)
    c.stroke()
  }
  let a = (step + fraction) * sector
  c.rotate(a)
  const col = playing ? '#ffffff' : '#ff6c3b'
  c.beginPath()
  c.moveTo(-9, -497)
  c.lineTo(0, -480)
  c.lineTo(9, -497)
  c.closePath()
  c.fillStyle = col
  c.fill()
  c.shadowColor = '#050505'
  c.shadowBlur = 7
  c.fillStyle = col
  c.fillRect(-1.45, -481, 2.9, 306)
  c.restore()
}
