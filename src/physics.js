import { table, cushions, pockets } from './table.js'

export const tick = 1 / 240
const r = table.diameter / 2
const inertia = 0.4 * r * r
const height = table.noseHeight - r
const gravity = 9.81
const sliding = 0.21
const rolling = 0.0145
const spinDrag = 15
const tolerance = 1e-10

// The inward-facing edges follow the same polyline as the visible rubber.
const edges = cushions.flatMap((rail, index) => rail.nose.slice(1).map(([x, z], i) => {
  const [ax, az] = rail.nose[i]
  const length = Math.hypot(x - ax, z - az)
  return { x: ax, z: az, nx: (az - z) / length, nz: (x - ax) / length,
    length, index, jaw: i !== (rail.nose.length - 2) / 2 }
}))

// First entry into a circle, using relative position and velocity.
function entry(x, z, vx, vz, radius) {
  const approach = x * vx + z * vz
  if (approach >= -tolerance) return Infinity
  const speed2 = vx * vx + vz * vz
  const gap = x * x + z * z - radius * radius
  const discriminant = approach * approach - speed2 * gap
  if (discriminant < 0) return Infinity
  return Math.max(0, gap / (-approach + Math.sqrt(discriminant)))
}

function nextContact(balls, drift, limit) {
  let first = null
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]
    if (a.pocket !== null) continue
    const [x, , z] = a.position
    const [vx, , vz] = drift[i]
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]
      if (b.pocket !== null) continue
      const time = entry(b.position[0] - x, b.position[2] - z,
        drift[j][0] - vx, drift[j][2] - vz, table.diameter)
      if (time < limit) {
        first = { time, a, b }
        limit = time
      }
    }
    if (!vx && !vz) continue
    for (const edge of edges) {
      const dx = edge.x - x
      const dz = edge.z - z
      if (Math.abs(dx) > edge.length + r + Math.abs(vx) * limit ||
          Math.abs(dz) > edge.length + r + Math.abs(vz) * limit) continue
      const tip = entry(dx, dz, -vx, -vz, r)
      if (tip < limit) {
        first = { time: tip, a, edge: { ...edge, nx: (dx - vx * tip) / r, nz: (dz - vz * tip) / r } }
        limit = tip
      }
      const speed = vx * edge.nx + vz * edge.nz
      if (speed <= tolerance) continue
      const time = (dx * edge.nx + dz * edge.nz - r) / speed
      if (time < -tolerance || time >= limit) continue
      const along = (dz - vz * time) * edge.nx - (dx - vx * time) * edge.nz
      if (along < 0 || along > edge.length) continue
      first = { time: Math.max(0, time), a, edge }
      limit = first.time
    }
    for (const [index, pocket] of pockets.entries()) {
      const time = entry(x - pocket.x, z - pocket.z, vx, vz, pocket.radius)
      if (time < limit) {
        first = { time, a, pocket: index }
        limit = time
      }
    }
  }
  return first
}

function move(ball, drift, dt) {
  if (ball.pocket !== null || !dt) return
  ball.position[0] += drift[0] * dt
  ball.position[2] += drift[2] * dt
  const before = ball.angularVelocity.slice()
  cloth(ball, dt)
  const [wx, wy, wz] = before.map((n, i) => (n + ball.angularVelocity[i]) / 2)
  const speed = Math.hypot(wx, wy, wz)
  if (!speed) return
  const scale = Math.sin(speed * dt / 2) / speed
  const c = Math.cos(speed * dt / 2)
  const [x, y, z, w] = ball.orientation
  const q = ball.orientation
  q[0] = c * x + scale * (wx * w + wy * z - wz * y)
  q[1] = c * y + scale * (wy * w + wz * x - wx * z)
  q[2] = c * z + scale * (wz * w + wx * y - wy * x)
  q[3] = c * w - scale * (wx * x + wy * y + wz * z)
}

function cloth(ball, dt) {
  const v = ball.velocity
  const w = ball.angularVelocity
  const sx = v[0] - r * w[2]
  const sz = v[2] + r * w[0]
  const slip = Math.hypot(sx, sz)
  const slideTime = Math.min(dt, slip / (3.5 * sliding * gravity))
  if (slip > 0) {
    const fraction = sliding * gravity * slideTime / slip
    v[0] -= sx * fraction
    v[2] -= sz * fraction
    w[0] -= sz * fraction * r / inertia
    w[2] += sx * fraction * r / inertia
  }
  if (slideTime < dt) {
    const speed = Math.hypot(v[0], v[2])
    const factor = speed ? Math.max(0, 1 - rolling * gravity * (dt - slideTime) / speed) : 0
    v[0] *= factor
    v[2] *= factor
    w[0] = -v[2] / r
    w[2] = v[0] / r
  }
  w[1] = Math.sign(w[1]) * Math.max(0, Math.abs(w[1]) - spinDrag * dt)
}

function impact({ a, b, edge }, impulse) {
  const nx = edge ? edge.nx : (b.position[0] - a.position[0]) / table.diameter
  const nz = edge ? edge.nz : (b.position[2] - a.position[2]) / table.diameter
  const vx = a.velocity[0] - (b ? b.velocity[0] : 0)
  const vz = a.velocity[2] - (b ? b.velocity[2] : 0)
  const w = a.angularVelocity
  const approach = vx * nx + vz * nz
  const h = edge ? height : 0
  // Use the measured horizontal rebound for a grounded ball. The rubber
  // also brakes the vertical slip of the ball surface against the cushion.
  const restitution = b ? 0.95 : edge.jaw ? 0.68 : Math.max(0.75, 0.91 - 0.035 * approach)
  const normal = impulse ?? (1 + restitution) * Math.max(0, approach) / (b ? 2 : 1)
  const roll = w[2] * nx - w[0] * nz
  const brake = edge ? roll * inertia / r : 0
  const tangentSpeed = vz * nx - vx * nz - r * (w[1] + (b ? b.angularVelocity[1] : 0))
    + h * (w[0] * nx + w[2] * nz)
  // Ball-to-ball grip decreases with relative surface speed (Alciatore, TP A.14).
  let coefficient = 0.14
  if (b) {
    const otherRoll = b.angularVelocity[2] * nx - b.angularVelocity[0] * nz
    const slip = Math.hypot(tangentSpeed, r * (roll + otherRoll))
    coefficient = 0.009951 + 0.108 * Math.exp(-1.088 * slip)
  }
  const friction = normal * coefficient
  // Vertical braking and sideways grip share one friction limit.
  const grip = tangentSpeed / (b ? 7 : 3.5 + h * h / inertia)
  const demand = Math.hypot(brake, grip)
  const scale = demand ? Math.min(1, friction / demand) : 0
  const tangent = grip * scale
  w[0] += nz * brake * scale * r / inertia
  w[2] -= nx * brake * scale * r / inertia
  const push = impulse === undefined ? normal : 0
  const dx = push * nx - tangent * nz
  const dz = push * nz + tangent * nx
  a.velocity[0] -= dx
  a.velocity[2] -= dz
  w[1] += r * tangent / inertia
  w[0] -= h * tangent * nx / inertia
  w[2] -= h * tangent * nz / inertia
  if (b) {
    b.velocity[0] += dx
    b.velocity[2] += dz
    b.angularVelocity[1] += r * tangent / inertia
  }
}

// A tight rack transmits a compression wave through the touching balls.
function rackImpact(balls, hit, events) {
  const pairs = []
  for (const [i, a] of balls.entries()) {
    if (a.pocket !== null) continue
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]
      if (b.pocket !== null) continue
      const x = b.position[0] - a.position[0]
      const z = b.position[2] - a.position[2]
      const distance = Math.hypot(x, z)
      const gap = distance - table.diameter
      if (gap > 0.0005) continue
      const nx = x / distance
      const nz = z / distance
      const approach = (a.velocity[0] - b.velocity[0]) * nx + (a.velocity[2] - b.velocity[2]) * nz
      pairs.push({ a, b, nx, nz, approach, gap: Math.max(0, gap), impulse: 0 })
    }
  }
  const connected = new Set([hit.a, hit.b])
  for (const ball of connected) {
    for (const { a, b } of pairs) {
      if (a === ball) connected.add(b)
      if (b === ball) connected.add(a)
    }
  }
  if (connected.size === 2) {
    impact(hit)
    events.push({ type: 'ball', ball: hit.a.number, other: hit.b.number })
    return
  }
  const contacts = pairs.filter(pair => connected.has(pair.a))
  // Integrate compression and release in short substeps before returning to free flight.
  // Displacements are scaled by the substep duration, so the visible balls stay in contact.
  const offsets = new Map([...connected].map(ball => [ball, [0, 0]]))
  // A pair compresses over about 31 substeps. Damping gives roughly 0.95 restitution.
  const stiffness = 0.005
  const damping = 0.0016
  const substep = 0.000003
  for (let pass = 0; pass < 180; pass++) {
    let compressed = false
    for (const pair of contacts) {
      const { a, b, nx, nz } = pair
      const da = offsets.get(a)
      const db = offsets.get(b)
      const depth = (da[0] - db[0]) * nx + (da[1] - db[1]) * nz - pair.gap / substep
      if (depth <= 0) continue
      compressed = true
      const approach = (a.velocity[0] - b.velocity[0]) * nx + (a.velocity[2] - b.velocity[2]) * nz
      const delta = Math.max(0, stiffness * depth + damping * approach)
      pair.impulse += delta
      a.velocity[0] -= delta * nx
      a.velocity[2] -= delta * nz
      b.velocity[0] += delta * nx
      b.velocity[2] += delta * nz
    }
    if (!compressed && pass > 0) break
    for (const [ball, offset] of offsets) {
      offset[0] += ball.velocity[0]
      offset[1] += ball.velocity[2]
    }
  }
  contacts.sort((a, b) => b.approach - a.approach)
  for (const pair of contacts) {
    if (pair.impulse < tolerance) continue
    impact(pair, pair.impulse)
    events.push({ type: 'ball', ball: pair.a.number, other: pair.b.number })
  }
}

export function step(match) {
  const events = []
  let remaining = tick
  while (remaining > tolerance) {
    // Sweep along the same path used for movement, including cloth drag.
    const drift = match.balls.map(ball => {
      if (!ball.velocity.some(Boolean) && !ball.angularVelocity.some(Boolean)) return ball.velocity
      const velocity = ball.velocity.slice()
      cloth({ velocity, angularVelocity: ball.angularVelocity.slice() }, remaining)
      return velocity.map((v, i) => (v + ball.velocity[i]) / 2)
    })
    const hit = nextContact(match.balls, drift, remaining)
    // Resting contacts can be pushed together by cloth drag. Resolve the
    // closing motion over the interval instead of repeating zero-time impacts.
    if (hit?.b && hit.time < tolerance) {
      const { a, b } = hit
      const nx = (b.position[0] - a.position[0]) / table.diameter
      const nz = (b.position[2] - a.position[2]) / table.diameter
      const closing = (a.velocity[0] - b.velocity[0]) * nx + (a.velocity[2] - b.velocity[2]) * nz
      if (closing < 0.0001) {
        const va = drift[match.balls.indexOf(a)]
        const vb = drift[match.balls.indexOf(b)]
        const correction = (va[0] - vb[0]) * nx + (va[2] - vb[2]) * nz
        const impulse = Math.max(0, correction - closing / 2)
        a.velocity[0] -= impulse * nx
        a.velocity[2] -= impulse * nz
        b.velocity[0] += impulse * nx
        b.velocity[2] += impulse * nz
        events.push({ type: 'ball', ball: a.number, other: b.number })
        continue
      }
    }
    const dt = hit ? hit.time : remaining
    for (const [i, ball] of match.balls.entries()) move(ball, drift[i], dt)
    remaining -= dt
    if (!hit) break
    const { a, b, edge, pocket } = hit
    if (pocket !== undefined) {
      a.pocket = pocket
      a.velocity.fill(0)
      a.angularVelocity.fill(0)
      events.push({ type: 'pocket', ball: a.number, pocket })
    } else if (b) {
      rackImpact(match.balls, hit, events)
    } else {
      impact(hit)
      events.push({ type: 'rail', ball: a.number, rail: edge.index, jaw: edge.jaw, position: a.position.slice() })
    }
    if (events.length > 128) throw new Error('Contact solver failed to converge')
  }
  const moving = match.balls.some(b => b.velocity.some(Boolean) || b.angularVelocity.some(Boolean))
  match.restTicks = moving ? 0 : (match.restTicks ?? 0) + 1
  if (match.restTicks === 12) events.push({ type: 'rest' })
  return events
}
