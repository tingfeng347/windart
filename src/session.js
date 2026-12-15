import { games, createGame } from './games.js'
import { recorder, step, validSave } from './replay.js'

export const storage = {
  get(key, fallback = null) {
    try {
      return JSON.parse(localStorage.getItem('pocket.' + key)) ?? fallback
    } catch {
      return fallback
    }
  },
  set(key, value) {
    try {
      if (value === null) localStorage.removeItem('pocket.' + key)
      else localStorage.setItem('pocket.' + key, JSON.stringify(value))
    } catch {
      /* Private windows can disable persistent storage. */
    }
  },
}

export function createSound() {
  let ctx,
    gain,
    muted = Boolean(storage.get('muted', false))
  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio || muted) return
    if (!ctx) {
      ctx = new Audio()
      gain = ctx.createGain()
      gain.gain.value = 0.08
      gain.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  }
  function beep(freq = 530, duration = 0.045, type = 'square') {
    if (!ctx || muted || ctx.state !== 'running') return
    const wave = ctx.createOscillator(),
      volume = ctx.createGain()
    const now = ctx.currentTime
    wave.type = type
    wave.frequency.value = freq
    volume.gain.setValueAtTime(0.001, now)
    volume.gain.exponentialRampToValueAtTime(0.7, now + 0.004)
    volume.gain.exponentialRampToValueAtTime(0.001, now + duration)
    wave.connect(volume)
    volume.connect(gain)
    wave.start()
    wave.stop(now + duration + 0.005)
  }
  return {
    unlock,
    beep,
    get muted() {
      return muted
    },
    toggle() {
      muted = !muted
      if (gain) gain.gain.value = muted ? 0 : 0.08
      storage.set('muted', muted)
      unlock()
      beep()
    },
  }
}

// Game progress is independent of the CSS device and the hardware projection.
// The play and preview clocks are separate, even for the same cartridge.
export function createSession(canvas, language, beep, updateScore) {
  let lang = language,
    current = 0,
    running = false,
    best = 0,
    time = 0
  let game = createGame(canvas, 0, beep, lang),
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
