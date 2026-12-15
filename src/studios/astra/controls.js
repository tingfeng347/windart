const icons = {
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zm0 20V12l9-5M3 7l9 5"/>',
  cut: '<path d="m3 7 9-5 9 5-9 5-9-5ZM3 7v10l9 5 9-5V7m-9 5v10M7.5 4.5l9 5v10"/>',
  sheet:
    '<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8.5" cy="12" r="3.2"/><path d="M15 9h4m-4 3h4m-4 3h2"/>',
  stack: '<path d="m12 3 10 5-10 5L2 8l10-5Zm-10 9.5 10 5 10-5m-20 4.4 10 5 10-5"/>',
  trace:
    '<circle cx="6" cy="5.5" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M6 8.2v6l5.5 5.5h2m4.5-3.9v-6l-5.5-5.5h-2"/>',
  bend: '<path d="M3 18h11a6 6 0 1 0 0-12H9M12 2.5 8 6l4 3.5"/>',
  flat: '<path d="M3 6h18v12H3zM8 6v2m0 3v2m0 3v2m8-12v2m0 3v2m0 3v2"/>',
  play: '<path d="M7 4.8a1 1 0 0 1 1.53-.85l10.4 7.2a1 1 0 0 1 0 1.7l-10.4 7.2A1 1 0 0 1 7 19.2Z" fill="currentColor"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3.6"/>',
  annotate: '<circle cx="5.5" cy="17.5" r="2.5"/><path d="m7.4 15.6 9-9H22M3 6h7M6.5 3v6m6 9h9"/>',
  reset: '<path d="M3 10a9 9 0 1 1 2.3 8.6M3 4.7v5.6h5.6"/>',
  zoomIn: '<path d="M5 12h14M12 5v14"/>',
  zoomOut: '<path d="M5 12h14"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
}
export function icon(name) {
  return `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
}

function control(id, glyph) {
  return `<button data-tool="${id}">${icon(glyph)}</button>`
}

export function makeControls(root) {
  root.innerHTML = `
    <div class="as-frame" aria-hidden="true"></div>
    <section class="as-stage">
      <div class="workbench">
        <div class="floor"></div>
        <canvas tabindex="0"></canvas>
        <div class="sheet" hidden></div>
        <svg class="pulses" aria-hidden="true" hidden></svg>
        <svg class="annotations" aria-hidden="true"></svg>
      </div>
      <div class="spots"></div>
    </section>
    <div class="title-block">
      <button class="back-to-model" data-tool="back" hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 4 12l7 7M4 12h16"/></svg>
        <span></span>
      </button>
      <div class="model-name">
        <div class="kicker"></div>
        <h2></h2>
        <p></p>
      </div>
      <div class="views" role="group"></div>
      <div class="parameters" hidden>
        <label><span class="parameter-label"></span><output></output>
          <input class="parameter" type="range" min="0" max="1000" step="1">
        </label>
      </div>
      <div class="layer-list" role="group" hidden></div>
    </div>
    <footer class="scene-footer">
      <div class="scene-options">
        <button data-tool="spin" aria-pressed="true"></button>
        <button data-tool="notes" aria-pressed="false">${icon('annotate')}<span></span></button>
        <a class="save" hidden>${icon('download')}<span></span></a>
      </div>
      <p class="gesture-hint"></p>
      <div class="tools">
        ${control('out', 'zoomOut')}
        <button data-tool="zoomReset">100%</button>
        ${control('in', 'zoomIn')}
        <span></span>
        ${control('reset', 'reset')}
      </div>
    </footer>`
  const $ = (selector) => root.querySelector(selector)
  const canvas = $('canvas')
  const context = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    stencil: true,
    powerPreference: 'high-performance',
  })
  if (!context) throw new Error('WebGL 2 unavailable')
  const action = (name) => $(`[data-tool="${name}"]`)
  return {
    $,
    action,
    frame: $('.as-frame'),
    root,
    canvas,
    context,
    board: $('.workbench'),
    paper: $('.sheet'),
    label: $('.kicker'),
    title: $('h2'),
    caption: $('.model-name p'),
    modes: $('.views'),
    params: $('.parameters'),
    layers: $('.layer-list'),
    slider: $('.parameter'),
    readout: $('output'),
    back: $('.back-to-model'),
    spots: $('.spots'),
    pulses: $('.pulses'),
    noteCanvas: $('.annotations'),
    floor: $('.floor'),
    download: $('.save'),
    hint: $('.gesture-hint'),
  }
}

// Pointer events cover a mouse, touch and pen. A pinch is anchored at its midpoint.
export function gestures(root, events) {
  const pointers = new Map()
  let gap = 0,
    pinchZoom = 1,
    previousTap
  const distance = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  root.addEventListener('pointerdown', (e) => {
    if (e.button > 2) return
    root.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, start: performance.now(), travel: 0 })
    if (pointers.size === 2) {
      gap = Math.max(1, distance())
      pinchZoom = events.getZoom()
      pointers.forEach((p) => {
        p.travel = 20
      })
    }
    events.start()
  })
  root.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    p.travel += Math.abs(dx) + Math.abs(dy)
    if (pointers.size === 2) {
      events.zoom((pinchZoom * distance()) / gap)
      events.pan(dx * 0.5, dy * 0.5)
    } else if (e.shiftKey || e.buttons === 2 || e.buttons === 4 || events.flat()) {
      events.pan(dx, dy)
    } else {
      events.orbit(dx, dy)
    }
  })
  const end = (e) => {
    const p = pointers.get(e.pointerId)
    const now = performance.now()
    if (p && p.travel < 6 && now - p.start < 350 && e.type === 'pointerup') {
      if (
        previousTap &&
        now - previousTap.at < 370 &&
        Math.hypot(previousTap.x - p.x, previousTap.y - p.y) < 30
      ) {
        events.reset()
        previousTap = null
      } else previousTap = { ...p, at: now }
    }
    pointers.delete(e.pointerId)
    if (!pointers.size) events.end()
  }
  root.addEventListener('pointerup', end)
  root.addEventListener('pointercancel', end)
  root.addEventListener('lostpointercapture', end)
  root.addEventListener('contextmenu', (e) => e.preventDefault())
  root.addEventListener(
    'wheel',
    (e) => {
      if (e.metaKey) return
      const change = (e.deltaMode === 1 ? 18 : 1) * e.deltaY
      e.preventDefault()
      events.zoom(events.getZoom() * Math.exp(-change * 0.0015))
    },
    { passive: false },
  )
}
