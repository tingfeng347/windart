import { makeCanvas } from './common.js'
import { random, TAU } from './math.js'
import { seasons } from './garden-state.js'
import { paperW, paperH } from './scroll.js'

function stroke(c, points, ink, width) {
  c.strokeStyle = ink
  c.beginPath()
  c.moveTo(...points[0])
  for (const [x, y] of points.slice(1)) c.lineTo(x, y)
  c.lineWidth = width
  c.stroke()
}
function leaf(c, x, y, len, w, a, color) {
  c.fillStyle = color
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(len * 0.54, w, len, w * 0.7)
  c.quadraticCurveTo(len * 0.42, -w, 0, 0)
  c.fill()
  c.restore()
}

export function canopy(season) {
  const c = makeCanvas(paperW, paperH).getContext('2d')
  const rand = random(7728),
    palette = seasons[season].tree
  c.lineCap = c.lineJoin = 'round'
  const tips = []
  function sprig(x, y, len, a, thick, order) {
    const nodes = [[x, y]]
    for (let k = 0; k < 4; k++) {
      a += 0.38 * (rand() - 0.5)
      x += Math.cos(a) * len * 0.25
      y += Math.sin(a) * len * 0.25
      nodes.push([x, y])
    }
    stroke(c, nodes, '#2d2b25', thick)
    if (thick > 4) {
      stroke(
        c,
        nodes.map(([u, v]) => [u, v - thick * 0.18]),
        '#68503b',
        thick * 0.32,
      )
      stroke(
        c,
        nodes.map(([u, v]) => [u, v - thick * 0.34]),
        season === 3 ? '#eceeea' : '#82714a',
        thick * 0.18,
      )
    }
    if (order === 0) {
      tips.push([x, y, a])
      return
    }
    if (order <= 2) tips.push([x, y, a])
    for (const dir of [-1, 1]) {
      const [u, v] = nodes[dir === 1 ? 4 : 2 + Math.floor(rand() * 2)]
      sprig(u, v, len * (0.57 + rand() * 0.34), a + dir * (0.23 + rand() * 0.65), thick * 0.66, order - 1)
    }
    if (order > 3) sprig(x, y, len * 0.86, a - 0.15, thick * 0.54, order - 1)
  }
  sprig(1800, 603, 247, -2.23, 58, 6)
  sprig(1660, 68, 240, 2.94, 27, 6)
  sprig(1460, 48, 228, 2.92, 19, 5)
  for (const [x, y, a] of tips) {
    if (season === 3) {
      if (rand() < 0.77) continue
      leaf(c, x, y, 7, 4, a, '#f6ffff')
      continue
    }
    for (let j = 0; j < (season === 0 ? 9 : 15); j++) {
      const u = x + (rand() - 0.5) * 56,
        v = y + (rand() - 0.5) * 36
      const color = palette[Math.floor(rand() * palette.length)]
      stroke(
        c,
        [
          [x, y],
          [u, v],
        ],
        '#4427279f',
        0.88,
      )
      if (season === 0) {
        const size = 2 + rand() * 5
        for (let i = 0; i < 5; i++) {
          c.beginPath()
          const theta = (i * TAU) / 5
          c.ellipse(
            u + Math.cos(theta) * size * 0.71,
            v + Math.sin(theta) * size * 0.71,
            size * 0.83,
            size * 0.56,
            theta,
            0,
            TAU,
          )
          c.fillStyle = color
          c.fill()
        }
        c.fillStyle = '#ffdf8a'
        c.fillRect(u - 1, v - 1, 2, 2)
      } else if (season === 2) {
        for (let i = -2; i <= 2; i++) leaf(c, u, v, i === 0 ? 17 : 12, 4, a + 1 + i * 0.6, color)
      } else leaf(c, u, v, 10 + rand() * 19, 5 + rand() * 4, a + rand() * 2, color)
    }
  }
  // A closer bamboo on the left counterbalances the flowering bough.
  for (let j = 0; j < 12; j++) {
    const base = 100 + rand() * 298,
      slope = 0.42 * rand() - 0.09
    for (let k = 0; k < 8; k++) {
      const x = base + 100 * slope * k,
        y = 932 - k * 122
      stroke(
        c,
        [
          [x, y],
          [x + 100 * slope, y - 118],
        ],
        '#243d30',
        10,
      )
      stroke(
        c,
        [
          [x + 3, y],
          [x + 3 + 100 * slope, y - 118],
        ],
        '#57724b',
        3,
      )
      const u = x + 90 + rand() * 135,
        v = y - 150 + rand() * 136
      stroke(
        c,
        [
          [x, y],
          [u - 95, v - 6],
          [u, v],
        ],
        '#233f2e',
        1.65,
      )
      for (let m = 0; m < 20; m++) {
        const t = rand()
        leaf(
          c,
          x + (u - x) * t,
          y + (v - y) * t - 7,
          28 + 54 * rand(),
          5 + 14 * rand(),
          rand() * 2.85 - 1.41,
          ['#193e31', '#2f5844', '#57753c', '#728d56'][m % 4],
        )
      }
    }
  }
  return c.canvas
}

export function lilyPads() {
  const c = makeCanvas(1600, 440).getContext('2d')
  const rng = random(186)
  for (let i = 0; i < 86; i++) {
    const y = rng() * 345,
      x = (i % 2 ? 1 : -1) * (225 + rng() * 550) + 800
    const r = 18 + rng() * 38
    c.save()
    c.translate(x, y + 36)
    c.scale(1, 0.39)
    c.fillStyle = '#1b3a3880'
    c.beginPath()
    c.arc(4, 10, r, 0, TAU)
    c.fill()
    c.rotate(rng() * TAU)
    c.beginPath()
    c.arc(0, 0, r, 0.31, TAU)
    c.lineTo(0, 0)
    c.fillStyle = ['#3f704e', '#617f43', '#275644', '#637b38'][i % 4]
    c.fill()
    for (let j = 1; j < 16; j++)
      stroke(
        c,
        [
          [0, 0],
          [Math.cos(0.39 * j) * r, Math.sin(0.39 * j) * r],
        ],
        '#d0d6795e',
        1.3,
      )
    c.restore()
    if (i % 7 === 0) {
      stroke(
        c,
        [
          [x, y + 37],
          [x + 9, y - 11],
        ],
        '#386047',
        3,
      )
      for (let j = -4; j <= 4; j++)
        leaf(c, x + 9, y - 8, 42, 16, -1.81 + j * 0.34, j % 2 ? '#ffccc7' : '#f18e9a')
    }
  }
  return c.canvas
}
