import { xs, zs, roadRadius, streetX, streetZ } from './city.js'
import { TAU, clamp } from './geometry.js'
import { navigation } from './missions.js'

const mapWidth = 720,
  mapHeight = 1008,
  centerX = -190,
  centerZ = 20

function stroke(context, points, color, width) {
  context.strokeStyle = color
  context.lineWidth = width
  context.beginPath()
  points.forEach(([x, z], index) => (index ? context.lineTo(x, z) : context.moveTo(x, z)))
  context.stroke()
}

function dot(context, x, y, radius, fill, border, weight = 1) {
  context.beginPath()
  context.arc(x, y, radius, 0, TAU)
  if (fill) {
    context.fillStyle = fill
    context.fill()
  }
  if (border) {
    context.lineWidth = weight
    context.strokeStyle = border
    context.stroke()
  }
}

function drawBase(world) {
  const canvas = document.createElement('canvas')
  canvas.width = 1440
  canvas.height = 2016
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  ctx.translate(mapWidth / 2 - centerX, mapHeight / 2 - centerZ)
  ctx.fillStyle = '#203032'
  ctx.fillRect(-600, -500, 900, 1070)
  ctx.fillStyle = '#38484b'
  ctx.fillRect(-453, -435, 486, 913)
  ctx.fillStyle = '#283639'
  for (const box of world.solids) {
    if (box.width < 3 || box.depth < 3 || box.height < 3) continue
    ctx.fillRect(box.left, box.north, box.width, box.depth)
  }
  ctx.fillStyle = '#536355'
  ctx.fillRect(11, -500, 15, 1050)
  ctx.fillStyle = '#ac9d7d'
  ctx.fillRect(26, -500, 40, 1050)
  ctx.fillStyle = '#387f85'
  ctx.fillRect(66, -500, 160, 1050)
  for (let stripe = 0; stripe < 5; stripe++) {
    const points = []
    for (let z = -500; z < 540; z += 3) points.push([64 + stripe * 8 + Math.sin(z * 0.075 + stripe) * 1.6, z])
    stroke(ctx, points, stripe === 0 ? '#b6d5c7' : '#98decb39', stripe === 0 ? 4 : 1.3)
  }
  ctx.lineCap = 'square'
  for (const outline of [true, false]) {
    for (const road of xs)
      stroke(
        ctx,
        [
          [road, zs[0]],
          [road, zs.at(-1)],
        ],
        outline ? '#122327' : '#97a2a0',
        roadRadius(road) * 1.24 + (outline ? 3 : 0),
      )
    for (const road of zs)
      stroke(
        ctx,
        [
          [xs[0], road],
          [0, road],
        ],
        outline ? '#122327' : '#97a2a0',
        10 + (outline ? 3 : 0),
      )
  }
  stroke(
    ctx,
    [
      [18, -492],
      [18, 527],
    ],
    '#efdfb3',
    2,
  )
  for (const z of zs)
    stroke(
      ctx,
      [
        [9, z],
        [32, z],
      ],
      '#ece3c2',
      2,
    )
  return canvas
}

export class MapDisplay {
  constructor(world, element) {
    this.base = drawBase(world)
    this.mini = element('mini').getContext('2d')
    this.atlas = element('atlas').getContext('2d')
  }

  point(event) {
    const rect = this.atlas.canvas.getBoundingClientRect()
    let x = clamp(centerX + ((event.clientX - rect.left) / rect.width - 0.5) * mapWidth, -438, 61)
    let z = clamp(centerZ + ((event.clientY - rect.top) / rect.height - 0.5) * mapHeight, -420, 460)
    if (x < 11) {
      const col = streetX(x),
        row = streetZ(z)
      if (Math.abs(col - x) < Math.abs(row - z)) x = col
      else z = row
    }
    return [x, z]
  }

  draw(game, large = false) {
    const ctx = large ? this.atlas : this.mini
    const { player, car, trip } = game,
      target = trip.target
    const yaw = large ? 0 : game.cameraYaw
    const zoom = large ? 1 : 1.87 / (1 + Math.abs(player.speed) * 0.005)
    const x = large ? centerX : player.x,
      z = large ? centerZ : player.z
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.save()
    ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2)
    if (large) ctx.scale(ctx.canvas.width / mapWidth, ctx.canvas.height / mapHeight)
    else {
      dot(ctx, 0, 0, 243, '#132327e6', '#10181a', 12)
      ctx.clip()
      ctx.globalAlpha = 0.91
    }
    ctx.save()
    ctx.rotate(-yaw)
    ctx.scale(zoom, zoom)
    ctx.translate(-x, -z)
    ctx.drawImage(this.base, centerX - mapWidth / 2, centerZ - mapHeight / 2, mapWidth, mapHeight)
    ctx.globalAlpha = 1
    if (large) {
      ctx.textAlign = 'center'
      ctx.fillStyle = '#bcd4ccbf'
      ctx.font = '600 24px Barlow, sans-serif'
      for (const [name, dx, dz] of [
        ['NORTH POINT', -222, -455],
        ['CORAL PARK', -273, -249],
        ['DOWNTOWN', -178, 84],
        ['SOLANA', -59, 294],
        ['SOUTH POINT', -209, 509],
      ])
        ctx.fillText(name, dx, dz)
      ctx.save()
      ctx.translate(117, 4)
      ctx.rotate(Math.PI / 2)
      ctx.font = '46px Yellowtail'
      ctx.fillText('Solana Bay', 0, 0)
      ctx.restore()
    }
    if (target) {
      ctx.lineJoin = ctx.lineCap = 'round'
      const path = navigation(player, target)
      stroke(ctx, path, '#604221', large ? 12 : 9)
      stroke(ctx, path, '#ffd159', large ? 8 : 6)
    }
    const point = (object) => [object.x, object.z]
    if (large && game.trip.task) {
      for (const [px, pz] of game.trip.task.stops.slice(game.trip.step + 1))
        dot(ctx, px, pz, 7, '#ebd7a7', '#5d4c30', 2)
    }
    if (!game.inCar) dot(ctx, ...point(car), 10, '#8af8db', '#142f35', 3)
    for (const parked of game.parked) {
      if (Math.hypot(parked.x - player.x, parked.z - player.z) < 11) continue
      dot(ctx, ...point(parked), large ? 5.3 : 2.85, '#95f5d0', '#193632', large ? 1.6 : 1.4)
    }
    ctx.restore()
    if (target) {
      ctx.save()
      const dx = (target.x - x) * zoom,
        dz = (target.z - z) * zoom
      const limit = dz < 0 && Math.abs(dx) < Math.abs(dz) * 0.27 ? 151 : 202
      const amount = large ? 1 : Math.min(1, limit / Math.hypot(dx, dz))
      ctx.rotate(-yaw)
      ctx.translate(dx * amount, dz * amount)
      ctx.rotate(yaw + Math.PI / 4)
      ctx.fillStyle = '#ffd258'
      ctx.strokeStyle = '#3b3021'
      ctx.lineWidth = 4
      const radius = large ? 13 : 15
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
      ctx.strokeRect(-radius, -radius, radius * 2, radius * 2)
      ctx.fillStyle = '#46341a'
      ctx.fillRect(-4, -4, 8, 8)
      ctx.restore()
    }
    ctx.save()
    ctx.translate((player.x - x) * zoom, (player.z - z) * zoom)
    ctx.rotate(player.yaw - yaw)
    ctx.scale(large ? 0.95 : 1.35, large ? 0.95 : 1.35)
    dot(ctx, 0, 0, 28, '#68f5db29')
    ctx.beginPath()
    ctx.moveTo(0, -21)
    ctx.lineTo(14, 15)
    ctx.lineTo(0, 10)
    ctx.lineTo(-14, 15)
    ctx.closePath()
    ctx.fillStyle = '#fffefa'
    ctx.strokeStyle = '#152528'
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.fill()
    ctx.restore()
    if (!large) {
      dot(ctx, 0, 0, 235, null, '#1a2225', 13)
      dot(ctx, 0, 0, 243, null, '#fffde899', 3)
      dot(ctx, 0, 0, 228, null, '#fffde878', 2)
    }
    const nx = large ? -302 : -208 * Math.sin(yaw),
      nz = large ? -450 : -208 * Math.cos(yaw)
    dot(ctx, nx, nz, 23, '#162426', '#fffbebbd', 2)
    ctx.fillStyle = '#fffaf0'
    ctx.font = '600 31px Barlow, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('N', nx, nz + 11)
    ctx.restore()
  }
}
