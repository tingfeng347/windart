import assert from 'node:assert/strict'
import test from 'node:test'
import { facets, sculpture, silhouette, agreement, validInk } from '../src/studios/silhouette.js'
import { defaults, validExposure, gridSize, develop } from '../src/studios/emulsion.js'
import {
  gardenFrame,
  newGarden,
  packGarden,
  unpackGarden,
  sunAt,
  validGarden,
} from '../src/studios/garden-state.js'
import { landscape, sealLetter, unsealLetter, validLetter } from '../src/studios/letter.js'
import { origin, cross } from '../src/studios/flowers.js'
import { newVessel, reshape } from '../src/studios/pottery.js'
import { preset } from '../src/studios/beats.js'

test('Projected bevels and both faces stay in their assigned patch under either lamp orientation', () => {
  const side = 72,
    pixels = new Uint8Array(side * side)
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const radius = Math.hypot(x - 36, y - 36)
      if (radius > 10 && radius < 25) pixels[y * side + x] = 255
    }
  const parts = facets(pixels, side, 33)
  assert.deepEqual(parts, facets(pixels, side, 33))
  assert(parts.length > 42)
  for (const ray of [
    [1.05, 0.22],
    [0.12, 1.035],
  ]) {
    const model = sculpture(parts, ray)
    const result = silhouette(model, ray, 0, 0)
    assert.equal(result.length, parts.length)
    for (const [i, face] of result.entries()) {
      assert(face.length >= 3)
      for (const [x, y] of face) {
        assert(Math.hypot(x, y) > 0.4, 'the hole at the heart of a ring must stay open')
        assert(parts[i].polygon.some(([a, b]) => Math.hypot(a - x, b - y) < 1e-6))
      }
    }
    const rotated = silhouette(model, ray, 0.47, -0.51)
    assert.notDeepEqual(result, rotated)
    assert(rotated.flat(2).every(Number.isFinite))
  }
  const mask = new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255])
  assert.equal(agreement(mask, mask), 1)
  assert.equal(agreement(mask, mask.slice().fill(0, 4)), 0.5)
  assert.equal(agreement(mask, new Uint8Array(8)), 0)
})

test('Ink accepts a single character or bounded strokes, never an empty or oversized sketch', () => {
  assert(validInk('风') && validInk('𓂃'))
  assert(
    validInk([
      [0, 256, 2, 10],
      [2, 2],
    ]),
  )
  for (const bad of [null, '', '风声', ' ', [], [[0]], [[1, 257]], [[NaN, 1]], [Array(1026).fill(2)]]) {
    assert(!validInk(bad))
  }
  assert.deepEqual(facets(new Uint8Array(16 * 16), 16, 0), [])
})

test('The darkroom respects aspect ratio, alpha, colour and the distinct material sampling budgets', () => {
  assert(validExposure(defaults))
  assert(!validExposure({ ...defaults, mode: 4 }))
  assert(!validExposure({ ...defaults, density: -1 }))
  for (const [mode, limit] of [640, 174, 246, 358].entries()) {
    assert.deepEqual(gridSize(2, { mode, density: 100 }), [limit, limit / 2])
    assert.deepEqual(gridSize(0.5, { mode, density: 100 }), [limit / 2, limit])
    assert.deepEqual(gridSize(0.00001, { mode, density: 100 }), [1, limit])
  }
  const photo = develop({
    width: 3,
    height: 1,
    data: Uint8Array.from([255, 0, 0, 255, 12, 43, 59, 0, 0, 0, 255, 128]),
  })
  assert.equal(photo.count, 2)
  assert.equal(photo.ink[0], 1)
  assert(Math.abs(photo.ink[6] - 128 / 255) < 0.0001)
  assert(photo.centers[0] < 0 && photo.centers[3] > 0)
  assert([...photo.centers, ...photo.ink].every(Number.isFinite))
})

test('Garden postcards carry the flower, kiln profile and framing into an independent session', () => {
  const garden = {
    ...newGarden(),
    season: 2,
    minute: 1085,
    weather: false,
    pan: -42,
    rise: 90,
    vessel: { ...reshape(newVessel(3), 0.65, -0.24), glaze: 3, fired: true },
    flower: cross(origin(1), origin(2), 87),
  }
  const envelope = {
    world: { ...landscape(2), garden },
    flower: origin(4),
    beat: preset(2),
    message: '借一窗秋色🍁',
    from: '听风',
  }
  assert(validLetter(envelope))
  const code = sealLetter(envelope)
  assert(code.length < 850)
  const copy = unsealLetter(code)
  const decoded = copy.world.garden
  for (const key of ['flower', 'minute', 'pan', 'rise', 'weather', 'season'])
    assert.deepEqual(decoded[key], garden[key])
  assert.deepEqual(copy.flower, origin(4), 'postage is independent of the flower on the table')
  assert.deepEqual(copy.beat, envelope.beat)
  assert.equal(copy.message, envelope.message)
  assert(decoded.vessel.fired)
  assert.equal(decoded.vessel.glaze, 3)
  for (const [i, r] of garden.vessel.radii.entries())
    assert(Math.abs(decoded.vessel.radii[i] - r) <= 0.000501)
  assert.equal(sealLetter(copy), code)
  assert.deepEqual(unpackGarden(packGarden(garden)), decoded)
  const old = JSON.parse(Buffer.from(sealLetter({ ...envelope, world: landscape() }), 'base64url').toString())
  old[0] = 1
  old[6] = '0'.repeat(161)
  assert.equal(unsealLetter(Buffer.from(JSON.stringify(old)).toString('base64url')).world.place, 0)
})
test('Malformed garden state cannot become a postcard or create arbitrary geometry', () => {
  for (const bad of [
    { season: 4 },
    { pan: 101 },
    { minute: 299 },
    { weather: 1 },
    { vessel: { radii: [] } },
    { flower: null },
  ]) {
    const garden = { ...newGarden(), ...bad }
    assert(!validGarden(garden))
    assert.throws(() =>
      sealLetter({ world: { ...landscape(), garden }, flower: origin(), beat: null, from: '', message: '' }),
    )
  }
  const packet = packGarden(newGarden())
  for (const [i, value] of [
    [12, ''],
    [12, 'x'.repeat(85)],
    [4, Infinity],
    [2, 5],
    [6, [1, 1]],
  ]) {
    const bad = packet.slice()
    bad[i] = value
    assert.equal(unpackGarden(bad), null)
  }
})
test('The day cycle and window composition adapt to phone and landscape frames', () => {
  assert.equal(sunAt(720).day, 1)
  assert.equal(sunAt(1200).day, 0)
  assert(sunAt(1055).gold > sunAt(850).gold)
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1100, 690],
    [3000, 1800],
  ]) {
    const f = gardenFrame(w, h)
    assert(f.vase < 0 && f.tea > 0)
    assert(-f.vase + 0.62 * f.scale < f.w / 2)
    assert(f.tea + f.scale < f.w / 2)
    assert(Math.abs(f.w / f.h - w / h) < 1e-8)
  }
})
