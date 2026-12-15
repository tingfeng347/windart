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
