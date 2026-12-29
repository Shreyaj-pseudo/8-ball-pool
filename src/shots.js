import { createMatch, table } from './simulation.js'

// Repeatable starting positions and velocities for the physics preview.
export function testShot(seed, name, speed, gapSeed = seed) {
  const match = createMatch(seed, gapSeed)
  const [cue, target] = match.balls
  if (name === 'Break') {
    cue.velocity[2] = -(speed ?? 6)
    return match
  }
  match.balls.length = 1
  cue.position[2] = 0
  if (name === 'Rail test') {
    cue.position[2] = table.length / 4
    cue.velocity[2] = -(speed ?? 8)
  } else if (name === 'Straight' || name === 'Cut') {
    match.balls.push(target)
    target.position[0] = name === 'Cut' ? 0.035 : 0
    target.position[2] = -0.5
    cue.velocity[2] = -(speed ?? 2)
  } else if (name === 'Bank') {
    const scale = (speed ?? Math.sqrt(5)) / Math.sqrt(5)
    cue.velocity = [2 * scale, 0, -scale]
  } else if (name === 'Jaw') {
    cue.position[2] = 0.035
    cue.velocity[0] = speed ?? 2
  }
  return match
}
