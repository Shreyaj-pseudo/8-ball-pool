import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, table } from '../src/simulation.js'
import { canPlace, cushions, pockets } from '../src/table.js'

test('six rail openings and ball clearance use the same table dimensions', () => {
  assert.equal(cushions.length, 6)
  assert.equal(pockets.length, 6)
  const balls = createMatch(42).balls
  const r = table.diameter / 2
  for (const p of pockets) {
    const tips = cushions.flatMap(c => c.nose.filter(([x, z]) =>
      (Math.abs(x) === table.width / 2 || Math.abs(z) === table.length / 2) &&
      Math.hypot(x - p.x, z - p.z) < 0.15))
    assert.equal(tips.length, 2)
    assert.ok(Math.abs(Math.hypot(tips[0][0] - tips[1][0], tips[0][1] - tips[1][1]) - p.mouth) < 1e-12)
  }
  assert.equal(canPlace(0, 0, balls), true)
  assert.equal(canPlace(0, 0, balls, true), false)
  assert.equal(canPlace(0, -table.length / 4, balls), false)
  assert.equal(canPlace(table.width / 2 - r, 0, balls), false)
  assert.equal(canPlace(table.width / 2 - r, 0.5, balls), true)
  assert.equal(canPlace(table.width / 2 - r + 0.001, 0.5, balls), false)
})

test('same seed restores the entire initial state independently', () => {
  const match = createMatch(42)
  const snapshot = structuredClone(match)
  match.balls[0].position[0] = 1
  assert.deepEqual(createMatch(42), snapshot)
  assert.notDeepEqual(createMatch(43).balls, snapshot.balls)
})

test('racks have all balls, correct spots, opposite groups and no overlap', () => {
  for (const seed of [0, 1, 42, 0xffffffff]) {
    const { balls } = createMatch(seed)
    assert.deepEqual(balls.map(b => b.number).sort((a, b) => a - b),
      Array.from({ length: 16 }, (_, i) => i))
    assert.equal(balls[5].number, 8)
    assert.notEqual(balls[11].number < 8, balls[15].number < 8)
    assert.ok(balls[0].position[2] > table.length / 4)
    assert.equal(balls[1].position[2], -table.length / 4)
    for (const [i, { position: [x, y, z] }] of balls.entries()) {
      assert.equal(y, table.diameter / 2)
      for (const other of balls.slice(0, i)) {
        const distance = Math.hypot(x - other.position[0], z - other.position[2])
        assert.ok(distance >= table.diameter - 1e-12)
      }
    }
  }
})

test('invalid seeds are rejected', () => {
  for (const seed of [-1, 2 ** 32, 1.5, NaN, '42']) {
    assert.throws(() => createMatch(seed), RangeError)
  }
})

test('seeded racks have small gaps and retain the foot spot', () => {
  const gaps = gapSeed => {
    const balls = createMatch(42, gapSeed).balls.slice(1)
    const result = []
    for (const [i, a] of balls.entries()) {
      for (const b of balls.slice(i + 1)) {
        const gap = Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]) - table.diameter
        assert.ok(gap >= -1e-12)
        if (gap < 0.001) result.push(gap)
      }
    }
    assert.equal(result.length, 30)
    assert.ok(result.some(gap => gap > 0.00001))
    assert.ok(result.every(gap => gap < 0.0005))
    return result
  }
  assert.notDeepEqual(gaps(42), gaps(43))
})
