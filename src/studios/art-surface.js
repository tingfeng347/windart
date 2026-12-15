import { WebGLRenderer } from 'three'
import { makeCanvas } from './common.js'

// Keep the CSS size independent of the drawing buffer. Prints can use a larger
// buffer for one frame without moving the controls or retaining the framebuffer.
export function graphics(canvas, antialias = true) {
  const gl = canvas.getContext('webgl2', { antialias, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null
  return new WebGLRenderer({ canvas, context: gl, antialias, alpha: false })
}

export function surface(canvas, renderer, draw, { pixels = 3200000, fps = 30 } = {}) {
  let active = false,
    frame = 0,
    last = 0,
    dirty = true,
    lost = false,
    clock = 0,
    cssWidth = 0,
    cssHeight = 0
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  function paint(width, height, dt = 0, print = false) {
    if (canvas.width !== width || canvas.height !== height) {
      if (renderer) renderer.setSize(width, height, false)
      else {
        canvas.width = width
        canvas.height = height
      }
    }
    return draw(width, height, clock, dt, print, motion.matches)
  }
  function tick(now) {
    frame = 0
    if (!active || lost || !canvas.clientWidth || !canvas.clientHeight) return
    if (!dirty && now - last < 1000 / fps - 1) return schedule()
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    cssWidth = w
    cssHeight = h
    const ratio = Math.min(2, Math.max(devicePixelRatio, 1.2), Math.sqrt(pixels / (w * h)))
    const dt = last ? Math.min((now - last) / 1000, 0.08) : 0
    last = now
    dirty = false
    if (!motion.matches) clock += dt
    if (paint(Math.round(w * ratio), Math.round(h * ratio), dt)) schedule()
  }
  function schedule() {
    if (!frame && active && !lost) frame = requestAnimationFrame(tick)
  }
  function redraw() {
    dirty = true
    schedule()
  }
  function setActive(value) {
    active = value
    last = 0
    if (active) redraw()
    else {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }
  function capture(width, height) {
    if (lost) throw new Error('Graphics context unavailable')
    const w = canvas.width,
      h = canvas.height
    try {
      paint(width, height, 0, true)
      const output = makeCanvas(width, height)
      output.getContext('2d').drawImage(canvas, 0, 0)
      return output
    } finally {
      paint(w, h)
      redraw()
    }
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    redraw()
  })
  // The observer can deliver its initial size just after the first paint.
  new ResizeObserver(() => {
    if (canvas.clientWidth !== cssWidth || canvas.clientHeight !== cssHeight) redraw()
  }).observe(canvas)
  motion.addEventListener('change', redraw)
  return { setActive, redraw, capture }
}

export function printSize(aspect, longSide = 3000) {
  return aspect > 1
    ? [longSide, Math.max(1, Math.round(longSide / aspect))]
    : [Math.max(1, Math.round(longSide * aspect)), longSide]
}

export function disposeShapes(group) {
  const resources = new Set()
  group.traverse((child) => {
    if (child.geometry) resources.add(child.geometry)
    if (child.material) resources.add(child.material)
    if (child.isInstancedMesh) resources.add(child)
  })
  for (const item of resources) item.dispose()
  group.clear()
}
