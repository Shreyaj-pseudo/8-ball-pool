import { table } from './table.js'

const radius = table.diameter / 2
const sensitivity = 0.0016
const maxPull = 0.18
const chalkGrip = 0.6

export function beginStroke(time) {
  return { pull: 0, lateral: 0, time, samples: [] }
}

export function moveStroke(stroke, dx, dy, time) {
  const previous = stroke.pull
  stroke.pull = Math.max(0, Math.min(maxPull, previous + dy * sensitivity))
  stroke.lateral = Math.max(-0.045, Math.min(0.045, stroke.lateral + dx * 0.00018))
  const dt = Math.max(1, time - stroke.time)
  stroke.time = time
  if (dy >= 0) {
    stroke.samples.length = 0
    return null
  }
  if (!previous) return null
  stroke.samples.push({ time, dt, distance: -dy * sensitivity })
  while (stroke.samples.length > 1 && stroke.samples[0].time < time - 55) stroke.samples.shift()
  if (stroke.pull > 0) return null
  const distance = stroke.samples.reduce((sum, sample) => sum + sample.distance, 0)
  const duration = stroke.samples.reduce((sum, sample) => sum + sample.dt, 0)
  return Math.min(10, 1000 * distance / Math.max(8, duration))
}

// Offset is measured in ball radii in the plane perpendicular to the cue.
export function strike(match, pose, offset, speed, lateral = 0) {
  const ball = match.balls[0]
  if (ball.pocket !== null || match.balls.some(b => b.velocity.some(Boolean) || b.angularVelocity.some(Boolean))) {
    return null
  }
  const { angle } = pose
  const yaw = pose.yaw - lateral
  const [side, top] = offset
  const distance = Math.hypot(side, top)
  const grip = chalkGrip / Math.hypot(1, chalkGrip)
  const miscue = distance > grip
  const transfer = miscue ? grip / distance : 1
  const deflection = miscue ? (1 - transfer) * side * 0.8 : 0
  const direction = yaw - deflection
  const sin = Math.sin(direction)
  const cos = Math.cos(direction)
  const power = speed * transfer
  const horizontal = power * Math.cos(angle)
  ball.velocity = [-sin * horizontal, 0, -cos * horizontal]
  // Angular impulse from the contact offset, using I = 2/5 mR².
  const spin = 2.5 * power * transfer / radius
  ball.angularVelocity = [
    spin * (top * cos + side * sin * Math.sin(angle)),
    spin * side * Math.cos(angle),
    spin * (-top * sin + side * cos * Math.sin(angle))
  ]
  match.restTicks = 0
  return { type: miscue ? 'miscue' : 'strike', speed: horizontal, yaw: direction, angle, lateral, offset: [...offset] }
}
