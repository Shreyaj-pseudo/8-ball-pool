import assert from 'node:assert/strict'
import test from 'node:test'
import { step } from '../src/physics.js'
import { testShot } from '../src/shots.js'
import { table, pockets, cushions } from '../src/table.js'

const r = table.diameter / 2
function energy(balls) {
  return balls.reduce((sum, b) => sum + Math.hypot(...b.velocity) ** 2 +
    0.4 * r ** 2 * Math.hypot(...b.angularVelocity) ** 2, 0)
}

function run(match) {
  const events = []
  let previous = energy(match.balls)
  for (let i = 0; i < 6000; i++) {
    const contacts = step(match)
    events.push(...contacts)
    const current = energy(match.balls)
    assert.ok(current <= previous + 1e-9, 'energy increased')
    previous = current
    for (const [index, a] of match.balls.entries()) {
      if (a.pocket !== null) continue
      const [x, , z] = a.position
      assert.ok(Math.abs(x) < table.width / 2 + 0.06 && Math.abs(z) < table.length / 2 + 0.06)
      if (Math.abs(x) > table.width / 2 - r || Math.abs(z) > table.length / 2 - r) {
        for (const { nose } of cushions) {
          for (let i = 1; i < nose.length; i++) {
            const [ax, az] = nose[i - 1]
            const dx = nose[i][0] - ax
            const dz = nose[i][1] - az
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
            assert.ok(Math.hypot(x - ax - t * dx, z - az - t * dz) >= r - 1e-8, 'rail overlap')
          }
        }
      }
      for (let j = 0; j < index; j++) {
        const b = match.balls[j]
        if (b.pocket !== null) continue
        assert.ok(Math.hypot(x - b.position[0], z - b.position[2]) >= table.diameter - 1e-8, 'overlap')
      }
    }
    if (contacts.some(e => e.type === 'rest')) {
      assert.equal(current, 0)
      return { match, events }
    }
  }
  assert.fail('shot failed to settle')
}

test('straight hits, cuts, banks, jaw contacts and breaks are repeatable', () => {
  for (const shot of ['Straight', 'Cut', 'Bank', 'Jaw', 'Break']) {
    const result = run(testShot(42, shot))
    assert.deepEqual(result, run(testShot(42, shot)))
    const first = result.events[0]
    if (shot === 'Bank') assert.equal(first.type, 'rail')
    else if (shot === 'Jaw') {
      assert.equal(first.jaw, true)
      assert.equal(result.events[1].type, 'pocket')
    } else assert.equal(first.type, 'ball')
  }
})

test('the break settles identically at 30, 60 and 144 frames per second', () => {
  function replay(fps) {
    const match = testShot(42, 'Break')
    const events = []
    let budget = 0
    for (let frame = 0; frame < fps * 25; frame++) {
      budget += 240
      while (budget >= fps) {
        budget -= fps
        events.push(...step(match))
        if (match.restTicks === 12) return { events, match }
      }
    }
    assert.fail('break failed to settle')
  }
  const reference = replay(60)
  assert.deepEqual(replay(30), reference)
  assert.deepEqual(replay(144), reference)
})

test('slow contacts after a break settle without repeated zero-time impacts', () => {
  for (const [seed, speed] of [[33, 9], [35, 4]]) run(testShot(seed, 'Break', speed))
})

test('fast cuts transfer less sidespin per unit of speed than slow cuts', () => {
  function transferredSpin(speed) {
    const match = testShot(42, 'Cut', speed)
    for (let i = 0; i < 240; i++) {
      if (step(match).some(e => e.type === 'ball')) {
        return Math.abs(match.balls[1].angularVelocity[1]) / speed
      }
    }
    assert.fail('missed target')
  }
  assert.ok(transferredSpin(6) < transferredSpin(2) * 0.5)
})

test('a full break transfers speed to both rear corners and keeps the cue near mid-table', () => {
  const match = testShot(42, 'Break')
  while (!step(match).some(event => event.type === 'ball')) {}
  const [cue] = match.balls
  const left = match.balls[11]
  const right = match.balls[15]
  assert.ok(left.velocity[0] < -1 && right.velocity[0] > 1)
  assert.ok(left.velocity[2] < -2 && right.velocity[2] < -2)
  assert.ok(Math.abs(left.velocity[2] - right.velocity[2]) < 0.6)
  assert.ok(Math.abs(cue.velocity[2]) < Math.abs(left.velocity[2]))
  for (let i = 0; i < 240; i++) step(match)
  const objects = match.balls.slice(1)
  assert.ok(Math.abs(cue.position[2]) < 0.4)
  assert.ok(objects.some(b => b.position[2] > -0.2))
  assert.ok(objects.some(b => b.position[0] > 0.3))
  assert.ok(objects.some(b => b.position[0] < -0.3))
})

test('a fast ball reaches each shelf once, including the corner pockets', () => {
  for (const [index, p] of pockets.entries()) {
    const match = testShot(0, 'Jaw')
    const cue = match.balls[0]
    // Approach through the middle of the mouth, along the pocket bisector.
    cue.position[2] = p.z ? Math.sign(p.z) * table.width / 2 : 0
    const speed = p.z ? 5 / Math.SQRT2 : 5
    cue.velocity = [Math.sign(p.x) * speed, 0, Math.sign(p.z) * speed]
    const { events } = run(match)
    assert.deepEqual(events.filter(e => e.type === 'pocket'), [{ type: 'pocket', ball: 0, pocket: index }])
  }
})

test('a center hit slides into a roll and stops short of the rail at low speed', () => {
  const match = testShot(0, 'Rail test', 0.5)
  const cue = match.balls[0]
  const start = cue.position[2]
  for (let i = 0; i < 18; i++) step(match)
  assert.ok(Math.abs(cue.velocity[2] + 0.5 * 5 / 7) < 0.002)
  assert.ok(Math.abs(cue.velocity[2] + r * cue.angularVelocity[0]) < 1e-9)
  const { events } = run(match)
  assert.equal(events.length, 1)
  assert.ok(Math.abs(start - cue.position[2] - 0.478) < 0.001)
})

test('a firm center hit travels at least four table lengths with four rail contacts', () => {
  const match = testShot(0, 'Rail test', 8)
  const cue = match.balls[0]
  const start = cue.position[2]
  const { events } = run(match)
  const rails = events.filter(e => e.type === 'rail')
  assert.equal(rails.length, 4)
  let previous = start
  let travel = 0
  for (const { position } of rails) {
    assert.ok(Math.abs(Math.abs(position[2]) - (table.length / 2 - r)) < 1e-9)
    travel += Math.abs(position[2] - previous)
    previous = position[2]
  }
  travel += Math.abs(cue.position[2] - previous)
  assert.ok(travel >= 4 * table.length && travel < 4.5 * table.length)
})

test('a rolling ball rebounds cleanly and rolls away after the slide', () => {
  const match = testShot(0, 'Bank')
  const cue = match.balls[0]
  cue.position = [table.width / 2 - r, r, 0.5]
  cue.velocity = [1, 0, 0]
  cue.angularVelocity = [0, 0, 1 / r]
  assert.equal(step(match)[0].type, 'rail')
  assert.ok(-cue.velocity[0] > 0.8 && -cue.velocity[0] < 0.95)
  for (let i = 0; i < 60; i++) assert.equal(step(match).length, 0)
  assert.ok(-cue.velocity[0] > 0.45)
  assert.ok(Math.abs(cue.velocity[0] - r * cue.angularVelocity[2]) < 1e-8)
})

test('an oblique rebound shares cushion friction between roll and sidespin', () => {
  const match = testShot(0, 'Bank')
  const cue = match.balls[0]
  cue.position = [table.width / 2 - r, r, 0.5]
  cue.velocity = [1, 0, 1]
  cue.angularVelocity = [-1 / r, 0, 1 / r]
  assert.equal(step(match)[0].type, 'rail')
  // Remove the cloth impulse during the remainder of this tick.
  const brake = (1 - r * cue.angularVelocity[2]) * 0.4 - (cue.velocity[0] + 0.875)
  const sideways = (cue.angularVelocity[1] + 15 / 240) * r * 0.4
  assert.ok(sideways > 0)
  assert.ok(Math.hypot(brake, sideways) <= 0.14 * 1.875 + 1e-9)
})

test('a slow rolling ball stops at the expected distance on the cloth', () => {
  const match = testShot(0, 'Bank')
  const cue = match.balls[0]
  cue.position = [-0.5, r, 0.5]
  cue.velocity = [0.3, 0, 0]
  cue.angularVelocity = [0, 0, 0.3 / r]
  const { events } = run(match)
  assert.equal(events.length, 1)
  assert.ok(Math.abs(cue.position[0] + 0.5 - 0.316) < 0.003)
})

test('a ball touching the rail rebounds, and sidespin changes the exit direction', () => {
  for (const spin of [-20, 20]) {
    const match = testShot(0, 'Bank')
    const cue = match.balls[0]
    cue.position[0] = table.width / 2 - r
    cue.position[2] = 0.5
    cue.velocity = [2, 0, 0]
    cue.angularVelocity[1] = spin
    assert.equal(step(match)[0].type, 'rail')
    assert.ok(cue.velocity[0] < 0)
    assert.ok(cue.velocity[2] * spin > 0)
    run(match)
  }
})

test('swept contacts catch a strike that crosses a full ball diameter in one tick', () => {
  const match = testShot(1, 'Straight')
  match.balls[0].velocity[2] = -18
  match.balls[1].position[2] = -0.08
  assert.equal(step(match)[0].type, 'ball')
  assert.ok(match.balls[1].velocity[2] < -16)
})
