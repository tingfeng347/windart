import { games, createGame } from './games.js'
import { recorder, step, validSave } from './replay.js'
import { storage } from './session.js'
import { createLibrary } from './library.js'
import { inputs } from './input.js'
export { createScene } from './scene.js'

// Game progress is independent of the CSS device and the hardware projection.
// The play and preview clocks are separate, even for the same cartridge.
function createSession(canvas, language, beep, updateScore) {
  let lang = language,
    current = 0,
    running = false,
    best = 0,
    time = 0
  let game,
    recording = null,
    quiet = false
  const saves = new Map()
  const silent = new Set()
  const output = (...args) => {
    if (!quiet) beep(...args)
  }
  function savedGame(index) {
    if (!saves.has(index)) saves.set(index, storage.get('save.' + index))
    const data = saves.get(index)
    return validSave(data, games.length) && data.index === index && data.frames > 0 ? data : null
  }
  function save() {
    if (!running) return
    const data = game.over ? null : recording.snapshot()
    saves.set(current, data)
    storage.set('save.' + current, data)
    storage.set('best.' + current, best)
  }
  function set(index, play = false, { restart = false, transfer = null } = {}) {
    save()
    current = index
    running = play
    best = Number(storage.get('best.' + current)) || 0
    time = 0
    game = createGame(canvas, index, output, lang)
    recording = null
    if (!play) {
      game.tick(0, silent, true)
      return false
    }
    storage.set('lastGame', index)
    const saved = transfer ?? savedGame(index)
    const restore = !restart && validSave(saved, games.length) && saved.index === index && saved.frames > 0
    recording = recorder(game, index)
    quiet = true
    try {
      if (restore) recording.restore(saved)
      else recording.advance(silent)
    } finally {
      quiet = false
    }
    best = Math.max(best, game.score)
    updateScore(best)
    save()
    return restore
  }
  function advance(dt, readInput) {
    time += Math.min(dt, 0.1)
    if (!running) {
      // Previews are small on the blueprint. Cap their frame rate on battery.
      if (time < 1 / 30) return false
      game.tick(time, silent, true)
      time = 0
      return true
    }
    while (time >= step) {
      time -= step
      const over = game.over
      recording.advance(readInput())
      if (game.score > best) {
        best = game.score
        updateScore(best)
      }
      if (!over && game.over) save()
    }
    return true
  }
  return {
    set,
    advance,
    save,
    canResume: (index) => Boolean(savedGame(index)),
    get best() {
      return best
    },
    get score() {
      return game.score
    },
    get over() {
      return game.over
    },
    get index() {
      return current
    },
    snapshot() {
      if (running) return recording.snapshot()
      return savedGame(current) ?? { v: 1, index: current, frames: 0, changes: [] }
    },
    setLanguage(value) {
      lang = value
      game.setLanguage(value)
    },
  }
}

// Load all cartridges together so switching or resuming a game stays synchronous.
export function createPlayer(root, lang, beep, { act, select, onKey, onPress, enabled, connected, updateScore }) {
  const canvas = root.querySelector('#game')
  const session = createSession(canvas, lang, beep, updateScore)
  const remembered = storage.get('lastGame', 0)
  const game = new URLSearchParams(location.search).get('game')
  const requested = games.findIndex(({ title }) => title.toLowerCase().replaceAll(' ', '-') === game)
  const last = Number.isInteger(remembered) && remembered >= 0 && remembered < games.length ? remembered : 0
  session.set(requested >= 0 ? requested : last)
  const library = createLibrary(root.querySelector('#library'), {
    games,
    canResume: session.canResume,
    onSelect: select,
    onPlay: () => act('play'),
    onBack: () => act('back'),
    onSound: () => act('sound'),
  })
  root.querySelector('.lib-sound').before(root.querySelector('.plot-head .demo-toggle').cloneNode(true))
  const libraryDisplay = library.canvas.getContext('2d')
  const input = inputs(root, enabled, onKey, onPress, connected)
  return { session, games, library, libraryDisplay, input }
}
