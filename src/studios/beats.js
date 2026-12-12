import { clamp, random, TAU } from './math.js'
export const tracks = [
  { zh: '底鼓', en: 'Kick', ink: '#ff6443' },
  { zh: '军鼓', en: 'Snare', ink: '#ffc342' },
  { zh: '踩镲', en: 'Hi-hat', ink: '#e3e8dd' },
  { zh: '贝斯', en: 'Bass', ink: '#41dfbd' },
  { zh: '电琴', en: 'Keys', ink: '#a298ff' },
]
export const grooves = [
  {
    zh: '日落快线',
    en: 'Sunset Express',
    bpm: 108,
    swing: 16,
    notes: [0, -5, -2, -3],
    base: 43,
    lanes: [
      '1000100010101000',
      '0000100000001000',
      '0010001010100010',
      '1001001000100100',
      '1000000101000010',
    ],
  },
  {
    zh: '午夜渡轮',
    en: 'Night Ferry',
    bpm: 84,
    swing: 31,
    notes: [0, 3, -4, -2],
    base: 41,
    lanes: [
      '1000001001000001',
      '0000100000001000',
      '0010101000101011',
      '1000001000010100',
      '1001010010010001',
    ],
  },
  {
    zh: '青柠汽水',
    en: 'Lime Soda',
    bpm: 124,
    swing: 5,
    notes: [0, 5, 3, -2],
    base: 45,
    lanes: [
      '1000100010001000',
      '0000100000001001',
      '0110011001100111',
      '0010001000100010',
      '1001000100100100',
    ],
  },
  {
    zh: '雾中来信',
    en: 'In the Mist',
    bpm: 72,
    swing: 24,
    notes: [0, -5, 2, -2],
    base: 38,
    lanes: [
      '1000000000100000',
      '0000000010000000',
      '0010001000100010',
      '1000000110000100',
      '1010001010010010',
    ],
  },
]
export const beatsPerCycle = 64
export function preset(kit = 0) {
  const p = grooves[kit]
  return {
    kit,
    bpm: p.bpm,
    swing: p.swing,
    muted: 0,
    lanes: p.lanes.map((pattern) => [...pattern].reduce((n, v, i) => n | (+v << i), 0)),
  }
}
const integer = (v, low, high) => Number.isInteger(v) && v >= low && v <= high
export function validBeat(p) {
  return (
    !!p &&
    integer(p.kit, 0, grooves.length - 1) &&
    integer(p.bpm, 60, 160) &&
    integer(p.swing, 0, 48) &&
    integer(p.muted, 0, 31) &&
    Array.isArray(p.lanes) &&
    p.lanes.length === tracks.length &&
    p.lanes.every((v) => integer(v, 0, 65535))
  )
}
export const isOn = (beat, track, step) => Boolean(beat.lanes[track] & (1 << (step % 16)))
export const audible = (beat, track, step) => isOn(beat, track, step) && !(beat.muted & (1 << track))
export function shuffle(beat, seed) {
  const rng = random(seed)
  const chance = [
    [0.99, 0.08, 0.22, 0.12, 0.64, 0.08, 0.46, 0.1],
    [0.02, 0.07, 0.04, 0.08, 1, 0.04, 0.04, 0.18],
    [0.34, 0.25, 0.95, 0.19, 0.24, 0.22, 0.94, 0.19],
    [0.86, 0.08, 0.23, 0.47, 0.04, 0.07, 0.44, 0.16],
    [0.74, 0.08, 0.21, 0.21, 0.14, 0.19, 0.28, 0.51],
  ]
  return {
    ...beat,
    muted: 0,
    lanes: chance.map((arr) => {
      let lane = 0
      for (let i = 0; i < 16; i++) if (rng() < arr[i % 8]) lane |= 1 << i
      return lane || 1
    }),
  }
}
export const stepDuration = (beat, step) => (15 / beat.bpm) * (1 + ((step % 2 ? -1 : 1) * beat.swing) / 100)
export const canHear = (beat) => beat.lanes.some((mask, i) => mask && !(beat.muted & (1 << i)))
const hz = (note) => 440 * 2 ** ((note - 69) / 12)
const sin = Math.sin
function pitch(beat, track, step) {
  const kit = grooves[beat.kit]
  const root = kit.base + kit.notes[Math.floor(step / 16) % 4]
  if (track === 3) return root + [0, 0, 7, 12, 0, 3, 7, 0, 0, 12, 3, 7, 0, 0, 7, 10][step % 16]
  if (track === 4) return root + 24 + [7, 10, 12, 15, 12, 10, 7, 3, 0, 3, 7, 10, 12, 7, 3, 0][step % 16]
  return track === 0 ? kit.base - 1 : kit.base
}
const buffers = new Map()
export function voice(beat, track, step, rate) {
  const note = pitch(beat, track, step)
  const key = [beat.kit, track, note, rate].join('.')
  if (buffers.has(key)) return buffers.get(key)
  const samples = new Float32Array(Math.ceil([0.42, 0.23, 0.115, 0.39, 1.2][track] * rate))
  const rng = random(note * 19 + track * 11)
  const f = hz(note) * TAU
  let previous = 0,
    low = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate,
      a = f * t
    const noise = rng() * 2 - 1
    low += 0.32 * (noise - low)
    let v
    if (track === 0) {
      const head = 120 * TAU * 0.024 * (1 - Math.exp(-t / 0.024))
      v = 0.52 * (sin(a * 0.69 + head) * Math.exp(-t * 12.3) + 0.3 * noise * Math.exp(-t * 248))
    } else if (track === 1) {
      v =
        0.188 * (noise - low) * Math.exp(-t * 19) +
        0.16 * sin(185 * t * TAU + 1.7 * (1 - Math.exp(-t * 42))) * Math.exp(-t * 26)
      v += 0.037 * noise * Math.exp(-Math.abs(t - 0.026) * 100)
    } else if (track === 2) {
      v = (noise - previous) * 0.057 * Math.exp(-t * 42) + 0.016 * sin(TAU * 7230 * t) * Math.exp(-t * 53)
    } else if (track === 3) {
      v = 0.25 * (sin(a) + 0.26 * sin(a * 2 + 0.6) + 0.12 * sin(3 * a + 0.3)) * Math.exp(-t * 9)
    } else {
      const bell = sin(a + 0.83 * Math.exp(-t * 10) * sin(2.005 * a))
      const chime = sin(1.004 * a) + 0.3 * sin(2.999 * a)
      v = 0.063 * (bell + chime * 0.73) * Math.exp(-t * 4.7) + 0.022 * sin(a * 0.5) * Math.exp(-t * 5)
      if (t > 0.214) v += 0.018 * sin(a - 0.214 * f) * Math.exp(-(t - 0.214) * 7)
    }
    previous = noise
    const attack = Math.min(1, t * (track < 3 ? 1400 : 170))
    samples[i] = v * attack * Math.min(1, (samples.length - i) / 250)
  }
  // The same voice is reused by the live clock, the postcard and the WAV writer.
  if (buffers.size > 196) buffers.clear()
  buffers.set(key, samples)
  return samples
}
export const accent = (track, step) => (step % 4 === 0 ? 1 : track === 2 && step % 2 ? 0.48 : 0.84)
export function renderLoop(beat, rate = 44100) {
  const output = new Float32Array(Math.round((rate * beatsPerCycle * 15) / beat.bpm))
  let when = 0
  for (let step = 0; step < beatsPerCycle; step++) {
    const at = Math.round(when * rate)
    for (let i = 0; i < tracks.length; i++) {
      if (!audible(beat, i, step)) continue
      const signal = voice(beat, i, step, rate)
      const volume = accent(i, step)
      for (let n = 0; n < signal.length; n++) output[(at + n) % output.length] += signal[n] * volume
    }
    when += stepDuration(beat, step)
  }
  return output
}
export function waveFile(beat, rate = 44100) {
  const samples = renderLoop(beat, rate)
  const bytes = new ArrayBuffer(44 + samples.length * 2),
    data = new DataView(bytes)
  const put = (pos, text) => {
    for (let i = 0; i < text.length; i++) data.setUint8(pos + i, text.charCodeAt(i))
  }
  const word = (p, x) => data.setUint16(p, x, true)
  const long = (p, x) => data.setUint32(p, x, true)
  put(0, 'RIFF')
  long(4, data.byteLength - 8)
  put(8, 'WAVEfmt ')
  long(16, 16)
  word(20, 1)
  word(22, 1)
  long(24, rate)
  long(28, rate * 2)
  word(32, 2)
  word(34, 16)
  put(36, 'data')
  long(40, samples.length * 2)
  for (let i = 0; i < samples.length; i++)
    data.setInt16(44 + i * 2, Math.round(clamp(samples[i], -1, 1) * 32767), true)
  return bytes
}
