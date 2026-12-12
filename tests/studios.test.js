import test from 'node:test'
import assert from 'node:assert/strict'
import { origin, cross, flowerName, phenotype, petals, validFlower, species } from '../src/studios/flowers.js'
import {
  audible,
  beatsPerCycle,
  canHear,
  grooves,
  preset,
  shuffle,
  stepDuration,
  validBeat,
  waveFile,
} from '../src/studios/beats.js'
import {
  landscape,
  lineTo,
  sealLetter,
  unsealLetter,
  validLetter,
  validWorld,
} from '../src/studios/letter.js'
import { starField, gravityStep, snapshotTime } from '../src/studios/orbit.js'
import {
  newVessel,
  vessels,
  potteryMesh,
  reshape,
  profile,
  validVessel,
  vesselSTL,
} from '../src/studios/pottery.js'
import { extend, network, railTown, starter, validLines } from '../src/studios/railway.js'
import { initialPrint, pleat, sheetLayout, validPrint } from '../src/studios/folds.js'

test('Flower seeds reproduce the same specimen and keep normalized ancestry over repeated crosses', () => {
  let specimen = origin()
  for (let i = 0; i < 100; i++) {
    const donor = origin((i + 1) % species.length)
    const next = cross(specimen, donor, 103 + i)
    assert.deepEqual(next, cross(specimen, donor, 103 + i))
    assert(validFlower(next))
    assert.equal(next.generation, i + 1)
    assert.equal(
      next.ancestry.reduce((a, b) => a + b),
      100,
    )
    assert(flowerName(next, 'zh').length >= 2)
    assert.notEqual(flowerName(next, 'zh'), flowerName(next, 'en'))
    const traits = phenotype(next),
      whorl = petals(traits)
    assert(whorl.length >= 12)
    assert.deepEqual(petals(phenotype(structuredClone(next))), whorl)
    for (const part of whorl) assert(part.width > 0 && part.length > 0 && Number.isFinite(part.angle))
    specimen = next
  }
  assert(!validFlower({ ...specimen, generation: -1 }))
  assert(!validFlower({ ...origin(), ancestry: [100, 1, 0, 0, 0] }))
})

test('Swing preserves bar length, pattern randomization and mute masks also affect the PCM export', () => {
  const rate = 12000
  for (let kit = 0; kit < grooves.length; kit++) {
    const score = preset(kit)
    const changed = shuffle(score, 3947)
    assert(validBeat(changed))
    assert.deepEqual(changed, shuffle(score, 3947))
    assert(canHear(score))
    assert(Math.abs(stepDuration(score, 0) + stepDuration(score, 1) - 30 / score.bpm) < 1e-10)
    const wav = waveFile(score, rate)
    const header = new DataView(wav)
    const ascii = (pos, n) => new TextDecoder().decode(new Uint8Array(wav, pos, n))
    assert.equal(ascii(0, 4), 'RIFF')
    assert.equal(ascii(8, 4), 'WAVE')
    assert.equal(header.getUint32(24, true), rate)
    assert.equal(header.getUint16(34, true), 16)
    assert.equal(header.getUint32(40, true), 2 * Math.round((rate * beatsPerCycle * 15) / score.bpm))
    assert.equal(wav.byteLength, header.getUint32(40, true) + 44)
    assert(new Int16Array(wav, 44).some((x) => Math.abs(x) > 2000))
    const muted = { ...score, muted: 31 }
    assert(!canHear(muted))
    assert(!audible(muted, 0, 0))
    assert(new Int16Array(waveFile(muted, rate), 44).every((x) => !x))
  }
  assert(!validBeat({ ...preset(), bpm: 0 }))
  assert(!validBeat({ ...preset(), lanes: [-1, 0, 0, 0, 0] }))
})

test('A letter keeps the hand-drawn ridge, the exact flower, soundtrack, line breaks and unicode', () => {
  const world = landscape(1)
  lineTo(world.ridge, [1, 0.4], [0, 0.2])
  assert.equal(world.ridge[0], 200)
  assert.equal(world.ridge.at(-1), 400)
  assert.equal(world.ridge[80], 300)
  const letter = {
    world,
    flower: cross(origin(), origin(4), 448),
    beat: shuffle(preset(), 321),
    from: '花房 𓂃',
    message: '送你一片海。\n🌊 <tag> & "notes"',
  }
  assert(validLetter(letter))
  for (const beat of [letter.beat, null]) {
    const data = { ...letter, beat }
    const encoded = sealLetter(data)
    assert.match(encoded, /^[A-Za-z0-9_-]+$/)
    assert.deepEqual(unsealLetter(encoded), data)
  }
  assert(!validLetter({ ...letter, beat: { ...letter.beat, muted: 31 } }))
  assert(!validWorld({ ...world, ridge: [999] }))
  assert.throws(() => sealLetter({ ...letter, from: 'a'.repeat(29) }))
  for (const bad of ['', '!', 'a'.repeat(4300), btoa('[3]'), btoa('{"foo":5}')])
    assert.equal(unsealLetter(bad), null)
})

test('The astronomical time buffer covers the last ten seconds, including velocities, and can branch', () => {
  const field = starField(0, 100)
  const advance = (count) => {
    for (let i = 0; i < count; i++) field.tick()
  }
  advance(720)
  assert.equal((field.frames - 1) * snapshotTime, 10)
  const end = field.points.slice()
  field.seek(-12)
  assert.equal(field.seconds, 2)
  advance(10 / gravityStep)
  assert.deepEqual(field.points, end)
  field.seek(120)
  const history = field.points.slice()
  field.centers[0][0] += 0.25
  field.commit()
  assert.equal(field.frames, 121)
  assert.deepEqual(field.points, history)
  advance(2 / gravityStep)
  assert.notDeepEqual(field.points, end)
  field.seek(0)
  assert.equal(field.seconds, 2)
  assert.equal(field.centers[0][0], -0.51)
  for (let i = 0; i < 200; i++) field.tick([0.07, 0, -0.92])
  assert(field.points.every(Number.isFinite))
})

test('The vessel brush is reversible and bounded, with a hollow profile and closed top lip', () => {
  for (let i = 0; i < vessels.length; i++) {
    const original = newVessel(i)
    assert(validVessel(original))
    const edited = reshape(reshape(original, 0.3, -9), 1, 7)
    assert(validVessel(edited))
    assert.deepEqual(original, newVessel(i))
    const path = profile(edited)
    assert.equal(path[0].radius, 0)
    assert.equal(path.at(-1).radius, 0)
    assert(path.at(-1).y > 0)
    assert.equal(Math.max(...path.map((p) => p.y)), vessels[i].height)
  }
  assert(!validVessel({ ...newVessel(), radii: [Infinity] }))
})

test('All four binary STL meshes have paired oriented edges, positive volume, finite normals and Z-up bases', () => {
  for (let i = 0; i < vessels.length; i++) {
    const model = potteryMesh(reshape(newVessel(i), 0.6, 0.09))
    const bytes = vesselSTL(model)
    const header = new DataView(bytes)
    const n = header.getUint32(80, true)
    assert.equal(bytes.byteLength, 84 + n * 50)
    const balance = new Map(),
      incidence = new Map()
    const ids = model.indices
    let volume = 0,
      lowest = Infinity,
      highest = -Infinity
    for (let f = 0; f < n; f++) {
      const val = (j) => header.getFloat32(84 + f * 50 + 4 * j, true)
      const norm = Math.hypot(val(0), val(1), val(2))
      assert(Math.abs(norm - 1) < 1e-5)
      const [a, b, c, d, e, g, h, j, k] = Array.from({ length: 9 }, (_, i) => val(i + 3))
      volume += a * (e * k - g * j) + b * (g * h - d * k) + c * (d * j - e * h)
      lowest = Math.min(lowest, c, g, k)
      highest = Math.max(highest, c, g, k)
      for (let m = 0; m < 3; m++) {
        const u = ids[f * 3 + m],
          v = ids[f * 3 + ((m + 1) % 3)]
        assert.notEqual(u, v)
        const code = Math.min(u, v) * 65536 + Math.max(u, v)
        balance.set(code, (balance.get(code) || 0) + (u < v ? 1 : -1))
        incidence.set(code, (incidence.get(code) || 0) + 1)
      }
    }
    assert(volume > 0)
    assert.equal(lowest, 0)
    assert(Math.abs(highest - model.height * 60) < 0.0001)
    assert([...balance.values()].every((n) => n === 0))
    assert([...incidence.values()].every((n) => n === 2))
  }
})

test('Train routes connect via corners, close loops, and transfer passengers between lines', () => {
  const [a, b] = starter()
  assert.equal(network(starter()).coverage, 7)
  assert.equal(network([[], [], []]).coverage, 0)
  const c = [6, 3, 0, 1, 2].reduce(extend, [])
  assert.deepEqual(c, [6, 3, 0, 1, 2])
  assert(validLines([a, b, c]))
  assert.equal(network([a, b, c]).coverage, 9)
  assert(!validLines([a, b, [6, 2]]))
  const loop = extend([0, 1, 4, 3], 0)
  assert(validLines([loop, [], []]))
  assert.equal(extend(loop, 5), loop)
  const town = railTown([[0, 1], [1, 2], []])
  town.waiting.forEach((q) => (q.length = 0))
  town.waiting[0].push(2)
  town.advance(30)
  assert(town.served > 0)
  assert(town.update([a, b, c]))
  town.advance(55)
  assert(town.trains.every((t) => t.cargo.length <= 5))
  const served = town.served
  town.update([[], [], []])
  town.advance(30)
  assert.equal(town.served, served)
  assert(!town.update([[8, 0], [], []]))
  assert.equal(town.coverage, 0)
})

test('Each paper fold alternates A and B strips. At each extreme only the intended face is visible', () => {
  for (let ridges = 5; ridges <= 16; ridges++) {
    const print = { ...initialPrint('zh'), ridges }
    assert(validPrint(print))
    for (const t of [-1, 0, 1]) {
      const { strips, width } = pleat(ridges, t)
      assert.equal(strips.length, ridges * 2)
      assert(strips.every((s, i) => s.face === i % 2 && s.i === Math.floor(i / 2)))
      if (t === 0) assert(Math.abs(strips[0].w - strips[1].w) < 1e-10)
      else {
        const hidden = t < 0 ? 1 : 0
        assert(strips.filter((s) => s.face === hidden).every((s) => s.w < 1e-10))
        assert(Math.abs(width - Math.cos(Math.PI / 30)) < 1e-9)
      }
    }
    const layout = sheetLayout(ridges, 3360, 2376)
    assert.equal(layout.lines.filter((i) => i.kind === 'mountain').length, ridges)
    assert.equal(layout.lines.filter((i) => i.kind === 'valley').length, ridges - 1)
    assert.equal(layout.lines.at(-1).x + layout.left, 3360)
  }
  assert(!validPrint({ ...initialPrint('zh'), words: ['hi'] }))
})
