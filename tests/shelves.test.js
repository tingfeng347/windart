import assert from 'node:assert/strict'
import test from 'node:test'
import { bays, validConfig, systems, price, range, initial, elevation } from '../src/shops/shelves.js'

test('all four catalogues fit within their stated range for 1–5 bays', () => {
  for (const [i, system] of systems.entries()) {
    const c = initial(i)
    assert.equal(price(c), system.price)
    assert(validConfig(c))
    for (const n of [1, 2, 3, 4, 5]) {
      c.n = n
      for (const w of range(c, 'w'))
        for (const h of range(c, 'h'))
          for (const d of system.depths) {
            Object.assign(c, { w, h, d })
            assert(validConfig(c))
            const plan = bays(c)
            assert.equal(plan.length, n)
            assert(Math.abs(plan.at(-1).left + plan.at(-1).width + 1.65 - w) < 0.001)
            for (const { levels, height, width } of plan) {
              assert(width > 0 && height <= h && height > 0)
              for (let j = 1; j < levels.length; j++) assert(levels[j] > levels[j - 1] + 1.65)
            }
            assert(elevation(c).includes('viewBox="0 0 ' + w + ' ' + h + '"'))
          }
    }
  }
})
test('malformed stored designs do not get sent to the 3D renderer', () => {
  const c = initial(1)
  for (const value of [
    null,
    [],
    {},
    { id: -1 },
    { n: 0 },
    { n: 6 },
    { w: 1e30 },
    { h: NaN },
    { d: 25 },
    { c: 1.1 },
    { w: '250' },
  ]) {
    assert(
      !validConfig(
        value === null || Array.isArray(value) || !Object.keys(value).length ? value : { ...c, ...value },
      ),
    )
  }
})
