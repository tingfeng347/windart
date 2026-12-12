import { clamp } from './math.js'

export const inks = [
  { name: ['群青黄', 'Daybreak'], a: ['#ffdf23', '#172adc'], b: ['#101887', '#ffb3ed'] },
  { name: ['朱砂黑', 'Vermilion'], a: ['#ff5435', '#171519'], b: ['#15171b', '#f6eedc'] },
  { name: ['森林绿', 'Canopy'], a: ['#b9fc66', '#004d3a'], b: ['#004837', '#e5ffac'] },
  { name: ['糖果粉', 'Candy'], a: ['#f8a7c7', '#af1138'], b: ['#aa173d', '#fff5d2'] },
  { name: ['靛蓝白', 'Indigo'], a: ['#feffe9', '#0c1a45'], b: ['#124faf', '#e8f8ff'] },
]
export const poems = [
  { zh: ['白昼', '夜色'], en: ['SUN', 'MOON'] },
  { zh: ['你好', '再见'], en: ['HELLO', 'BYE'] },
  { zh: ['山高', '海阔'], en: ['PEAK', 'TIDE'] },
  { zh: ['呼吸', '心跳'], en: ['INHALE', 'EXHALE'] },
]
export const initialPrint = (language, id = 0) => ({
  id,
  words: poems[id][language].slice(),
  ink: id,
  ridges: 9,
  custom: false,
})
export function validPrint(data) {
  return (
    !!data &&
    Number.isInteger(data.id) &&
    !!poems[data.id] &&
    Array.isArray(data.words) &&
    data.words.length === 2 &&
    data.words.every((s) => typeof s === 'string' && s.length <= 24) &&
    Number.isInteger(data.ink) &&
    !!inks[data.ink] &&
    Number.isInteger(data.ridges) &&
    data.ridges >= 5 &&
    data.ridges <= 16 &&
    typeof data.custom === 'boolean'
  )
}
const slope = (48 * Math.PI) / 180
export const maxYaw = 42
// The flat sheet alternates strips from A and B. With the two surfaces folded
// by ±48 degrees, rotating by 42 degrees puts the far side exactly edge-on.
export function pleat(ridges, turn) {
  const yaw = (clamp(turn, -1, 1) * maxYaw * Math.PI) / 180
  const widths = [Math.max(0, Math.cos(slope + yaw)), Math.max(0, Math.cos(slope - yaw))]
  const rises = [Math.sin(slope + yaw), -Math.sin(slope - yaw)]
  let x = 0,
    z = 0
  const strips = []
  for (let i = 0; i < ridges; i++)
    for (let face = 0; face < 2; face++) {
      const w = widths[face] / ridges,
        dz = rises[face] / ridges
      strips.push({ face, i, x, w, z, dz })
      x += w
      z += dz
    }
  return { strips, width: x, depth: z }
}
export function sheetLayout(ridges, width, height) {
  const stripe = Math.floor((0.94 * width) / (ridges * 2))
  const edge = ridges * stripe
  const left = Math.round(width / 2 - edge)
  const top = Math.round((height - edge) / 2)
  const lines = Array.from({ length: ridges * 2 + 1 }, (_, i) => ({
    x: i * stripe + left,
    kind: i === 0 || i === ridges * 2 ? 'trim' : i % 2 ? 'mountain' : 'valley',
  }))
  return { stripe, edge, left, top, lines }
}
