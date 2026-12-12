import { validVessel, newVessel } from './pottery.js'
import { validFlower, origin } from './flowers.js'
import { clamp, smooth } from './math.js'

export const seasons = [
  {
    zh: '春雨',
    en: 'Spring',
    tree: ['#954453', '#ce7683', '#faaca9', '#ffddd4', '#fff6ee'],
    bank: ['#436858', '#799464', '#adbd7e'],
  },
  {
    zh: '夏荷',
    en: 'Summer',
    tree: ['#173f31', '#246248', '#488444', '#87aa44', '#d4d976'],
    bank: ['#204c3a', '#507b40', '#93a54a'],
  },
  {
    zh: '秋枫',
    en: 'Autumn',
    tree: ['#732f21', '#ae3721', '#df4f21', '#f28330', '#ffc251'],
    bank: ['#51482a', '#998239', '#d7a047'],
  },
  {
    zh: '冬雪',
    en: 'Winter',
    tree: ['#857d74', '#a7a7a2', '#cbcccc', '#e5ebe9', '#ffffff'],
    bank: ['#45585a', '#849595', '#e2e6e3'],
  },
]
export function newGarden(dark = false) {
  return {
    season: 0,
    minute: dark ? 1170 : 980,
    weather: true,
    pan: 0,
    rise: 0,
    flower: origin(3),
    vessel: newVessel(),
  }
}
export function validGarden(value) {
  return (
    !!value &&
    Number.isInteger(value.season) &&
    !!seasons[value.season] &&
    Number.isInteger(value.minute) &&
    value.minute >= 300 &&
    value.minute <= 1260 &&
    typeof value.weather === 'boolean' &&
    validFlower(value.flower) &&
    validVessel(value.vessel) &&
    [value.pan, value.rise].every((n) => Number.isInteger(n) && Math.abs(n) <= 100)
  )
}
export function sunAt(minute) {
  const hour = minute / 60
  const phase = clamp((hour - 5.6) / 13)
  const day = smooth((hour - 5) / 1.8) * smooth((19.6 - hour) / 1.75)
  const gold = Math.max(Math.exp(-((hour - 6.38) ** 2) / 2), Math.exp(-((hour - 17.55) ** 2) / 2.2))
  return { day, gold, x: 0.27 + phase * 0.49, y: 0.39 - Math.sin(phase * Math.PI) * 0.28 }
}
export function gardenFrame(width, height) {
  const aspect = width / height
  const h = clamp(4.95 / aspect, 6.35, 9.3)
  const w = aspect * h
  const compact = clamp((w - 3.8) / 4.8)
  return { w, h, vase: -(1.29 + 1.26 * compact), tea: 1 + compact * 1.47, scale: 0.73 + compact * 0.27 }
}

// The vase is sampled at 85 levels. A thousandth of a modelling unit is
// enough for a postcard, and the compact profile fits in the existing QR.
export function packGarden(g) {
  const { vessel: v, flower: f } = g
  return [
    g.season,
    g.minute,
    +g.weather,
    g.pan,
    g.rise,
    f.seed,
    f.ancestry,
    f.generation,
    v.id,
    v.glaze,
    v.ribs,
    +v.fired,
    v.radii.map((r) => String.fromCharCode(48 + Math.round(1000 * r))).join(''),
  ]
}
export function unpackGarden(data) {
  if (!Array.isArray(data) || data.length !== 13) return null
  const [season, minute, weather, pan, rise, seed, ancestry, generation, id, glaze, ribs, fired, profile] =
    data
  if (
    typeof profile !== 'string' ||
    profile.length !== 85 ||
    ![0, 1].includes(fired) ||
    ![0, 1].includes(weather)
  )
    return null
  const radii = Array.from(profile, (c) => (c.charCodeAt(0) - 48) / 1000)
  const garden = {
    season,
    minute,
    weather: !!weather,
    pan,
    rise,
    flower: { seed, ancestry, generation },
    vessel: { id, glaze, ribs, fired: !!fired, radii },
  }
  return validGarden(garden) ? garden : null
}
