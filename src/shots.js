import { createMatch } from './simulation.js'

// Repeatable starting positions and velocities for the physics preview.
export function testShot(seed, name) {
  const match = createMatch(seed)
  const [cue, target] = match.balls
  if (name === 'Break') {
    cue.velocity[2] = -6
    return match
  }
  match.balls.length = 1
  cue.position[2] = 0
  if (name === 'Straight' || name === 'Cut') {
    match.balls.push(target)
    target.position[0] = name === 'Cut' ? 0.035 : 0
    target.position[2] = -0.5
    cue.velocity[2] = -2
  } else if (name === 'Bank') {
    cue.velocity = [2, 0, -1]
  } else if (name === 'Jaw') {
    cue.position[2] = 0.035
    cue.velocity[0] = 2
  }
  return match
}
