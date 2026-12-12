import assert from 'node:assert/strict'
import test from 'node:test'
import { parts, readView, viewHash } from '../src/studios/astra/state.js'
import { readFileSync } from 'node:fs'
import { axialFrame, frame, regions, strips, stripSamples } from '../src/studios/astra/pattern.js'

test('弯折动画中，4 个分支的中性线长度与展开前一致，连接部位连续', () => {
  assert.equal(regions.length, 8)
  let lengthError = 0,
    joinError = 0,
    normalError = 0
  for (let step = 0; step <= 20; step++) {
    const flat = step / 20
    for (const [name, length] of [
      ['left', 95],
      ['right', 153.3],
      ['sensor', 46.25],
      ['tail', 36.2],
    ]) {
      // Numerically integrate the length using closely spaced chords. This is
      // independent of the analytic tangent/arc integrals in axialFrame().
      const n = Math.ceil(length / 0.025)
      let previous = axialFrame(name, 0, flat),
        sum = 0
      for (let i = 1; i <= n; i++) {
        const next = axialFrame(name, (i * length) / n, flat)
        sum += Math.hypot(next.u - previous.u, next.z - previous.z)
        previous = next
      }
      lengthError = Math.max(lengthError, Math.abs(sum - length))
    }
    for (const strip of strips) {
      for (const row of stripSamples(strip)) {
        for (const [x, y] of row.edges) {
          const { pos, normal } = frame(x, y, row.limb, flat)
          normalError = Math.max(normalError, Math.abs(normal.length() - 1))
          if (flat === 1) joinError = Math.max(joinError, Math.hypot(pos.x - x, pos.y - y, pos.z))
          if (strip.name !== 'main' && Math.abs(y) === 3.78) {
            const spine = frame(x, y, x > 0 ? 'right' : 'left', flat)
            joinError = Math.max(joinError, spine.pos.distanceTo(pos))
          }
        }
      }
    }
  }
  assert(lengthError < 0.0001)
  assert(joinError < 1e-10)
  assert(normalError < 1e-10)
})

test('WebGL 支架的实体包围盒、法线、三角面索引和轮廓数据一致', () => {
  const data = readFileSync(new URL('../public/astra/bracket.bin', import.meta.url))
  const vertices = data.readUInt32LE(0),
    faces = data.readUInt32LE(4)
  assert.equal(data.length, 8 + vertices * 13 + faces * 6)
  const min = [Infinity, Infinity, Infinity],
    max = min.map((n) => -n)
  let error = 0,
    highest = 0
  for (let i = 0; i < vertices; i++) {
    const p = 8 + i * 12
    for (let j = 0; j < 3; j++) {
      const v = data.readInt16LE(p + j * 2)
      min[j] = Math.min(min[j], v)
      max[j] = Math.max(max[j], v)
    }
    const len = Math.hypot(data.readInt16LE(p + 6), data.readInt16LE(p + 8), data.readInt16LE(p + 10))
    error = Math.max(error, Math.abs(len / 32767 - 1))
  }
  for (let i = 0; i < faces * 3; i++)
    highest = Math.max(highest, data.readUInt16LE(8 + vertices * 12 + i * 2))
  assert(highest < vertices)
  assert(error < 0.0001)
  // The display-only edge break can reduce the outer extents by a few microns.
  for (const [i, nominal] of [24.62, 52.62, 19.9].entries()) {
    assert(Math.abs((max[i] - min[i]) / 1000 - nominal) < 0.05)
  }
  const outline = readFileSync(new URL('../public/astra/edges.bin', import.meta.url))
  assert(outline.length > 0)
  assert.equal(outline.length % 12, 0)
})

test('Astra view links preserve layers, cuts, bends and film timestamps without changing WindArt routing', () => {
  for (const part of parts)
    for (const view of [0, 1, 2]) {
      const layer = part.id === 'pcb' && view === 1 ? 5 : -1
      const mix = view === 1 ? 0.327 : undefined
      const state = { part, view, layer, mix, video: false, time: 0 }
      assert.deepEqual(readView(viewHash(state)), state)
      const clip = readView(viewHash({ ...state, video: true }, 3.025))
      assert.equal(clip.part, part)
      assert.equal(clip.video, true)
      assert.equal(clip.time, 3.025)
      assert.equal(viewHash(clip), viewHash({ ...state, video: true }, 3.025))
      assert.equal(clip.layer, -1)
    }
  assert.deepEqual(readView('#model=unknown&view=layers&progress=120&layer=9&t=-1'), readView(''))
  assert.equal(readView('#model=pcb&view=layers&layer=3.5').layer, -1)
  assert.equal(readView('#model=pcb&view=signals&layer=2').layer, -1)
})
