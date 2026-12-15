import { BoxGeometry, Color, DoubleSide, Matrix3, Matrix4, Vector3 } from 'three'

const textures = new WeakMap()
function pixels(map, size) {
  const image = map.image
  if (!textures.has(image)) textures.set(image, new Map())
  const levels = textures.get(image)
  const step = Math.max(0, Math.min(3, Math.floor(Math.log2(image.width / size))))
  if (!levels.has(step)) {
    const source = step ? document.createElement('canvas') : image
    if (step) {
      source.width = image.width >> step
      source.height = image.height >> step
      const context = source.getContext('2d')
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, source.width, source.height)
    }
    levels.set(step, source.getContext('2d').getImageData(0, 0, source.width, source.height))
  }
  return levels.get(step)
}

function aluminumLight(normal) {
  const { x: horizontal, y: vertical, z: front } = normal
  const softbox = Math.max(0, -0.47 * horizontal + 0.56 * vertical + 0.68 * front)
  const rim = Math.max(0, 0.58 * horizontal + 0.12 * vertical + 0.8 * front)
  return 0.62 + vertical * 0.38 + front * 0.14 + 0.43 * softbox ** 18 + 0.36 * rim ** 24
}

function cavity(horizontal, vertical, depth) {
  const radius = horizontal * horizontal + vertical * vertical
  if (depth > 0.045 && radius < (depth < 10.5 ? 111 : 65)) {
    const entry = Math.min(depth, 19.9 - depth)
    const lip = Math.min(Math.abs(depth - 4.45), Math.abs(depth - 15.3))
    const shade = 0.37 + Math.max(0, 0.53 - entry * 0.13) + Math.min(0.34, -vertical * 0.048)
    return Math.max(0.1, shade) * (1 - 0.36 / (1 + 6 * lip * lip))
  }
  if ((vertical - 23.6) ** 2 + (depth - 5) ** 2 < 4.2)
    return 0.15 + Math.max(0, 0.54 - 0.31 * Math.min(horizontal - 0.9, 6.76 - horizontal))
  if ((vertical + 20) ** 2 + (depth - 6.4) ** 2 < 4.3)
    return 0.13 + Math.max(0, 0.51 - 0.24 * (8.86 - Math.abs(horizontal)))
  if (Math.max(0, Math.abs(horizontal) - 3.25) ** 2 + (vertical + 14.4) ** 2 < 3.4)
    return 0.12 + Math.max(0, 0.55 - 0.24 * Math.min(depth, 10.85 - depth))
  if (depth > 10.79 && radius > 94)
    return 1 - 0.32 / (1 + Math.abs(depth - 10.85) + Math.abs(radius - 95) * 0.09)
  return 1
}

export function canvasRenderer(canvas) {
  const context = canvas.getContext('2d')
  const vertices = []
  const position = new Vector3()
  const normal = new Vector3()
  const normalMatrix = new Matrix3()
  const transform = new Matrix4()
  const unitBox = new BoxGeometry()
  const tint = new Color()
  let width, height, image, depth, scale, wire, hatch

  function setDrawingBufferSize(cssWidth, cssHeight, ratio) {
    width = canvas.width = Math.floor(cssWidth * ratio)
    height = canvas.height = Math.floor(cssHeight * ratio)
    hatch = Math.max(5, Math.round(10 * ratio))
    image = context.createImageData(width, height)
    depth = new Float32Array(width * height)
  }

  function triangle(first, second, third, material, texture, clipped) {
    const area = (second.x - first.x) * (third.y - first.y) - (third.x - first.x) * (second.y - first.y)
    if (!area || (area > 0 && !clipped && material.side !== DoubleSide)) return
    if (first.y > second.y) [first, second] = [second, first]
    if (second.y > third.y) [second, third] = [third, second]
    if (first.y > second.y) [first, second] = [second, first]
    const bottom = Math.min(height, Math.ceil(third.y))
    const buffer = image.data
    for (let row = Math.max(0, Math.ceil(first.y)); row < bottom; row++) {
      const start = row < second.y ? first : second
      const end = row < second.y ? second : third
      const along = (row - first.y) / (third.y - first.y)
      const across = (row - start.y) / (end.y - start.y)
      const left = first.x + along * (third.x - first.x)
      const right = start.x + across * (end.x - start.x)
      const limit = Math.min(width, Math.ceil(Math.max(left, right)))
      for (let column = Math.max(0, Math.ceil(Math.min(left, right))); column < limit; column++) {
        const fraction = (column - left) / (right - left)
        const middle = fraction * (row < second.y ? across : 1 - across)
        const last = along * (1 - fraction) + (row < second.y ? 0 : fraction * across)
        const head = 1 - middle - last
        const pixel = row * width + column
        const distance = first.z * head + second.z * middle + third.z * last
        if (distance <= depth[pixel]) continue
        if (clipped && first.cut * head + second.cut * middle + third.cut * last < 0) continue
        depth[pixel] = distance
        const offset = pixel * 4
        buffer[offset + 3] = 255
        if (clipped && area > 0) {
          const line = (row + column) % hatch < hatch * 0.12
          buffer[offset] = line ? 172 : 247
          buffer[offset + 1] = line ? 97 : 199
          buffer[offset + 2] = line ? 31 : 133
          continue
        }
        const light = first.light * head + second.light * middle + third.light * last
        if (clipped) {
          const shade = light * cavity(
            first.localX * head + second.localX * middle + third.localX * last,
            first.localY * head + second.localY * middle + third.localY * last,
            first.localZ * head + second.localZ * middle + third.localZ * last,
          )
          buffer[offset] = 224 * shade - 14
          buffer[offset + 1] = 230 * shade - 3
          buffer[offset + 2] = 237 * shade + 6
        } else if (texture) {
          const horizontal = first.u * head + second.u * middle + third.u * last
          const vertical = first.v * head + second.v * middle + third.v * last
          const sample =
            4 *
            (Math.round(vertical * (texture.height - 1)) * texture.width +
              Math.round(horizontal * (texture.width - 1)))
          buffer[offset] = texture.data[sample] * light
          buffer[offset + 1] = texture.data[sample + 1] * light * (1 + first.highlight * 0.12)
          buffer[offset + 2] = texture.data[sample + 2] * light * (1 + first.highlight * 0.39)
        } else {
          buffer[offset] = tint.r * light
          buffer[offset + 1] = tint.g * light
          buffer[offset + 2] = tint.b * light
        }
      }
    }
  }

  function draw(geometry, materials, matrix) {
    const plane = materials.clippingPlanes?.[0]
    const { position: points, normal: normals, uv, color, visibility } = geometry.attributes
    normalMatrix.getNormalMatrix(matrix)
    for (let index = 0; index < points.count; index++) {
      const vertex = (vertices[index] ??= {})
      position.fromBufferAttribute(points, index).applyMatrix4(matrix)
      normal.fromBufferAttribute(normals, index).applyNormalMatrix(normalMatrix)
      vertex.x = width / 2 + scale * position.x
      vertex.y = height / 2 - scale * position.y
      vertex.z = position.z
      vertex.cut = plane ? plane.distanceToPoint(position) : 0
      if (plane) {
        vertex.localX = points.getX(index)
        vertex.localY = points.getY(index)
        vertex.localZ = points.getZ(index)
        vertex.light = aluminumLight(normal) * visibility.getX(index)
        continue
      }
      vertex.u = uv ? Math.min(1, Math.max(0, uv.getX(index))) : 0
      vertex.v = uv ? Math.min(1, Math.max(0, 1 - uv.getY(index))) : 0
      vertex.highlight = color ? color.getZ(index) - 1 : 0
      const key = -0.52 * normal.x + 0.75 * normal.y + 0.4 * normal.z
      vertex.light = 0.69 + key * 0.34 + 0.18 * normal.z
    }
    const indices = geometry.index?.array
    function faces(material, start, count) {
      if (!material.visible) return
      tint.copy(material.color).convertLinearToSRGB().multiplyScalar(255)
      const mapWidth = geometry.parameters?.width ?? (color ? 256 : 56)
      const texture = material.map && pixels(material.map, scale * matrix.getMaxScaleOnAxis() * mapWidth)
      for (let index = start; index < start + count; index += 3) {
        triangle(
          vertices[indices ? indices[index] : index],
          vertices[indices ? indices[index + 1] : index + 1],
          vertices[indices ? indices[index + 2] : index + 2],
          material,
          texture,
          !!plane,
        )
      }
    }
    if (Array.isArray(materials)) {
      for (const group of geometry.groups) faces(materials[group.materialIndex], group.start, group.count)
    } else faces(materials, 0, indices?.length ?? points.count)
  }

  function render(scene, camera) {
    scale = height / (camera.top - camera.bottom)
    depth.fill(-Infinity)
    image.data.fill(0)
    wire = null
    scene.traverseVisible((item) => {
      if (item.isLineSegments) wire = item
      if (!item.isMesh || item.material.stencilWrite || item.material.transparent) return
      if (item.isInstancedMesh) {
        for (let index = 0; index < item.count; index++) {
          item.getMatrixAt(index, transform)
          draw(unitBox, item.material, transform.premultiply(item.matrixWorld))
        }
      } else draw(item.geometry, item.material, item.matrixWorld)
    })
    context.putImageData(image, 0, 0)
    if (wire) {
      const points = wire.geometry.attributes.position
      context.strokeStyle = wire.material.color.getStyle()
      context.globalAlpha = wire.material.opacity
      context.beginPath()
      for (let index = 0; index < points.count; index++) {
        position.fromBufferAttribute(points, index).applyMatrix4(wire.matrixWorld)
        const horizontal = width / 2 + scale * position.x
        const vertical = height / 2 - scale * position.y
        if (index % 2) context.lineTo(horizontal, vertical)
        else context.moveTo(horizontal, vertical)
      }
      context.stroke()
      context.globalAlpha = 1
    }
  }
  return { setDrawingBufferSize, render }
}
