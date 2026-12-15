import { BoxGeometry, Color, DoubleSide, Matrix3, Matrix4, Vector3 } from 'three'

const textures = new WeakMap()
function pixels(map) {
  const image = map.image
  if (!textures.has(image)) {
    const context = image.getContext('2d')
    textures.set(image, context.getImageData(0, 0, image.width, image.height))
  }
  return textures.get(image)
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
  let width, height, image, depth, scale, wire

  function setDrawingBufferSize(cssWidth, cssHeight, ratio) {
    width = canvas.width = Math.floor(cssWidth * ratio)
    height = canvas.height = Math.floor(cssHeight * ratio)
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
          const line = (row + column) % 8 < 2
          buffer[offset] = line ? 172 : 247
          buffer[offset + 1] = line ? 97 : 199
          buffer[offset + 2] = line ? 31 : 133
          continue
        }
        const light = first.light * head + second.light * middle + third.light * last
        if (texture) {
          const horizontal = first.u * head + second.u * middle + third.u * last
          const vertical = first.v * head + second.v * middle + third.v * last
          const sample =
            4 *
            (Math.round(vertical * (texture.height - 1)) * texture.width +
              Math.round(horizontal * (texture.width - 1)))
          buffer[offset] = texture.data[sample] * light
          buffer[offset + 1] = texture.data[sample + 1] * light
          buffer[offset + 2] = texture.data[sample + 2] * light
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
    const { position: points, normal: normals, uv, visibility } = geometry.attributes
    normalMatrix.getNormalMatrix(matrix)
    for (let index = 0; index < points.count; index++) {
      const vertex = (vertices[index] ??= {})
      position.fromBufferAttribute(points, index).applyMatrix4(matrix)
      normal.fromBufferAttribute(normals, index).applyNormalMatrix(normalMatrix)
      vertex.x = width / 2 + scale * position.x
      vertex.y = height / 2 - scale * position.y
      vertex.z = position.z
      vertex.cut = plane ? plane.distanceToPoint(position) : 0
      vertex.u = uv ? uv.getX(index) : 0
      vertex.v = uv ? 1 - uv.getY(index) : 0
      const key = -0.52 * normal.x + 0.75 * normal.y + 0.4 * normal.z
      vertex.light = (0.69 + key * 0.34 + 0.18 * normal.z) * (visibility ? visibility.getX(index) : 1)
    }
    const indices = geometry.index?.array
    function faces(material, start, count) {
      if (!material.visible) return
      tint.copy(material.color).convertLinearToSRGB().multiplyScalar(255)
      const texture = material.map && pixels(material.map)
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
