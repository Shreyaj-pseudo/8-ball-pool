export const table = {
  length: 2.54,
  width: 1.27,
  diameter: 0.05715,
  mass: 0.170,
  noseHeight: 0.0363,
  railWidth: 0.15,
  cornerMouth: 0.1143,
  sideMouth: 0.127
}

const halfWidth = table.width / 2
const halfLength = table.length / 2
const cornerGap = table.cornerMouth / Math.SQRT2 - 0.006
const sideGap = table.sideMouth / 2 - 0.006
const radius = table.diameter / 2
export const pockets = []
export const cushions = []

// Coordinates on a rail run along its nose and outward from the cloth.
function cushion(nx, nz, start, end, sidePocket) {
  const offset = nx ? halfWidth : halfLength
  const depth = 0.051
  const corner = 1 / Math.tan(38 * Math.PI / 180)
  const side = 1 / Math.tan(76 * Math.PI / 180)
  const point = (u, v) => [nx * (offset + v) + nz * u, nz * (offset + v) - nx * u]
  const left = sidePocket === 'left' ? side : corner
  const right = sidePocket === 'right' ? side : corner
  const leftDepth = sidePocket === 'left' ? depth : 0.033
  const rightDepth = sidePocket === 'right' ? depth : 0.033
  const nose = [point(start - left * leftDepth, leftDepth)]
  // Sample the rounded jaw tips once for both rendering and clearance.
  for (const [u, sign, flare] of [[start, 1, left], [end, -1, right]]) {
    const arc = []
    for (let i = 0; i <= 6; i++) {
      const t = i / 6
      arc.push(point(u + sign * 0.006 * ((1 - t) ** 2 - t ** 2 * flare), 0.006 * t ** 2))
    }
    nose.push(...(sign === 1 ? arc.reverse() : arc))
  }
  nose.push(point(end + right * rightDepth, rightDepth))
  cushions.push({ nose, nx, nz, start, end, point, depth })
}

for (const sign of [-1, 1]) {
  cushion(0, sign, -halfWidth + cornerGap, halfWidth - cornerGap)
  cushion(sign, 0, -halfLength + cornerGap, -sideGap, 'right')
  cushion(sign, 0, sideGap, halfLength - cornerGap, 'left')
  pockets.push({ x: sign * (halfWidth + 0.062), z: 0, radius: 0.068, mouth: table.sideMouth })
  for (const end of [-1, 1]) {
    pockets.push({
      x: sign * (halfWidth + 0.044), z: end * (halfLength + 0.044),
      radius: 0.079, mouth: table.cornerMouth
    })
  }
}

export function canPlace(x, z, balls, behindHeadString = false) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false
  if (Math.abs(x) > halfWidth - radius || Math.abs(z) > halfLength - radius) return false
  if (behindHeadString && z < halfLength / 2) return false
  if (pockets.some(p => Math.hypot(x - p.x, z - p.z) < p.radius + radius)) return false
  return balls.every(b => b.number === 0 || b.pocket !== null ||
    Math.hypot(x - b.position[0], z - b.position[2]) >= table.diameter)
}
