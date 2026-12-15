import { decodeTexture, textureSource } from '../../texture.js'
import { clamp, randomSource } from './geometry.js'

function surface(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')
}

export class SignAtlas {
  constructor() {
    this.size = 2048
    this.context = surface(this.size, this.size)
    this.tiles = new Map()
    this.rows = []
  }

  place(text, fg, bg, font, vertical, ratio) {
    const key = [text, fg, bg, font, vertical].join('|')
    if (this.tiles.has(key)) return this.tiles.get(key)
    const width = vertical ? 64 : clamp(Math.round(72 * ratio), 72, 352)
    const height = vertical ? clamp(52 * text.length, 128, 480) : 72
    let row = this.rows.find((item) => item.height === height && item.left + width + 8 <= this.size)
    if (!row) {
      const prev = this.rows.at(-1)
      row = { top: prev ? prev.top + prev.height + 8 : 4, height, left: 4 }
      if (row.top + height + 4 > this.size) throw new Error('街区招牌图集已满')
      this.rows.push(row)
    }
    const left = row.left,
      top = row.top
    row.left += width + 8
    const context = this.context
    context.save()
    context.translate(left, top)
    context.fillStyle = bg || 'transparent'
    context.fillRect(0, 0, width, height)
    context.fillStyle = fg
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    const size = vertical ? 46 : font === 'script' ? 59 : 50
    const family =
      font === 'script'
        ? 'Yellowtail'
        : font === 'condensed'
          ? 'Barlow'
          : '900 ' + size + 'px Arial, sans-serif'
    context.font = font === 'bold' ? family : `${size}px ${family}`
    if (vertical) {
      const step = (height - 14) / text.length
      Array.from(text).forEach((char, index) =>
        context.fillText(char, width / 2, 9 + step * (index + 0.5), width * 0.9),
      )
    } else {
      context.fillText(text, width / 2, height * 0.53, width * 0.94)
    }
    context.restore()
    const uv = [
      [1, 1],
      [width - 1, 1],
      [width - 1, height - 1],
      [1, height - 1],
    ].map(([x, y]) => [(left + x) / this.size, (top + y) / this.size])
    this.tiles.set(key, uv)
    return uv
  }
}

function frond() {
  const context = surface(512, 1024)
  const random = randomSource(998132)
  for (const side of [-1, 1]) {
    for (let index = 0; index < 51; index++) {
      const progress = index / 51
      const start = 45 + 880 * progress + random() * 12
      const spread = (0.73 + 0.27 * random()) * Math.pow(Math.sin((progress * 0.9 + 0.09) * Math.PI), 0.55)
      const dx = side * 248 * spread
      const dy = Math.min(1022 - start, (55 + 115 * progress + random() * 44) * (spread + 0.22))
      if (random() < 0.085) continue
      const gray = 142 + Math.floor(random() * 108)
      context.fillStyle = `rgb(${gray},${gray},${gray})`
      context.beginPath()
      context.moveTo(256, start)
      context.quadraticCurveTo(256 + dx * 0.68, start + dy * 0.1, 256 + dx, start + dy)
      context.quadraticCurveTo(256 + dx * 0.6, start + dy * 0.21, 256, start + 18)
      context.fill()
      context.strokeStyle = '#ffffff50'
      context.lineWidth = 2
      context.beginPath()
      context.moveTo(256, start + 9)
      context.quadraticCurveTo(256 + dx * 0.64, start + dy * 0.17, 256 + dx, start + dy)
      context.stroke()
    }
  }
  context.fillStyle = '#f9f6bd'
  context.beginPath()
  context.moveTo(248, 0)
  context.lineTo(264, 0)
  context.lineTo(256, 1024)
  context.fill()
  return context.canvas
}

export function loadSignFonts() {
  const fonts = ['48px Yellowtail', '48px Barlow', 'italic 700 48px Barlow']
  return Promise.all(fonts.map((name) => document.fonts.load(name)))
}

export async function loadArt(upload) {
  const names = [
    'evening',
    'day',
    'asphalt_02',
    'asphalt_02_nor_gl',
    'asphalt_02_rough',
    'coast_sand_01',
    'palm_tree_bark',
  ]
  // Texture slots are fixed, but upload in completion order. Release each
  // full-size bitmap immediately, even if a different download fails.
  const textures = names.map(async (name, slot) => {
    const image = await decodeTexture(await textureSource(`./palmline/${name}.jpg`))
    try {
      upload(slot, image)
    } finally {
      image.close?.()
    }
  })
  upload(7, frond())
  await Promise.all(textures)
}
