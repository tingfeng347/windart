// Log changes in input at a fixed time step. A save never contains executable
// code or renderer state, and can be played back on a different refresh rate.
const keys = ['left', 'right', 'up', 'down', 'a', 'b']
const masks = Array.from({ length: 64 }, (_, i) => new Set(keys.filter((_, n) => i & (1 << n))))
const encode = (buttons) => keys.reduce((v, key, n) => v | (buttons.has(key) ? 1 << n : 0), 0)
export const step = 1 / 60
const limit = 60 * 60 * 30
const maxChanges = 12500
export function validSave(data, count) {
  if (
    !data ||
    data.v !== 1 ||
    !Number.isInteger(data.index) ||
    data.index < 0 ||
    data.index >= count ||
    !Number.isInteger(data.frames) ||
    data.frames < 0 ||
    data.frames > limit ||
    !Array.isArray(data.changes) ||
    data.changes.length > maxChanges
  )
    return false
  let previous = -1
  for (const value of data.changes) {
    if (
      !Number.isInteger(value) ||
      value < 0 ||
      value >= data.frames * 64 ||
      Math.floor(value / 64) <= previous
    )
      return false
    previous = Math.floor(value / 64)
  }
  return true
}
export function recorder(game, index) {
  let frames = 0,
    changes = [],
    last = 0
  function clear() {
    frames = 0
    changes = []
    last = 0
  }
  return {
    advance(input, skip = false) {
      if (game.over) {
        if (!input.has('a') || last & 16) {
          if (!input.has('a')) last = 0
          return
        }
        clear()
        game.reset()
      }
      const bits = encode(input)
      if (bits !== last) {
        if (changes.length <= maxChanges) changes.push(frames * 64 + bits)
        last = bits
      }
      game.tick(step, masks[bits], false, skip)
      frames++
    },
    snapshot() {
      if (frames > limit || changes.length > maxChanges) return null
      return { v: 1, index, frames, changes: changes.slice() }
    },
    restore(data) {
      if (!validSave(data, index + 1) || data.index !== index) throw Error('Invalid save')
      clear()
      changes = data.changes.slice()
      let cursor = 0
      for (; frames < data.frames; frames++) {
        if (cursor < changes.length && Math.floor(changes[cursor] / 64) === frames)
          last = changes[cursor++] % 64
        game.tick(step, masks[last], false, frames < data.frames - 1)
      }
    },
  }
}
