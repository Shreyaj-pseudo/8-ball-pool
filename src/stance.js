import { table, pockets } from './table.js'

const width = table.width / 2
const length = table.length / 2
const radius = table.diameter / 2
const wall = 3.6
const clearance = 0.19
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

export function standing() {
  return { x: 0, z: length + table.railWidth + 0.25, yaw: 0, pitch: -0.45 }
}

export function walk(player, forward, right, distance) {
  const scale = distance / (Math.hypot(forward, right) || 1)
  const sin = Math.sin(player.yaw)
  const cos = Math.cos(player.yaw)
  const x = clamp(player.x + (right * cos - forward * sin) * scale, -wall, wall)
  const z = clamp(player.z - (right * sin + forward * cos) * scale, -wall, wall)
  const limitX = width + table.railWidth + clearance
  const limitZ = length + table.railWidth + clearance
  if (Math.abs(x) >= limitX || Math.abs(player.z) >= limitZ) player.x = x
  if (Math.abs(z) >= limitZ || Math.abs(player.x) >= limitX) player.z = z
}

export function stance(player, balls, adjustment = 0, elevation = 0) {
  const cue = balls[0]
  if (cue.pocket !== null) return null
  const [x, , z] = cue.position
  const distance = Math.hypot(player.x - x, player.z - z)
  const heading = Math.atan2(player.x - x, player.z - z)
  if (Math.cos(heading - player.yaw) < 0.4 || player.pitch > 0.25) return null
  const yaw = heading + clamp(adjustment, -0.12, 0.12)
  const dx = Math.sin(yaw)
  const dz = Math.cos(yaw)
  const rail = Math.min((width - Math.sign(dx) * x) / Math.abs(dx),
    (length - Math.sign(dz) * z) / Math.abs(dz))
  if (rail > 1.28 || distance - rail > 0.75) return null
  let mechanical = rail > 0.76
  let bridge = mechanical ? 0.29 : rail < 0.34 ? rail + 0.085 : 0.24
  const bx = x + dx * bridge
  const bz = z + dz * bridge
  const pocket = pockets.find(p => Math.hypot(bx - p.x, bz - p.z) < p.radius + 0.025)
  if (pocket) {
    // Span the pocket with the bridge head, keeping the shaft on the chosen line.
    const along = (pocket.x - x) * dx + (pocket.z - z) * dz
    bridge = Math.max(0.13, along)
    mechanical = true
  }
  const onRail = Boolean(pocket) || Math.abs(bx) > width || Math.abs(bz) > length
  const tip = radius + 0.012
  let slope = Math.max(0.035, (0.064 - radius) / Math.max(0.08, rail - tip))
  if (onRail) slope = Math.max(slope, (0.078 - radius) / (bridge - tip))
  for (const ball of balls.slice(1)) {
    if (ball.pocket !== null) continue
    const ox = ball.position[0] - x
    const oz = ball.position[2] - z
    const along = ox * dx + oz * dz
    const across = Math.abs(ox * dz - oz * dx)
    if (along < tip || along > 1.51 || across > radius + 0.015) continue
    if (along < bridge + 0.06) return null
    slope = Math.max(slope, (radius + 0.016) / (along - tip))
  }
  const angle = Math.atan(slope) + elevation
  if (angle > 0.55) return null
  return { x, z, yaw, angle, bridge, mechanical, onRail, tip, pocket }
}
