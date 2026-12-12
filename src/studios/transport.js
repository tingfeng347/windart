import { voice, accent, audible, stepDuration, beatsPerCycle, tracks } from './beats.js'

// Schedule against audio time. The visual sweep is a readout of the
// clock, so slow animation frames cannot change the rhythm.
export function transport(read, frame, onError) {
  let ctx, master, analyser, levels
  let queue = [],
    next = 0,
    when = 0,
    loopId,
    drawId,
    running = false
  const cache = new WeakMap()
  const voices = new Set()
  function startContext() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) {
      onError()
      return false
    }
    if (!ctx) {
      try {
        ctx = new Audio()
        master = ctx.createGain()
        master.gain.value = 0.76
        analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        analyser.smoothingTimeConstant = 0.72
        levels = new Uint8Array(analyser.frequencyBinCount)
        master.connect(analyser)
        analyser.connect(ctx.destination)
      } catch {
        ctx = null
        onError()
        return false
      }
    }
    if (ctx.state !== 'running')
      ctx.resume().catch(() => {
        stop()
        onError()
      })
    return true
  }
  function note(beat, track, step, start) {
    const pcm = voice(beat, track, step, ctx.sampleRate)
    if (!cache.has(pcm)) {
      const buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
      buffer.getChannelData(0).set(pcm)
      cache.set(pcm, buffer)
    }
    const src = ctx.createBufferSource(),
      gain = ctx.createGain()
    gain.gain.value = accent(track, step)
    src.buffer = cache.get(pcm)
    src.connect(gain)
    gain.connect(master)
    voices.add(src)
    src.onended = () => {
      voices.delete(src)
      gain.disconnect()
      src.disconnect()
    }
    src.start(start)
  }
  function schedule() {
    const beat = read(),
      now = ctx.currentTime
    if (when < now - 0.12) when = now + 0.01
    while (when < now + 0.065) {
      for (let i = 0; i < tracks.length; i++) if (audible(beat, i, next)) note(beat, i, next, when)
      const duration = stepDuration(beat, next)
      queue.push({ step: next, when, duration })
      when += duration
      next = (next + 1) % beatsPerCycle
    }
  }
  function tick() {
    if (!running) return
    const now = ctx.currentTime
    while (queue.length > 1 && queue[1].when <= now) queue.shift()
    const q = queue[0]
    if (q) {
      analyser.getByteFrequencyData(levels)
      frame(q.step, Math.max(0, Math.min(1, (now - q.when) / q.duration)), levels)
    }
    drawId = requestAnimationFrame(tick)
  }
  function play() {
    if (running || !startContext()) return
    running = true
    when = ctx.currentTime + 0.022
    schedule()
    loopId = setInterval(schedule, 22)
    tick()
  }
  function stop(rewind = false) {
    if (running) next = queue[0]?.step || 0
    if (rewind) next = 0
    clearInterval(loopId)
    cancelAnimationFrame(drawId)
    running = false
    queue = []
    if (ctx) {
      for (const src of voices) src.stop()
      voices.clear()
    }
    frame(next, 0, null)
  }
  return {
    get playing() {
      return running
    },
    play,
    stop,
    preview(i, step) {
      if (!running && startContext()) note(read(), i, step, ctx.currentTime + 0.008)
    },
  }
}
