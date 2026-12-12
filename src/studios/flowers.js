import { clamp, colorMix, random, mix, validSeed, TAU } from './math.js'

// A seed packet is portable. The five weights describe ancestry, the
// integer is the individual plant's repeatable variation.
export const species = [
  {
    zh: '橘焰',
    en: 'Ember Silk',
    tip: '#ffb24d',
    mid: '#ff531c',
    heart: '#9e120b',
    eye: '#401913',
    pollen: '#ffb538',
    leaf: '#445b25',
    paper: '#f5f0de',
    rings: 5,
    petals: 17,
    width: 0.165,
    cup: 0.19,
    edge: 0.22,
    taper: 0.86,
    size: 0.135,
  },
  {
    zh: '月白',
    en: 'Moon Milk',
    tip: '#fffef7',
    mid: '#fff6d8',
    heart: '#fac351',
    eye: '#a44605',
    pollen: '#ffb000',
    leaf: '#485738',
    paper: '#d6e2ca',
    rings: 2,
    petals: 19,
    width: 0.155,
    cup: 0.07,
    edge: 0.24,
    taper: 0.62,
    size: 0.229,
  },
  {
    zh: '蓝雾',
    en: 'Blue Hour',
    tip: '#a09dff',
    mid: '#504cec',
    heart: '#170857',
    eye: '#17183b',
    pollen: '#b9d4ff',
    leaf: '#2c6050',
    paper: '#f1e7dc',
    rings: 4,
    petals: 12,
    width: 0.224,
    cup: 0.37,
    edge: 0.81,
    taper: 0.63,
    size: 0.15,
  },
  {
    zh: '绯雪',
    en: 'Cherry Haze',
    tip: '#ffcdd8',
    mid: '#e64081',
    heart: '#73072c',
    eye: '#65222e',
    pollen: '#ffcc58',
    leaf: '#364e28',
    paper: '#f2e7ed',
    rings: 6,
    petals: 11,
    width: 0.273,
    cup: 0.33,
    edge: 0.86,
    taper: 0.5,
    size: 0.115,
  },
  {
    zh: '日晷',
    en: 'Sundial',
    tip: '#ffe76b',
    mid: '#ffa914',
    heart: '#da5305',
    eye: '#361512',
    pollen: '#9d4f10',
    leaf: '#516829',
    paper: '#e7eddf',
    rings: 3,
    petals: 24,
    width: 0.122,
    cup: 0.12,
    edge: 0.18,
    taper: 1.35,
    size: 0.245,
  },
]
export function origin(i = 0) {
  return {
    seed: [64673, 200231, 889199, 412218, 902934][i],
    ancestry: species.map((_, j) => +(i === j) * 100),
    generation: 0,
  }
}
export function validFlower(f) {
  return (
    !!f &&
    validSeed(f.seed) &&
    Array.isArray(f.ancestry) &&
    f.ancestry.length === species.length &&
    f.ancestry.every((v) => Number.isInteger(v) && v >= 0 && v <= 100) &&
    f.ancestry.reduce((a, b) => a + b, 0) === 100 &&
    Number.isInteger(f.generation) &&
    f.generation >= 0 &&
    f.generation <= 999
  )
}
export function cross(a, b, seed) {
  const rng = random(seed)
  const ratio = 0.36 + rng() * 0.28
  const ancestry = a.ancestry.map((w, i) => Math.round(mix(w, b.ancestry[i], ratio)))
  const index = ancestry.indexOf(Math.max(...ancestry))
  ancestry[index] += 100 - ancestry.reduce((a, b) => a + b, 0)
  return { seed, ancestry, generation: Math.min(Math.max(a.generation, b.generation) + 1, 999) }
}
const names = [
  ['晚', '夕', '霞', '橘', '琥', '赤', '绛', '暖'],
  ['星', '皎', '月', '云', '霁', '晨', '霜', '素'],
  ['海', '蓝', '澜', '夜', '暮', '碧', '汐', '紫'],
  ['樱', '胭', '春', '玫', '桃', '绯', '茜', '粉'],
  ['秋', '浅', '金', '砂', '日', '茶', '麦', '蜜'],
]
const adjectives = [
  ['Amber', 'Copper', 'Solar', 'Ginger'],
  ['Opal', 'Linen', 'Snow', 'Ivory'],
  ['Iris', 'Indigo', 'Violet', 'Ocean'],
  ['Rose', 'Blush', 'Coral', 'Sakura'],
  ['Honey', 'Lemon', 'Mango', 'Golden'],
]
export function flowerName(f, lang) {
  const i = f.ancestry.indexOf(Math.max(...f.ancestry))
  if (!f.generation) return species[i][lang]
  const rng = random(f.seed)
  const pick = (list) => list[Math.floor(rng() * list.length)]
  return lang === 'zh'
    ? pick(names[i]) + pick('焰纱光潮雨岚语蝶绸露锦羽绒歌砂澈')
    : pick(adjectives[i]) +
        ' ' +
        pick(['Tide', 'Wisp', 'Lace', 'Dawn', 'Pearl', 'Echo', 'Mist', 'Flare', 'Poem', 'Ray', 'Sky', 'Silk'])
}
export function phenotype(f) {
  const rng = random(f.seed)
  const pick = () => {
    let t = rng() * 100
    return species[f.ancestry.findIndex((w) => (t -= w) < 0)]
  }
  const trait = (key) => species.reduce((sum, sp, i) => sum + (sp[key] * f.ancestry[i]) / 100, 0)
  const a = pick(),
    b = pick(),
    c = pick()
  const variance = f.generation ? 1 : 0
  const vary = (amount) => 1 + variance * amount * (rng() * 2 - 1)
  const result = { seed: f.seed }
  const strongest = species[f.ancestry.indexOf(Math.max(...f.ancestry))]
  for (const key of ['tip', 'mid', 'heart', 'eye', 'pollen', 'leaf', 'paper']) {
    const base = ['tip', 'mid'].includes(key) ? a : ['eye', 'pollen'].includes(key) ? b : strongest
    result[key] = colorMix(base[key], c[key], rng() * 0.4)
  }
  result.tip = colorMix(result.tip, pick().tip, variance * 0.46)
  if (f.generation) result.mid = colorMix(result.mid, rng() > 0.6 ? result.heart : result.tip, rng() * 0.3)
  result.rings = Math.max(2, Math.round(trait('rings') * vary(0.33)))
  result.petals = Math.round(trait('petals') * vary(0.26))
  result.width = clamp(((trait('width') * trait('petals')) / result.petals) * vary(0.15), 0.09, 0.34)
  result.cup = trait('cup') * vary(0.45)
  result.edge = trait('edge') * vary(0.38)
  result.taper = trait('taper') * vary(0.3)
  result.size = trait('size') * vary(0.18)
  return result
}
export function petals(p) {
  const rng = random(p.seed + 79)
  const all = []
  for (let layer = 0; layer < p.rings; layer++) {
    const k = layer / (p.rings - 1)
    const count = Math.round(p.petals * (1 - 0.42 * k))
    for (let j = 0; j < count; j++) {
      all.push({
        angle: ((j + rng() * 0.23 + layer * 0.48) * TAU) / count,
        k,
        length: (1 - 0.52 * k ** 1.42) * (0.91 + 0.13 * rng()),
        width: p.width * (1 - k * 0.27) * (0.9 + 0.18 * rng()),
        lift: p.cup + 0.47 * k + (rng() - 0.45) * 0.16,
        twist: (rng() - 0.44) * 0.77,
        shift: (rng() - 0.5) * 0.125,
        tone: rng(),
        phase: rng() * TAU,
      })
    }
  }
  return all
}

// Shared botanical illustration for the specimen tray, stamps and the
// WebGL-free renderer. It uses the same petal layout as the 3D plant.
export function illustrate(ctx, flower, x, y, radius, openness = 1) {
  const p = phenotype(flower)
  const rng = random(flower.seed)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(radius, radius)
  const open = 0.25 + 0.75 * openness
  ctx.scale(open, open)
  for (const petal of petals(p)) {
    const { k, length: l, width: w, angle, shift, tone } = petal
    ctx.save()
    ctx.rotate(angle)
    const first = p.size * 0.48
    const end = (0.89 * l + first) * (1 - 0.12 * k)
    const grad = ctx.createLinearGradient(0, first, 0, end)
    grad.addColorStop(0, p.heart)
    grad.addColorStop(0.45, colorMix(p.heart, p.mid, 0.68 + tone * 0.25))
    grad.addColorStop(0.8, p.mid)
    grad.addColorStop(1, colorMix(p.mid, p.tip, 0.7 + tone * 0.26))
    const path = new Path2D()
    path.moveTo(0, first)
    for (let side = 1; side >= -1; side -= 2)
      for (let n = 0; n <= 30; n++) {
        const t = side === 1 ? n / 30 : 1 - n / 30
        const h =
          w *
          (Math.sin(t ** 1.38 * Math.PI) ** (0.52 * p.taper) + Math.sin(t * 26 + tone * 4) * 0.03 * p.edge)
        path.lineTo(shift * t * t + side * h, mix(first, end, t) + p.edge * 0.011 * Math.sin(t * 50))
      }
    path.closePath()
    ctx.fillStyle = grad
    ctx.fill(path)
    ctx.save()
    ctx.clip(path)
    ctx.lineWidth = 0.0028
    for (let a = -8; a <= 8; a++) {
      ctx.strokeStyle = a % 2 ? '#ffffff29' : '#3c170c24'
      ctx.beginPath()
      ctx.moveTo(0, first)
      ctx.quadraticCurveTo(shift * 0.23 + a * w * 0.11, end * 0.56, shift + a * w * 0.1, end)
      ctx.stroke()
    }
    ctx.restore()
    ctx.lineWidth = 0.003
    ctx.strokeStyle = colorMix(p.heart, p.tip, 0.3) + '55'
    ctx.stroke(path)
    ctx.restore()
  }
  ctx.beginPath()
  ctx.arc(0, 0, p.size * 1.17, 0, TAU)
  ctx.fillStyle = p.eye
  ctx.fill()
  for (let n = 0; n < 520; n++) {
    const d = Math.sqrt(n / 520),
      r = p.size * d * 1.25,
      a = n * 2.39996
    ctx.beginPath()
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, p.size * (0.029 + rng() * 0.04), 0, TAU)
    ctx.fillStyle = colorMix(p.eye, p.pollen, clamp(d ** 2 + rng() * 0.38))
    ctx.fill()
  }
  ctx.restore()
}
