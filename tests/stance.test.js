import test from 'node:test'
import assert from 'node:assert/strict'
import { standing, stance, walk } from '../src/stance.js'
import { createMatch, table } from '../src/simulation.js'

test('walking stops at each rail, slides along it and stays inside the room', () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const player = { ...standing(), yaw, x: 2 * Math.sin(yaw), z: 2 * Math.cos(yaw) }
    for (let i = 0; i < 100; i++) walk(player, 1, 0, 0.02)
    const [x, z] = [player.x, player.z]
    assert.ok(Math.abs(x) > table.width / 2 + table.railWidth ||
      Math.abs(z) > table.length / 2 + table.railWidth)
    walk(player, 0, 1, 0.2)
    assert.ok(Math.hypot(x - player.x, z - player.z) > 0.19)
    for (let i = 0; i < 300; i++) walk(player, -1, 0, 0.02)
    assert.ok(Math.max(Math.abs(player.x), Math.abs(player.z)) <= 3.6)
  }
})

test('stance uses the player line and switches between cloth, rail and mechanical bridges', () => {
  const player = standing()
  const balls = createMatch(42).balls
  assert.equal(stance(player, balls).onRail, false)
  player.x = 0.1
  const pose = stance(player, balls)
  assert.ok(pose.yaw > 0)
  assert.equal(stance(player, balls, 1).yaw, pose.yaw + 0.12)
  assert.ok(stance(player, balls, 0, 0.1).angle > pose.angle)
  player.x = 0
  balls[0].position[2] = 1.2
  assert.ok(stance(player, balls).onRail)
  balls[0].position[2] = 0.3
  assert.ok(stance(player, balls).mechanical)
  player.yaw = Math.PI
  assert.equal(stance(player, balls), null)
  player.yaw = 0
  balls[1].position[2] = 0.4
  assert.equal(stance(player, balls), null)
})

test('the bridge spans the pocket when aiming away from a corner', () => {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const balls = createMatch(42).balls
      const x = sx * 0.55
      const z = sz * 1.19
      balls[0].position = [x, table.diameter / 2, z]
      const player = { ...standing(), x: sx, z: sz * 1.65 }
      player.yaw = Math.atan2(player.x - x, player.z - z)
      const pose = stance(player, balls)
      assert.ok(pose.onRail && pose.mechanical)
      assert.equal(pose.yaw, player.yaw)
      assert.ok(pose.angle > 0 && pose.angle < 0.55)
    }
  }
})
