import test from 'node:test'
import assert from 'node:assert/strict'
import { beginStroke, moveStroke, strike } from '../src/stroke.js'
import { testShot } from '../src/shots.js'
import { step } from '../src/physics.js'

const pose = { yaw: 0, angle: 0 }

test('practice strokes stop short and speed comes from the forward motion', () => {
  const stroke = beginStroke(0)
  assert.equal(moveStroke(stroke, 0, -50, 20), null)
  assert.equal(moveStroke(stroke, 0, 100, 100), null)
  assert.equal(moveStroke(stroke, 0, -50, 140), null)
  assert.equal(moveStroke(stroke, 0, 50, 180), null)
  assert.equal(moveStroke(stroke, 0, -100, 220), 4)
})

test('sideways stroke error changes the shot direction without changing its speed', () => {
  const match = testShot(42, 'Straight')
  const cue = match.balls[0]
  cue.velocity.fill(0)
  const stroke = beginStroke(0)
  moveStroke(stroke, 0, 100, 100)
  const speed = moveStroke(stroke, 20, -100, 150)
  strike(match, pose, [0, 0], speed, stroke.lateral)
  assert.ok(cue.velocity[0] > 0)
  assert.ok(Math.abs(Math.hypot(...cue.velocity) - speed) < 1e-9)
})

test('center, draw and follow transfer different motion after a straight hit', () => {
  for (const top of [-0.4, 0, 0.4]) {
    const match = testShot(42, 'Straight')
    const cue = match.balls[0]
    cue.position[2] = -0.44
    cue.velocity.fill(0)
    assert.equal(strike(match, pose, [0, top], 2).type, 'strike')
    assert.equal(strike(match, pose, [0, top], 2), null)
    for (let i = 0; i < 40; i++) step(match)
    if (top === 0) assert.ok(Math.abs(cue.velocity[2]) < 0.05)
    else assert.ok(cue.velocity[2] * top < 0)
  }
})

test('opposite sidespin changes the bank and excessive offset causes a miscue', () => {
  for (const side of [-0.4, 0.4]) {
    const match = testShot(42, 'Bank')
    const cue = match.balls[0]
    cue.position = [0.6, cue.position[1], 0.5]
    cue.velocity.fill(0)
    strike(match, { yaw: -Math.PI / 2, angle: 0 }, [side, 0], 2)
    for (let i = 0; i < 5; i++) step(match)
    assert.ok(cue.velocity[0] < 0 && cue.velocity[2] * side > 0)
  }
  const match = testShot(42, 'Bank')
  match.balls[0].velocity.fill(0)
  const hit = strike(match, pose, [0.8, 0], 4)
  assert.equal(hit.type, 'miscue')
  assert.ok(hit.speed < 4 && hit.yaw !== 0)
})
