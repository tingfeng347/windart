const codes = {
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyZ: 'a',
  Space: 'a',
  KeyX: 'b',
  Enter: 'start',
  ShiftLeft: 'select',
  ShiftRight: 'select',
  BracketLeft: 'prev',
  BracketRight: 'next',
  KeyP: 'pause',
  KeyV: 'screen',
  KeyM: 'sound',
  KeyF: 'full',
  KeyR: 'restart',
  PageUp: 'unpack',
  PageDown: 'assemble',
  Escape: 'escape',
}
const padKeys = {
  0: 'a',
  1: 'b',
  4: 'prev',
  5: 'next',
  8: 'select',
  9: 'start',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
}
export function inputs(root, enabled, onDown, onChange, connected) {
  const sources = new Map(),
    held = new Set(),
    taps = new Set()
  function change(id, key) {
    const old = sources.get(id)
    if (old === key) return
    sources.delete(id)
    if (old && ![...sources.values()].includes(old)) {
      held.delete(old)
      onChange(old, false)
    }
    if (!key) return
    sources.set(id, key)
    if (!held.has(key)) {
      held.add(key)
      if (onDown(key)) taps.add(key)
      onChange(key, true)
    }
  }
  function clear() {
    for (const id of sources.keys()) change(id, null)
    taps.clear()
  }
  window.addEventListener('keydown', (e) => {
    if (!enabled() || e.altKey || e.ctrlKey || e.metaKey) return
    const name = codes[e.code]
    if (!name) return
    if (e.target.matches('a, button:focus-visible') && ['Enter', 'Space'].includes(e.code)) return
    e.preventDefault()
    if (!e.repeat) change(e.code, name)
  })
  window.addEventListener('keyup', (e) => change(e.code, null))
  window.addEventListener('blur', clear)
  root.addEventListener('pointerdown', (e) => {
    const button = e.target.closest('[data-key]')
    if (!button || !enabled() || e.button !== 0) return
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    change(e.pointerId, button.dataset.key)
  })
  root.addEventListener('pointermove', (e) => {
    if (!sources.has(e.pointerId) || e.pointerType !== 'touch') return
    const next = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-key]')
    if (next) change(e.pointerId, next.dataset.key)
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    root.addEventListener(event, (e) => change(e.pointerId, null))
  }
  root.addEventListener('click', (e) => {
    const key = e.target.closest('[data-key]')?.dataset.key
    if (e.detail === 0 && key && enabled()) {
      change('accessible', key)
      change('accessible', null)
    }
  })
  window.addEventListener('gamepadconnected', () => {
    if (enabled()) connected()
  })
  window.addEventListener('gamepaddisconnected', clear)
  function poll() {
    if (!enabled() || !navigator.getGamepads) return
    let pad
    try {
      pad = Array.from(navigator.getGamepads()).find(Boolean)
    } catch {
      return
    } // An embedding page can disable controller access.
    if (!pad) return
    const [x, y] = pad.axes
    for (const [i, key] of Object.entries(padKeys)) {
      const stick =
        (key === 'left' && x < -0.5) ||
        (key === 'right' && x > 0.5) ||
        (key === 'up' && y < -0.5) ||
        (key === 'down' && y > 0.5)
      change('pad' + i, stick || pad.buttons[i]?.pressed ? key : null)
    }
  }
  return {
    poll,
    clear,
    sample() {
      const pressed = taps.size ? new Set([...held, ...taps]) : held
      taps.clear()
      return pressed
    },
  }
}
