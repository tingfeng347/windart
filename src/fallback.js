import snapshot from './fallback.json' with { type: 'json' }
import { printProjection } from './print-fallback.js'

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
    const layer = document.createElement('div')
    const image = new Image()
    const canvas = document.createElement('canvas')
    image.hidden = canvas.hidden = true
    image.alt = ''
    image.draggable = false
    layer.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;line-height:0'
    layer.append(image, canvas)
    element.append(layer)
    const piece = { id, layer, image, canvas, view: null, print: null }
    image.onload = () => refresh(piece)
    return piece
  })

  function refresh({ image, canvas, view, print }) {
    if (!image.complete || !image.naturalWidth) return
    if (print) printProjection(canvas, image, view, inverse.get(view), print === 'light')
    image.hidden = print !== null
    canvas.hidden = !image.hidden
  }
  function draw({ matrices, opacity, highlight, scan, engraving, paper }) {
    element.style.clipPath = scan < 1 ? `inset(0 0 ${100 * (1 - scan)}% 0)` : 'none'
    const print = engraving ? (paper ? 'light' : 'dark') : null
    for (const piece of pieces) {
      const { id, image, layer } = piece
      const alpha = opacity[nodes[id].layer]
      layer.hidden = alpha < 0.001
      if (layer.hidden) continue
      const { a, b, c, d, e, f, m33 } = matrices[id]
      const front = m33 / Math.hypot(matrices[id].m31, matrices[id].m32, m33)
      const rear = nodes[id].layer === 0 ? front > 0 : front < 0
      // The three batteries share a texture. A face-on view of the
      // assembled console avoids shearing the D-pad during play.
      let view = id === 8 || id === 9 ? '7' : String(id)
      if (id === 3 && front > 0.966) view = '3-flat'
      else if (id < 4 && rear) view += '-back'
      if (piece.view !== view) {
        piece.view = view
        piece.print = print
        image.src = `./hardware/fallback/${view}.webp`
      } else if (piece.print !== print) {
        piece.print = print
        refresh(piece)
      }
      const matrix = new DOMMatrix([a, b, c, d, e, f]).multiplySelf(inverse.get(view))
      layer.style.transform = matrix.toString()
      layer.style.opacity = alpha
      layer.style.filter = highlight === id ? 'brightness(1.35)' : 'none'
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
