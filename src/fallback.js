import snapshot from './fallback.json' with { type: 'json' }

// Each WebP is a transparent render of one CAD subassembly, cropped to
// its projected bounds. Undo the saved projection before applying the
// current pose so that physical keys and the LCD retain their hit areas.
export function createFallback(element) {
  const { nodes, models } = snapshot
  const inverse = new Map(
    Object.entries(models).map(([key, matrix]) => [key, new DOMMatrix(matrix).inverse()]),
  )
  element.hidden = false
  element.setAttribute('aria-hidden', 'true')
  element.style.pointerEvents = 'none'
  const pieces = [0, 5, 6, 7, 8, 9, 14, 1, 2, 3].map((id) => {
    const image = new Image()
    image.alt = ''
    image.draggable = false
    image.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;max-width:none'
    element.append(image)
    return { id, image, view: null }
  })

  function draw({ matrices, opacity, highlight, scan }) {
    element.style.clipPath = scan < 1 ? `inset(0 0 ${100 * (1 - scan)}% 0)` : 'none'
    for (const piece of pieces) {
      const { id, image } = piece
      const layer = nodes[id].layer
      image.hidden = opacity[layer] < 0.001
      if (image.hidden) continue
      const { a, b, c, d, e, f, m33 } = matrices[id]
      const front = m33 / Math.hypot(matrices[id].m31, matrices[id].m32, m33)
      const rear = layer === 0 ? front > 0 : front < 0
      // The three batteries share a texture. A face-on view of the
      // assembled console avoids shearing the D-pad during play.
      let view = id === 8 || id === 9 ? '7' : String(id)
      if (id === 3 && front > 0.966) view = '3-flat'
      else if (id < 4 && rear) view += '-back'
      if (piece.view !== view) {
        image.src = `./hardware/fallback/${view}.webp`
        piece.view = view
      }
      const matrix = new DOMMatrix([a, b, c, d, e, f]).multiplySelf(inverse.get(view))
      image.style.transform = matrix.toString()
      image.style.opacity = opacity[layer]
      image.style.filter = highlight === id ? 'brightness(1.35)' : 'none'
    }
  }

  return {
    nodes,
    draw,
    kind: 'fallback',
    dispose() {
      element.replaceChildren()
    },
  }
}
