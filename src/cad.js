// PAE2 engineering files are gzip-wrapped, with each byte plane stored
// separately. Decode directly into the GPU's 16-byte vertex and line records.
const zigZag = (value) => (value >>> 1) ^ -(value & 1)

export async function loadCad(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Model unavailable (HTTP ${response.status})`)
  let bytes = await response.arrayBuffer()
  // A server with Content-Encoding: gzip may already have decoded it.
  if (new Uint8Array(bytes)[0] === 0x1f) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    bytes = await new Response(stream).arrayBuffer()
  }
  return decodeCad(bytes)
}

export function decodeCad(bytes) {
  const [magic, expanded, headerLength, vertexCount, indexCount, lineCount, predictorCount, partCount] =
    new Uint32Array(bytes, 0, 8)
  const prefixLength = 32 + partCount * 4 + predictorCount * 24
  if (
    magic !== 0x32454150 ||
    expanded !== headerLength + vertexCount * 16 + indexCount * 4 + lineCount * 16 ||
    bytes.byteLength !== prefixLength + expanded + vertexCount - indexCount ||
    !partCount ||
    !predictorCount ||
    predictorCount > 256
  ) {
    throw new Error('Invalid PAE2 model header')
  }
  const ends = new Uint32Array(bytes, 32, partCount)
  const predictors = new Int32Array(bytes, 32 + 4 * partCount, predictorCount * 6)
  const jsonLength = new DataView(bytes).getUint32(prefixLength, true)
  const metadata = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, prefixLength + 4, jsonLength)))
  if (
    metadata.version !== 1 ||
    metadata.vertices !== vertexCount ||
    metadata.ink !== lineCount ||
    metadata.indices !== indexCount ||
    ends.at(-1) !== indexCount
  ) {
    throw new Error('Inconsistent PAE2 metadata')
  }

  let cursor = prefixLength + headerLength
  function take(length) {
    const plane = new Uint8Array(bytes, cursor, length)
    cursor += length
    return plane
  }

  // Points have one XYZ triple; a stroke has two triples, delta encoded
  // start-to-end and then end-to-start along each axis.
  function points(count, isStroke) {
    const xyz = new Int16Array(count * 8)
    for (let axis = 0; axis < 3; axis++) {
      const lo = take(count),
        hi = take(count)
      const loEnd = isStroke && take(count),
        hiEnd = isStroke && take(count)
      let value = 0
      for (let i = 0; i < count; i++) {
        value += zigZag(lo[i] | (hi[i] << 8))
        xyz[i * 8 + axis] = value
        if (isStroke) {
          value += zigZag(loEnd[i] | (hiEnd[i] << 8))
          xyz[i * 8 + axis + 3] = value
        }
      }
    }
    return xyz
  }

  const coordinates = points(vertexCount, false)
  const selection = take(vertexCount)
  // Each atlas axis is predicted from one model axis with a 14-bit
  // fixed-point multiplier and offset. The residual is signed.
  for (let uv = 0; uv < 2; uv++) {
    const lo = take(vertexCount),
      hi = take(vertexCount)
    for (let i = 0; i < vertexCount; i++) {
      const rule = selection[i] * 6 + uv * 3
      const position = coordinates[i * 8 + predictors[rule]]
      const estimate = Math.round((position * predictors[rule + 1] + predictors[rule + 2]) / 16384)
      coordinates[i * 8 + uv + 3] = estimate + zigZag(lo[i] | (hi[i] << 8))
    }
  }

  const vertices = new Uint8Array(coordinates.buffer)
  for (let channel = 10; channel < 16; channel++) {
    const plane = take(vertexCount)
    let value = 0
    for (let i = 0; i < vertexCount; i++) {
      value = channel < 12 ? value + plane[i] : plane[i]
      vertices[i * 16 + channel] = value
    }
  }

  // 24-bit codes below eight are short deltas. Larger codes choose a
  // predictor: the preceding vertex or the next unused vertex in this part.
  const low = take(indexCount),
    middle = take(indexCount),
    high = take(indexCount)
  const indices = new Uint32Array(indexCount)
  let offset = 0,
    previous = 0
  for (const end of ends) {
    if (end < offset || end > indexCount) throw new Error('Invalid model part range')
    let next = 0
    while (offset < end) {
      const code = low[offset] | (middle[offset] << 8) | (high[offset] << 16)
      if (code < 8) previous += zigZag(code)
      else if (code & 1) previous = next + zigZag((code - 9) / 2)
      else previous += zigZag(code / 2 + 4)
      if (previous >= vertexCount || previous < 0) throw new Error('Invalid triangle index')
      indices[offset++] = previous
      next = Math.max(previous + 1, next)
    }
  }

  const lines = new Uint8Array(points(lineCount, true).buffer)
  const labels = take(lineCount * 4)
  for (let i = 0; i < lineCount; i++) {
    const label = i * 4
    const dest = i * 16 + 12
    for (let j = 0; j < 4; j++) lines[dest + j] = labels[label + j]
  }
  return { metadata, vertices, indices, lines }
}
