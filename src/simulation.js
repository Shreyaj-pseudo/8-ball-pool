import { table } from './table.js'
export { table }

// Mulberry32 keeps rack generation independent of the browser and clock.
function randomSource(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(values, random) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = values[i]
    values[i] = values[j]
    values[j] = swap
  }
  return values
}

function ball(number, x, z) {
  return {
    number,
    position: [x, table.diameter / 2, z],
    orientation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2],
    velocity: [0, 0, 0],
    angularVelocity: [0, 0, 0],
    pocket: null
  }
}

export function createMatch(seed, gapSeed = seed) {
  if ([seed, gapSeed].some(value => !Number.isInteger(value) || value < 0 || value > 0xffffffff)) {
    throw new RangeError('Seed must be an unsigned 32-bit integer')
  }
  const random = randomSource(seed)
  const solids = shuffle([1, 2, 3, 4, 5, 6, 7], random)
  const stripes = shuffle([9, 10, 11, 12, 13, 14, 15], random)
  const corners = shuffle([solids.pop(), stripes.pop()], random)
  const rack = shuffle([...solids, ...stripes], random)
  rack.splice(4, 0, 8)
  rack.splice(10, 0, corners[0])
  rack.push(corners[1])

  // The origin is the centre of the cloth. Positive Z points toward the breaker.
  const balls = [ball(0, 0, table.length * 0.3)]
  const spacing = table.diameter
  for (let row = 0; row < 5; row++) {
    const z = -table.length / 4 - row * spacing * Math.sqrt(3) / 2
    for (let column = 0; column <= row; column++) {
      balls.push(ball(rack.shift(), (column - row / 2) * spacing, z))
    }
  }
  // A hand-racked triangle has tiny gaps. Keep the apex on the foot spot.
  const gapRandom = gapSeed === seed ? random : randomSource(gapSeed)
  for (const { position } of balls.slice(2)) {
    position[0] += (gapRandom() - 0.5) * 0.0004
    position[2] += (gapRandom() - 0.5) * 0.0004
  }
  for (let pass = 0; pass < 240; pass++) {
    let moved = false
    for (let i = 1; i < balls.length; i++) {
      const a = balls[i].position
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j].position
        const dx = b[0] - a[0]
        const dz = b[2] - a[2]
        const distance = Math.hypot(dx, dz)
        if (distance >= spacing - 1e-13) continue
        const shift = (spacing - distance + 1e-12) / distance
        const share = i === 1 ? 0 : 0.5
        a[0] -= dx * shift * share
        a[2] -= dz * shift * share
        b[0] += dx * shift * (1 - share)
        b[2] += dz * shift * (1 - share)
        moved = true
      }
    }
    if (!moved) break
  }
  return {
    seed, gapSeed, balls, shooter: 'Ethan', groups: null, phase: 'break',
    placement: 'behind-head-string', calledPocket: null
  }
}
