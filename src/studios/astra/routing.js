import { texture, PI } from './materials.js'

// Paths are illustrative and deliberately deterministic so the mask, layer
// surfaces and signal overlay register to the same footprints.
export const WIDTH = 56,
  HEIGHT = 62
export const hX = WIDTH / 2 - 3.5,
  hY = HEIGHT / 2 - 3.5
export const mounts = [
  [-hX, -hY],
  [-hX, hY],
  [hX, -hY],
  [hX, hY],
]
const colors = ['#ffc390', '#6bdccb', '#ffb574', '#d1aa66', '#51c1bd', '#67ad9e', '#d3cc8b', '#83cced']
const base = ['#252328', '#113b42', '#263038', '#403833', '#102f38', '#16383f', '#354143', '#172d44']

export function signalLine(n) {
  const y = (n - 11.5) * 0.39 + 5
  const f = n < 12 ? -1 : 1
  const b = Math.abs(n - 11.5) * 0.072
  return [
    [-7.1, y],
    [-8.35 - b, y],
    [-9.8 - b, y + 1.45 * f],
    [-13.35, y + 1.45 * f],
  ]
}

function stroke(ctx, points, width, color) {
  ctx.beginPath()
  for (const p of points) ctx.lineTo(...p)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}
function dot(ctx, x, y, r, fill) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * PI)
  ctx.fillStyle = fill
  ctx.fill()
}
function through(ctx, x, y, color, size = 0.18) {
  dot(ctx, x, y, size * 1.6, '#0d2028')
  dot(ctx, x, y, size, color)
  dot(ctx, x, y, size * 0.56, '#0c242d')
}

// The copper fanouts are composed of banks of 45-degree traces and tuned pairs.
function eachRoute(index, covered, draw) {
  const hue = covered ? '#317870' : colors[index]
  const parity = index % 2
  const side = parity ? -1 : 1
  const l = (index % 4) * 0.62
  const fan = (count, fn, color = hue) => {
    for (let i = 0; i < count; i++) {
      draw(fn(i), color)
    }
  }
  fan(24, signalLine)
  fan(21, (i) => {
    const x = i * 0.4 - 4.05,
      r = 2.25 + l
    return [
      [x, 10 + (i % 3) * 0.64],
      [x, 15 - i * 0.16],
      [x + r, 15 - i * 0.16 + r],
      [x + r, 20.8 - i * 0.12],
      [x + 5.8 + l, 24.35 - i * 0.12],
      [x + 5.8 + l, 27.2],
    ]
  })
  fan(12, (i) => {
    const x = i * 0.38 - 4.6
    return [
      [x, -0.7 - (i % 2) * 0.7],
      [x, -5.4 + i * 0.15],
      [x - 2.6, -8 + i * 0.15],
      [x - 2.6, -10.6 + i * 0.1],
      [x + 0.4, -13.6 + i * 0.1],
      [x + 0.4, -16.7],
      [x + 1.9, -18.2],
      [x + 1.9, -25.8],
    ]
  })
  fan(14, (i) => {
    const k = i * 0.38
    return [
      [4.8 - (i % 3) * 0.65, 3 + k],
      [7.9 + k * 0.4, 3 + k],
      [10.1 + k * 0.4, 5.2 + k],
      [13.6, 5.2 + k],
    ]
  })
  fan(16, (i) => {
    const u = i * 0.33
    return [
      [13 + u, 6],
      [13 + u, 1 - i * 0.16],
      [20 + u, -6 - i * 0.16],
      [20 + u, -10.4 - i * 0.16],
      [14.6 + u, -15.8 - i * 0.16],
      [14.6 + u, -20 + (i % 2) * 0.54],
    ]
  })
  fan(11, (i) => {
    const x = -21 + i * 0.37
    return [
      [x, -2],
      [x, -5 - i * 0.12],
      [x + 3.8, -8.8 - i * 0.12],
      [x + 3.8, -10.2 - i * 0.12],
      [x + 5.8, -12.2 - i * 0.12],
      [x + 5.8, -16.3],
    ]
  })
  fan(10, (i) => {
    const x = -26 + i * 0.33
    return [
      [x, -12],
      [x, 7 + i * 0.31],
      [x + 7, 14 + i * 0.31],
      [x + 10.1, 14 + i * 0.31],
      [x + 14.8, 18.7 + i * 0.31],
      [x + 14.8, 23.7 + i * 0.31],
    ]
  })
  fan(9, (i) => {
    const y = -27 + i * 0.32
    return [
      [-17, y],
      [-12 + i * 0.19, y],
      [-7.2 + i * 0.19, y + 4.8],
      [7 + i * 0.19, y + 4.8],
      [10 + i * 0.19, y + 7.8],
      [10 + i * 0.19, -12.6],
      [7.9 + i * 0.19, -10.5],
      [7.9 + i * 0.19, -4],
    ]
  })
  if (!covered) {
    fan(
      18,
      (i) => {
        const y = -24 + i * 0.37
        const start = index % 3 === 1 ? -16 : -12
        return [
          [start, y],
          [start + 3.5 + l, y],
          [-1 + l, y + Math.abs(start) - 4.5],
          [3 + l, y + Math.abs(start) - 4.5],
          [7 + l, y + Math.abs(start) - 0.5],
          [7 + l, y + Math.abs(start) + 4.5],
          [15 + l, y + Math.abs(start) + 12.5],
        ].map(([x, y]) => [side * x, y])
      },
      colors[(index + 3) % 8],
    )
  }
}

function routes(ctx, index, covered) {
  const pad = covered ? '#629588' : '#eac98e'
  const width = covered ? 0.12 : 0.105
  eachRoute(index, covered, (p, color) => {
    stroke(ctx, p, width * 2.1, covered ? '#104440' : '#0e2430')
    stroke(ctx, p, width, color)
    through(ctx, ...p[0], pad, 0.128)
    through(ctx, ...p[p.length - 1], pad, 0.128)
  })
}

const grids = [
  [0, 5, 17, 17, 0.81],
  [-18, 5, 11, 17, 0.83],
  [17, 8, 10, 13, 0.86],
  [-11, -16, 9, 9, 0.77],
]
const routeScale = (i) => {
  const sign = i % 4 === 3 ? -1 : 1
  return [sign * [1, 1, -1, 1, 1, -1, 1, -1][i], sign * [1, -1, 1, 1, -1, -1, 1, 1][i]]
}
function grid(cx, cy, nx, ny, step, place) {
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const px = cx + (x - (nx - 1) * 0.5) * step,
        py = cy + (y - (ny - 1) * 0.5) * step
      if (Math.min(x, y, nx - x - 1, ny - y - 1) < 3 || (x + y) % 4 === 0) place(px, py)
    }
}

const copperPlane = [
  [-25, 23],
  [-25, -21],
  [-21, -25],
  [-8, -25],
  [-3, -20],
  [-3, 3],
  [-9, 9],
  [-9, 24],
  [-21, 24],
  [-25, 23],
]
function pour(ctx, index) {
  ctx.save()
  ctx.fillStyle = colors[index]
  ctx.globalAlpha = 0.41
  ctx.scale(index === 6 ? -1 : 1, index === 3 ? -1 : 1)
  ctx.beginPath()
  for (const [x, y] of copperPlane) ctx.lineTo(x, y)
  ctx.fill()
  ctx.fillRect(-6.4, 17, 27, 10)
  ctx.fillRect(2, -28, 18, 39)
  ctx.restore()
}

function legends(ctx, back) {
  ctx.save()
  ctx.scale(1, -1)
  ctx.fillStyle = '#c4ded2'
  ctx.font = '500 .76px monospace'
  if (back) {
    ctx.fillText('J01     BOARD INTERFACE   01', -13, -21.5)
    ctx.fillText('J02     BOARD INTERFACE   02', -13, 22)
  } else {
    ctx.fillText('U1', -7.5, -13.15)
    ctx.fillText('U2', -23, -14.45)
    ctx.fillText('U3', 11.6, -15.55)
    ctx.fillText('PMIC', -19.7, 17.55)
    ctx.fillText('PWR', -3.55, 26)
    ctx.fillText('A8   /   REV 01', 10.6, 28.75)
    ctx.fillText('J4', 22, 8.4)
    ctx.strokeStyle = '#d3dec4'
    ctx.lineWidth = 0.088
    for (const [x, y, w, h] of [
      [0, -5, 15.8, 15.8],
      [-18, -5, 11.8, 17.3],
      [17, -8.4, 11.7, 13.1],
      [-11, 16.6, 8.2, 8.2],
    ]) {
      for (const dx of [-1, 1])
        for (const dy of [-1, 1]) {
          ctx.beginPath()
          const px = x + (dx * w) / 2,
            py = y + (dy * h) / 2
          ctx.moveTo(px - dx * 1.2, py)
          ctx.lineTo(px, py)
          ctx.lineTo(px, py - dy * 1.2)
          ctx.stroke()
        }
    }
  }
  ctx.restore()
}

export function boardTexture(index, covered = false, showSignals = false) {
  const outside = index === 0 || index === 7
  const size = covered || outside ? 1536 : 1024
  return texture(size, size, (ctx, w, h) => {
    ctx.setTransform(w / WIDTH, 0, 0, -h / HEIGHT, w / 2, h / 2)
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.fillStyle = covered ? (showSignals ? '#0a282d' : '#0b4947') : base[index]
    ctx.fillRect(-WIDTH / 2, -HEIGHT / 2, WIDTH, HEIGHT)
    if (!covered && [1, 3, 6].includes(index)) pour(ctx, index)
    ctx.save()
    ctx.globalAlpha = covered ? 0.75 : 1
    if (!covered) ctx.scale(...routeScale(index))
    routes(ctx, index, covered)
    ctx.restore()
    for (const [x, y] of mounts) {
      dot(ctx, x, y, 3.03, '#0c2525')
      dot(ctx, x, y, 2.85, '#d5a968')
    }
    ctx.strokeStyle = covered ? '#87b6a6' : colors[index]
    ctx.lineWidth = 0.09
    ctx.beginPath()
    ctx.roundRect(-WIDTH / 2 + 0.6, -HEIGHT / 2 + 0.6, WIDTH - 1.2, HEIGHT - 1.2, 2.2)
    ctx.stroke()
    if (!covered || index === 7) {
      ctx.globalAlpha = covered ? 0.55 : 0.88
      const color = covered ? '#9dae78' : '#ecc589'
      for (const g of grids) grid(...g, (x, y) => through(ctx, x, y, color, 0.176))
      ctx.globalAlpha = 1
    }
    if (covered) legends(ctx, index === 7)
    if (!covered) {
      ctx.save()
      ctx.scale(1, -1)
      ctx.fillStyle = '#f0e1c6'
      ctx.font = 'bold 1.85px monospace'
      ctx.fillText('L' + (index + 1), -20, -26.75)
      ctx.restore()
    }
    for (let i = 0; i < 23; i++) {
      for (const y of [-26.2, 26.2]) through(ctx, -13 + i * 1.16, y, covered ? '#428077' : '#c49965', 0.14)
    }
    for (let i = 0; i < 37; i++) {
      const xx = -26.4,
        yy = -21.6 + i * 1.22
      through(ctx, xx, yy, '#58817c', 0.125)
      through(ctx, -xx, yy, '#58817c', 0.125)
    }
    for (let n = 0; n < 36; n++) {
      const x = -13.6 + (n % 12) * 2.45,
        y = -23.7 + Math.floor(n / 12) * 0.9
      through(ctx, x, y, '#658f80', 0.17)
    }
    if (covered && index === 0) {
      for (const [cx, cy, ww, hh] of [
        [0, 5, 15.8, 15.8],
        [-18, 5, 11.7, 16.9],
        [17, 8.4, 11.8, 13.1],
        [-11, -16.6, 8, 8],
      ]) {
        ctx.save()
        ctx.shadowColor = '#000e'
        ctx.shadowOffsetX = (0.3 * w) / WIDTH
        ctx.shadowOffsetY = (0.42 * h) / HEIGHT
        ctx.shadowBlur = (0.94 * w) / WIDTH
        ctx.fillStyle = '#0c2223'
        ctx.fillRect(cx - ww * 0.5, cy - hh * 0.5, ww, hh)
        ctx.restore()
      }
    }
  })
}

// SVG output reuses the route banks and pad positions of the WebGL layers.
export function layerSheet(selected) {
  const all = selected < 0
  const layers = all ? Array.from({ length: 8 }, (_, i) => i) : [selected]
  const width = all ? 1510 : 430
  const height = all ? 982 : 545
  const names = [
    'Top signal',
    'Ground',
    'Inner signal',
    'Power',
    'Inner signal',
    'Inner signal',
    'Ground',
    'Bottom signal',
  ]
  const xy = (p) => p.map((x) => +x.toFixed(3)).join(',')
  const pad = (x, y) => 'M' + xy([x, y]) + 'h.001'
  let pads = ''
  for (const g of grids)
    grid(...g, (x, y) => {
      pads += pad(x, y)
    })
  for (const s of [-1, 1]) {
    for (let i = 0; i < 23; i++) pads += pad(-13 + i * 1.16, 26.2 * s)
    for (let i = 0; i < 37; i++) pads += pad(26.4 * s, -21.6 + i * 1.22)
  }
  for (let i = 0; i < 36; i++) pads += pad(-13.6 + (i % 12) * 2.45, -23.7 + Math.floor(i / 12) * 0.9)
  const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="PCB 铜走线示意图">
  <title>PCB routing · Illustrative reconstruction only</title>
  <rect width="100%" height="100%" fill="#f5f7f6"/>
  <g font-family="Arial,sans-serif" fill="#1b3034">
    <text x="42" y="46" font-size="21" font-weight="bold">PCB Layout</text>
    <text x="${width - 42}" y="46" text-anchor="end" font-size="14">COPPER   /   ${all ? '8 LAYERS' : 'L' + (selected + 1)}</text>
    ${layers
      .map((index, i) => {
        const cx = 215 + 360 * (i % 4),
          cy = 280 + 438 * Math.floor(i / 4)
        const traces = new Map()
        let vias = ''
        eachRoute(index, false, (route, color) => {
          traces.set(color, (traces.get(color) || '') + 'M' + route.map(xy).join('L'))
          vias += pad(...route[0]) + pad(...route.at(-1))
        })
        const plane = [1, 3, 6].includes(index)
          ? `<path fill="${colors[index]}" opacity=".41" transform="scale(${index === 6 ? -1 : 1},${index === 3 ? -1 : 1})" d="M${copperPlane.join('L')}ZM-6.4 17h27v10h-27ZM2 -28h18v39H2Z"/>`
          : ''
        return `<g id="L${index + 1}" transform="translate(${cx},${cy})">
      <text x="-168" y="-200" font-size="16" font-weight="bold">L${index + 1}   ·   ${names[index]}</text>
      <g transform="scale(6,-6)" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <rect x="-28" y="-31" width="56" height="62" rx="2.65" fill="${base[index]}"/>
      ${plane}
      <rect x="-27.4" y="-30.4" width="54.8" height="60.8" rx="2.2" stroke="${colors[index]}" stroke-width=".09"/>
      <g transform="scale(${routeScale(index)})">
      ${Array.from(traces, ([color, d]) => `<path d="${d}" stroke="${color}" stroke-width=".105"/>`).join('')}
      <path d="${vias}" stroke="#eac98e" stroke-width=".252"/><path d="${vias}" stroke="#0c242d" stroke-width=".14"/>
      </g>
      <path d="${pads}" stroke="#ecc589" stroke-width=".33"/><path d="${pads}" stroke="#0c242d" stroke-width=".18"/>
      ${mounts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#f5f7f6" stroke="#efbd74" stroke-width="1.1"/>`).join('')}
      </g></g>`
      })
      .join('')}
    <text x="44" y="${height - 32}" font-size="12" letter-spacing=".9">ILLUSTRATIVE ROUTING   /   NOT FOR PRODUCTION</text>
  </g></svg>`
  const id = all ? 'layers' : 'L' + (selected + 1)
  return { text, name: 'pcb-' + id + '.svg', label: all ? 'SVG 板层' : 'SVG · ' + id }
}
