import * as THREE from 'three'
import { table, pockets, cushions } from './table.js'

function texture(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

const colors = ['#fff6de', '#ffbf0a', '#2058cc', '#d92020', '#692889',
  '#ff7413', '#138449', '#85252b', '#17151a']

function ballMaterial(number) {
  const color = colors[number > 8 ? number - 8 : number]
  const map = texture(512, 256, ctx => {
    ctx.fillStyle = number > 8 ? colors[0] : color
    ctx.fillRect(0, 0, 512, 256)
    if (!number) return
    ctx.fillStyle = color
    ctx.fillRect(0, 85, 512, 86)
    for (const x of [128, 384]) {
      ctx.fillStyle = colors[0]
      ctx.beginPath()
      ctx.arc(x, 128, 32, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#171416'
      ctx.font = 'bold 42px Arial'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(number, x, 130, 53)
      if (number === 6 || number === 9) ctx.fillRect(x - 10, 148, 20, 3)
    }
  })
  const material = new THREE.MeshPhysicalMaterial({ map, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.14 })
  if (number) {
    // Filter the markings during fast rotation to reduce flicker between frames.
    const blur = { value: 0 }
    material.userData.blur = blur
    material.onBeforeCompile = shader => {
      shader.uniforms.rotationBlur = blur
      shader.fragmentShader = 'uniform float rotationBlur;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>',
        'diffuseColor *= texture2D(map, vMapUv, rotationBlur);'
      )
    }
  }
  return material
}

export function addBalls(scene, balls) {
  const sphere = new THREE.SphereGeometry(table.diameter / 2, 48, 32)
  const shadow = new THREE.PlaneGeometry(0.1, 0.1)
  const shade = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: texture(64, 64, ctx => {
      const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
      gradient.addColorStop(0, '#000d08ee')
      gradient.addColorStop(0.5, '#000d0866')
      gradient.addColorStop(1, '#000d0800')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 64, 64)
    })
  })
  return balls.map(ball => {
    const mesh = new THREE.Mesh(sphere, ballMaterial(ball.number))
    mesh.position.fromArray(ball.position)
    mesh.quaternion.fromArray(ball.orientation)
    const contact = new THREE.Mesh(shadow, shade)
    contact.position.set(mesh.position.x, 0.0001, mesh.position.z)
    contact.rotation.x = -Math.PI / 2
    scene.add(contact, mesh)
    return { mesh, contact }
  })
}

function frameShape(inset, rounding) {
  const x = table.width / 2 + inset
  const z = table.length / 2 + inset
  const shape = new THREE.Shape()
  shape.moveTo(-x + rounding, -z)
  for (const [a, b] of [[x, -z], [x, z], [-x, z], [-x, -z]]) {
    const dx = Math.sign(a) * rounding
    const dz = Math.sign(b) * rounding
    const horizontal = a * b < 0
    shape.lineTo(horizontal ? a - dx : a, horizontal ? b : b - dz)
    shape.quadraticCurveTo(a, b, horizontal ? a : a - dx, horizontal ? b - dz : b)
  }
  for (const pocket of pockets) {
    const hole = new THREE.Path()
    hole.absarc(pocket.x, -pocket.z, pocket.radius, 0, Math.PI * 2)
    shape.holes.push(hole)
  }
  return shape
}

function slab(scene, shape, material, bottom, height, bevel = 0) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel, bevelEnabled: bevel > 0,
    bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 32
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = bottom + bevel
  scene.add(mesh)
  return mesh
}

function cushionMesh(rail, material) {
  const { nose, depth } = rail
  const vertices = []
  const indices = []
  const top = new THREE.Shape()
  for (const [i, [x, z]] of nose.entries()) {
    const prev = nose[Math.max(0, i - 1)]
    const next = nose[Math.min(nose.length - 1, i + 1)]
    const length = Math.hypot(next[0] - prev[0], next[1] - prev[1])
    const dx = (prev[1] - next[1]) / length
    const dz = (next[0] - prev[0]) / length
    const lip = 0.009
    vertices.push(x + dx * lip, 0, z + dz * lip, x, table.noseHeight, z,
      x + dx * lip, 0.049, z + dz * lip)
    if (i === 0) top.moveTo(x + dx * lip, -z - dz * lip)
    else top.lineTo(x + dx * lip, -z - dz * lip)
    if (!i) continue
    for (let j = 0; j < 2; j++) {
      const a = (i - 1) * 3 + j
      indices.push(a, a + 1, a + 3, a + 3, a + 1, a + 4)
    }
  }
  for (const u of [rail.end - 0.025, rail.start + 0.025]) {
    const [x, z] = rail.point(u, depth)
    top.lineTo(x, -z)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const face = new THREE.Mesh(geometry, material)
  const surface = new THREE.Mesh(new THREE.ShapeGeometry(top), material)
  surface.rotation.x = -Math.PI / 2
  surface.position.y = 0.049
  face.add(surface)
  return face
}

export function addTable(scene) {
  const { width, length, railWidth } = table
  const leather = new THREE.MeshStandardMaterial({ color: 0x382219, roughness: 0.48 })
  const grain = texture(1024, 256, ctx => {
    ctx.fillStyle = '#90451f'
    ctx.fillRect(0, 0, 1024, 256)
    for (let y = 0; y < 256; y++) {
      ctx.strokeStyle = y % 3 ? '#44220e22' : '#ffb35730'
      ctx.beginPath()
      for (let x = 0; x <= 1024; x += 8) {
        ctx.lineTo(x, y + 3 * Math.sin(x / 63 + y / 19) + Math.sin(x / 28 + y / 5))
      }
      ctx.stroke()
    }
  })
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.repeat.set(0.6, 1.8)
  const wood = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.4 })
  const felt = new THREE.MeshStandardMaterial({ color: 0x08743e, side: THREE.DoubleSide })
  const cloth = texture(512, 1024, ctx => {
    const light = ctx.createRadialGradient(256, 512, 40, 256, 512, 570)
    light.addColorStop(0, '#16894c')
    light.addColorStop(1, '#04502c')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 512, 1024)
    const pixels = ctx.getImageData(0, 0, 512, 1024)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const grain = Math.random() * 14 - 7
      for (let j = 0; j < 3; j++) pixels.data[i + j] += grain
    }
    ctx.putImageData(pixels, 0, 0)
  })
  cloth.repeat.set(1 / (width + 2 * railWidth), 1 / (length + 2 * railWidth))
  cloth.offset.set(0.5, 0.5)
  const bed = frameShape(railWidth, 0.085)
  slab(scene, bed, wood, -0.19, 0.185, 0.006)
  slab(scene, bed, new THREE.MeshStandardMaterial({ map: cloth }), -0.005, 0.005)
  const diamond = new THREE.MeshStandardMaterial({ color: 0xffe6ac })
  for (const rail of cushions) {
    scene.add(cushionMesh(rail, felt))
    const { start, end, point, depth } = rail
    const left = start + 0.025
    const right = end - 0.025
    const top = new THREE.Shape()
    const points = [[left, depth], [right, depth], [right, railWidth], [left, railWidth]]
    top.setFromPoints(points.map(([u, v]) => {
      const [x, z] = point(u, v)
      return new THREE.Vector2(x, -z)
    }))
    const railMesh = slab(scene, top, wood, 0, 0.051, 0.003)
    if (rail.nx) {
      const uv = railMesh.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
    }
    const spacing = width / 4
    for (let i = -3; i <= 3; i++) {
      const u = i * spacing
      if (u <= start || u >= end) continue
      const [x, z] = point(u, 0.1)
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.001, 0.015), diamond)
      mark.rotation.y = Math.PI / 4
      mark.position.set(x, 0.051, z)
      scene.add(mark)
    }
  }
  for (const { x, z, radius } of pockets) {
    const lining = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.002, radius - 0.002, 0.06, 64),
      new THREE.MeshBasicMaterial({ color: 0x100b09 }))
    lining.position.set(x, -0.031, z)
    const cap = new THREE.Shape()
    const outer = railWidth - (Math.abs(x) - width / 2)
    const gap = (z === 0 ? table.sideMouth / 2 : table.cornerMouth / Math.SQRT2) + 0.019
    const half = z === 0 ? gap : (gap + 0.051) / Math.SQRT2
    const angle = Math.atan2(-Math.sign(z), Math.sign(x))
    const edge = z === 0 ? outer : Math.SQRT2 * outer
    const front = z === 0 ? -0.011 : -0.062
    const cut = Math.acos(front / radius)
    cap.absarc(0, 0, radius, cut, -cut, true)
    const inner = z === 0 ? front : (0.051 - gap - 0.088) / Math.SQRT2
    cap.lineTo(inner, -half)
    if (z === 0) {
      cap.lineTo(edge, -half)
      cap.lineTo(edge, half)
    } else {
      const outerEnd = (railWidth - gap - 0.088) / Math.SQRT2
      const outerHalf = (railWidth + gap) / Math.SQRT2
      cap.lineTo(outerEnd, -outerHalf)
      cap.lineTo(edge - 0.05, -0.05)
      cap.quadraticCurveTo(edge, 0, edge - 0.05, 0.05)
      cap.lineTo(outerEnd, outerHalf)
    }
    cap.lineTo(inner, half)
    const rim = slab(scene, cap, leather, 0, 0.052, 0.002)
    rim.rotation.order = 'YXZ'
    rim.rotation.y = angle
    rim.position.x = x
    rim.position.z = z
    scene.add(lining)
  }
  const profile = [[0.085, 0], [0.09, 0.045], [0.065, 0.075], [0.055, 0.21],
    [0.08, 0.32], [0.08, 0.36], [0.065, 0.38], [0.085, 0.41], [0.085, 0.56]]
  const leg = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 32)
  for (const x of [-0.61, 0.61]) {
    for (const z of [-1.16, 1.16]) {
      const mesh = new THREE.Mesh(leg, wood)
      mesh.position.set(x, -0.75, z)
      scene.add(mesh)
    }
  }
}
