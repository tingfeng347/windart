export const TAU = Math.PI * 2
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
export const lerp = (from, to, amount) => from + (to - from) * amount
export const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
export const approach = (from, to, rate, dt) => lerp(from, to, 1 - Math.exp(-rate * dt))
export const unit = vector => {
  const size = Math.hypot(...vector) || 1
  return vector.map(component => component / size)
}
export const cross = (left, right) => [
  left[1] * right[2] - left[2] * right[1],
  left[2] * right[0] - left[0] * right[2],
  left[0] * right[1] - left[1] * right[0]
]
export const dot = (left, right) => left[0] * right[0] + left[1] * right[1] + left[2] * right[2]
const subtract = (left, right) => [left[0] - right[0], left[1] - right[1], left[2] - right[2]]
export function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function transform(x, y, z, yaw = 0, pitch = 0, roll = 0, scale = 1) {
  const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw)
  const cosPitch = Math.cos(pitch), sinPitch = Math.sin(pitch)
  const cosRoll = Math.cos(roll), sinRoll = Math.sin(roll)
  return new Float32Array([
    (cosYaw * cosRoll - sinYaw * sinPitch * sinRoll) * scale, cosPitch * sinRoll * scale, (sinYaw * cosRoll + cosYaw * sinPitch * sinRoll) * scale, 0,
    (-cosYaw * sinRoll - sinYaw * sinPitch * cosRoll) * scale, cosPitch * cosRoll * scale, (-sinYaw * sinRoll + cosYaw * sinPitch * cosRoll) * scale, 0,
    -sinYaw * cosPitch * scale, -sinPitch * scale, cosYaw * cosPitch * scale, 0,
    x, y, z, 1
  ])
}

export function multiply(left, right) {
  const product = new Float32Array(16)
  for (let col = 0; col < 16; col += 4) {
    for (let row = 0; row < 4; row++) {
      product[col + row] = left[row] * right[col] + left[row + 4] * right[col + 1] + left[row + 8] * right[col + 2] + left[row + 12] * right[col + 3]
    }
  }
  return product
}

export function camera(position, forward, fov, aspect, up = [0, 1, 0], ortho = 0) {
  const back = unit(forward).map(value => -value)
  const right = unit(cross(up, back))
  const vertical = cross(back, right)
  const view = new Float32Array([
    right[0], vertical[0], back[0], 0,
    right[1], vertical[1], back[1], 0,
    right[2], vertical[2], back[2], 0,
    -dot(right, position), -dot(vertical, position), -dot(back, position), 1
  ])
  const near = 0.18, far = ortho ? 560 : 1250
  const tangent = Math.tan(fov / 2)
  const projection = ortho
    ? [1 / ortho,0,0,0, 0,1 / ortho,0,0, 0,0,-2 / far,0, 0,0,-1,1]
    : [1 / (tangent * aspect),0,0,0, 0,1 / tangent,0,0, 0,0,(far + near) / (near - far),-1, 0,0,2 * far * near / (near - far),0]
  const matrix = multiply(projection, view)
  const planes = []
  for (let axis = 0; axis < 3; axis++) {
    for (const side of [-1, 1]) {
      const [px, py, pz, offset] = [0, 4, 8, 12].map(index => matrix[index + 3] + side * matrix[index + axis])
      planes.push({px, py, pz, offset})
    }
  }
  return {matrix, planes, position, forward: back.map(value => -value), right, vertical, tangent, aspect}
}

export function screenPoint({matrix}, x, y, z) {
  const depth = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15]
  return {
    x: 0.5 + (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / (2 * depth),
    y: 0.5 - (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / (2 * depth),
    depth
  }
}

const palette = new Map()
function rgb(color) {
  let value = palette.get(color)
  if (value === undefined) {
    value = parseInt(color.slice(1), 16)
    palette.set(color, value)
  }
  return value
}

const noUV = [0, 0]
const corners = [[0, 0], [1, 0], [1, 1], [0, 1]]
export const stride = 28

export class Geometry {
  constructor(atlas) {
    this.atlas = atlas
    this.count = 0
    this.groups = []
    this.allocate(4096)
    this.group(0, 0, Infinity)
  }

  allocate(size) {
    const buffer = new ArrayBuffer(size * stride)
    if (this.bytes) new Uint8Array(buffer).set(this.bytes)
    this.floats = new Float32Array(buffer)
    this.bytes = new Uint8Array(buffer)
    this.signed = new Int8Array(buffer)
    this.capacity = size
  }

  group(x, z, range = 380) {
    this.current = {first: this.count, count: 0, x, z, range, minX: Infinity, minY: Infinity, minZ: Infinity, maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity}
    this.groups.push(this.current)
  }

  vertex(point, normal, color, material, uv = noUV) {
    if (this.count === this.capacity) this.allocate(this.capacity * 2)
    const offset = this.count++ * 7
    const bytes = offset * 4
    this.floats[offset] = point[0]
    this.floats[offset + 1] = point[1]
    this.floats[offset + 2] = point[2]
    this.signed[bytes + 12] = Math.round(127 * normal[0])
    this.signed[bytes + 13] = Math.round(127 * normal[1])
    this.signed[bytes + 14] = Math.round(127 * normal[2])
    this.bytes[bytes + 16] = color >> 16
    this.bytes[bytes + 17] = color >> 8
    this.bytes[bytes + 18] = color
    this.bytes[bytes + 19] = material
    this.floats[offset + 5] = uv[0]
    this.floats[offset + 6] = uv[1]
    const bounds = this.current
    bounds.count++
    bounds.minX = Math.min(bounds.minX, point[0])
    bounds.minY = Math.min(bounds.minY, point[1])
    bounds.minZ = Math.min(bounds.minZ, point[2])
    bounds.maxX = Math.max(bounds.maxX, point[0])
    bounds.maxY = Math.max(bounds.maxY, point[1])
    bounds.maxZ = Math.max(bounds.maxZ, point[2])
  }

  smooth(first, second, third, firstNormal, secondNormal, thirdNormal, color, material = 0) {
    const value = rgb(color)
    this.vertex(first, firstNormal, value, material)
    this.vertex(second, secondNormal, value, material)
    this.vertex(third, thirdNormal, value, material)
  }

  tri(first, second, third, color, material = 0) {
    const normal = unit(cross(subtract(second, first), subtract(third, first)))
    this.smooth(first, second, third, normal, normal, normal, color, material)
  }

  quad(first, second, third, fourth, color, material = 0) {
    this.uvQuad(first, second, third, fourth, color, material, corners)
  }

  uvQuad(first, second, third, fourth, color, material, uv) {
    const normal = unit(cross(subtract(third, first), subtract(fourth, second)))
    const value = rgb(color)
    this.vertex(first, normal, value, material, uv[0])
    this.vertex(second, normal, value, material, uv[1])
    this.vertex(third, normal, value, material, uv[2])
    this.vertex(first, normal, value, material, uv[0])
    this.vertex(third, normal, value, material, uv[2])
    this.vertex(fourth, normal, value, material, uv[3])
  }

  box(x, y, z, width, height, depth, color, material = 0, yaw = 0) {
    const cos = Math.cos(yaw) / 2, sin = Math.sin(yaw) / 2
    const point = (dx, dy, dz) => [x + dx * cos - dz * sin, y + dy / 2, z + dx * sin + dz * cos]
    const frontLeft = point(-width, -height, depth), frontRight = point(width, -height, depth)
    const backLeft = point(-width, -height, -depth), backRight = point(width, -height, -depth)
    const topLeft = point(-width, height, depth), topRight = point(width, height, depth)
    const farLeft = point(-width, height, -depth), farRight = point(width, height, -depth)
    this.quad(frontLeft, frontRight, topRight, topLeft, color, material)
    this.quad(backRight, backLeft, farLeft, farRight, color, material)
    this.quad(frontRight, backRight, farRight, topRight, color, material)
    this.quad(backLeft, frontLeft, topLeft, farLeft, color, material)
    this.quad(topLeft, topRight, farRight, farLeft, color, material)
    this.quad(backLeft, backRight, frontRight, frontLeft, color, material)
  }

  tube(start, end, bottom, top, color, material = 0, sides = 8) {
    const axis = unit(subtract(end, start))
    const right = unit(cross(axis, Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]))
    const up = cross(axis, right)
    let lastLow, lastHigh
    for (let step = 0; step <= sides; step++) {
      const angle = TAU * step / sides
      const radial = right.map((value, index) => value * Math.cos(angle) + up[index] * Math.sin(angle))
      const low = start.map((value, index) => value + bottom * radial[index])
      const high = end.map((value, index) => value + top * radial[index])
      if (step > 0) {
        if (bottom > 0) this.tri(start, low, lastLow, color, material)
        if (top > 0) this.tri(end, lastHigh, high, color, material)
        this.quad(lastLow, low, high, lastHigh, color, material)
      }
      lastLow = low
      lastHigh = high
    }
  }

  sign(x, y, z, width, height, yaw, text, fg, bg, font = 'bold', vertical = false) {
    const uv = this.atlas.place(text, fg, bg, font, vertical, width / height)
    const dx = Math.cos(yaw) * width * 0.5, dz = Math.sin(yaw) * width * 0.5
    const upper = y + height / 2, lower = y - height / 2
    this.uvQuad([x - dx, upper, z - dz], [x + dx, upper, z + dz], [x + dx, lower, z + dz], [x - dx, lower, z - dz], '#ffffff', 14, uv)
  }
}
