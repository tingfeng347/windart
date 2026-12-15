// Keep the encoded source for context recovery, and close each decoded
// bitmap after upload. A 4096² RGBA bitmap alone occupies 64 MiB.
export async function textureSource(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Texture unavailable: ${url} (HTTP ${response.status})`)
  return response.blob()
}

async function decodeBitmap(blob, premultiply) {
  // WebGL ignores UNPACK_PREMULTIPLY_ALPHA_WEBGL for ImageBitmap. Decode
  // straight RGBA first: premultiplying during WebP decode can truncate
  // instead of rounding, changing translucent ink by one channel level.
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none' })
  if (!premultiply) return bitmap
  try {
    return await createImageBitmap(bitmap, { premultiplyAlpha: 'premultiply' })
  } finally {
    bitmap.close()
  }
}

export async function decodeTexture(blob, premultiply = false) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await decodeBitmap(blob, premultiply)
    } catch {
      // Some implementations support ImageBitmap but reject decode options
      // or a second conversion from another bitmap. Reuse the fetched bytes.
    }
  }
  const image = new Image()
  image.src = URL.createObjectURL(blob)
  try {
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(image.src)
  }
}
