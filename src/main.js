import * as THREE from 'three'
import { createMatch } from './simulation.js'
import { addTable, addBalls } from './equipment.js'
import { step, tick } from './physics.js'
import { testShot } from './shots.js'
import { firstPerson } from './player.js'
import { strike } from './stroke.js'

const input = document.querySelector('#seed')
const params = new URLSearchParams(location.search)
const rawSeed = params.get('seed') ?? '42'
const rawGap = params.get('gap') ?? rawSeed
input.value = rawSeed
if (!/^[0-9]+$/.test(rawSeed) || !input.validity.valid || !/^[0-9]+$/.test(rawGap) || Number(rawGap) > 0xffffffff) {
  document.querySelector('#error').textContent = 'Enter a whole number from 0 to 4294967295.'
} else {
  const match = createMatch(input.valueAsNumber, Number(rawGap))
  document.querySelector('#turn').textContent = match.shooter + ' to break'
  draw(match)
}

function draw(match) {
  const canvas = document.querySelector('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 20)
  scene.add(new THREE.HemisphereLight(0xfff8ed, 0xe6b890, 1.7))
  const lamp = new THREE.DirectionalLight(0xffe6be, 2.3)
  lamp.position.set(-1, 3, 1)
  scene.add(lamp)

  addTable(scene)
  const models = addBalls(scene, match.balls)
  const room = new THREE.Group()
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8),
    new THREE.MeshStandardMaterial({ color: 0x6d4027 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.75
  room.add(floor)
  const trim = new THREE.MeshStandardMaterial({ color: 0x351d12 })
  const board = new THREE.BoxGeometry(8, 0.14, 0.065)
  for (let side = 0; side < 4; side++) {
    const baseboard = new THREE.Mesh(board, trim)
    baseboard.rotation.y = side * Math.PI / 2
    baseboard.position.set(3.96 * Math.sin(baseboard.rotation.y), -0.68, 3.96 * Math.cos(baseboard.rotation.y))
    room.add(baseboard)
  }
  const walls = new THREE.Mesh(new THREE.BoxGeometry(8, 3.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x583221, side: THREE.BackSide }))
  walls.position.y = 1.05
  room.add(walls)
  scene.add(room)
  const showPlayer = firstPerson(scene, camera, canvas, () => active, () => renderer.render(scene, camera), shoot)
  const status = document.querySelector('#turn')
  const shot = document.querySelector('select')
  const speed = document.querySelector('#speed')
  let distance = 0
  let lastRailZ
  let rails = 0
  let active = match
  let hasBroken = false
  let frame
  let lastTime
  let elapsed = 0
  let fastForward = false
  let manual = false
  const drops = new Map()
  const previous = match.balls.map(() => new THREE.Vector3())
  const rotations = match.balls.map(() => new THREE.Quaternion())
  function sync() {
    for (const [index, { mesh, contact }] of models.entries()) {
      const ball = active.balls[index]
      mesh.visible = Boolean(ball)
      contact.visible = Boolean(ball) && ball.pocket === null
      if (!ball) continue
      const blur = mesh.material.userData.blur
      if (blur) blur.value = Math.min(2.5, Math.hypot(...ball.angularVelocity) / 24)
      mesh.position.fromArray(ball.position)
      mesh.quaternion.fromArray(ball.orientation)
      if (active !== match && active.restTicks < 12 && ball.pocket === null) {
        mesh.position.lerp(previous[index], 1 - elapsed / tick)
        mesh.quaternion.slerp(rotations[index], 1 - elapsed / tick)
      }
      contact.position.x = mesh.position.x
      contact.position.z = mesh.position.z
      if (ball.pocket !== null) {
        const time = drops.get(index)
        mesh.position.y -= 4.905 * time * time
        mesh.visible = time < 0.14
      }
    }
  }

  function animate(now) {
    if (manual && !document.body.classList.contains('playing')) {
      lastTime = now
      frame = requestAnimationFrame(animate)
      return
    }
    elapsed += fastForward ? 1 : Math.min((now - lastTime) / 1000, 0.1)
    lastTime = now
    while (elapsed >= tick) {
      elapsed -= tick
      for (const [index, ball] of active.balls.entries()) {
        previous[index].fromArray(ball.position)
        rotations[index].fromArray(ball.orientation)
      }
      for (const event of active.restTicks === 12 ? [] : step(active)) {
        if (!manual && event.type === 'rail' && event.ball === 0 && shot.value === 'Rail test') {
          distance += Math.abs(event.position[2] - lastRailZ)
          lastRailZ = event.position[2]
          rails++
        }
        if (event.type === 'pocket') drops.set(active.balls.findIndex(b => b.number === event.ball), 0)
      }
      for (const [index, time] of drops) drops.set(index, time + tick)
    }
    sync()
    renderer.render(scene, camera)
    if (active.restTicks >= 12 && [...drops.values()].every(time => time >= 0.14)) {
      const travel = distance + Math.abs(active.balls[0].position[2] - lastRailZ)
      status.textContent = !manual && shot.value === 'Rail test'
        ? travel.toFixed(2) + ' m · ' + rails + (rails === 1 ? ' rail hit' : ' rail hits')
        : drops.size ? 'Pocketed ' + drops.size : 'At rest'
      if (import.meta.env.DEV) window.lastShot = active
      return
    }
    frame = requestAnimationFrame(animate)
  }

  function reset() {
    cancelAnimationFrame(frame)
    manual = false
    fastForward = false
    drops.clear()
    active = match
    status.textContent = match.shooter + ' to break'
    sync()
    render()
  }
  document.querySelector('#reset').onclick = reset
  document.addEventListener('keydown', event => {
    if (event.code === 'KeyF' && active !== match && active.restTicks !== 12) fastForward = true
  })
  shot.onchange = () => {
    reset()
    speed.value = shot.value === 'Break' ? 6 : shot.value === 'Rail test' ? 8 : 2
  }
  function shoot(pose, offset, speed, lateral) {
    const next = structuredClone(active)
    const event = strike(next, pose, offset, speed, lateral)
    if (!event) return
    active = next
    manual = true
    hasBroken = true
    startMotion()
    return event
  }

  function startMotion() {
    cancelAnimationFrame(frame)
    fastForward = false
    for (const [index, ball] of active.balls.entries()) {
      previous[index].fromArray(ball.position)
      rotations[index].fromArray(ball.orientation)
    }
    if (import.meta.env.DEV) window.lastShot = null
    elapsed = 0
    lastTime = performance.now()
    frame = requestAnimationFrame(animate)
  }
  document.querySelector('#shoot').onclick = () => {
    if (!speed.reportValidity()) return
    if (shot.value === 'Break') {
      if (hasBroken) {
        const gapSeed = (match.gapSeed + 1 + Math.floor(Math.random() * 0xffffffff)) >>> 0
        match = createMatch(match.seed, gapSeed)
        params.set('seed', match.seed)
        params.set('gap', gapSeed)
        history.replaceState(null, '', '?' + params)
      }
      hasBroken = true
    }
    reset()
    distance = rails = 0
    active = testShot(match.seed, shot.value, speed.valueAsNumber, match.gapSeed)
    lastRailZ = active.balls[0].position[2]
    status.textContent = shot.value + ' · F to fast-forward'
    if (view !== 'Overhead') views[1].click()
    startMotion()
  }
  const views = document.querySelectorAll('nav button')
  let view = 'Standing'
  for (const button of views) {
    button.onclick = () => {
      view = button.textContent
      for (const item of views) item.setAttribute('aria-pressed', item === button)
      render()
    }
  }

  function render() {
    const { clientWidth, clientHeight } = canvas
    renderer.setSize(clientWidth, clientHeight, false)
    camera.aspect = clientWidth / clientHeight
    camera.up.set(0, 1, 0)
    room.visible = view === 'Standing'
    showPlayer(room.visible)
    camera.fov = room.visible ? 64 : 38
    if (view === 'Overhead') {
      camera.position.set(0, 3.4, 0)
      camera.up.set(1, 0, 0)
      camera.lookAt(0, 0, 0)
      camera.zoom = Math.min(1.17, camera.aspect * 0.74)
    } else if (view === 'Rack') {
      camera.position.set(0, 0.57, -0.73)
      camera.lookAt(0, 0, -0.73)
      camera.zoom = Math.min(1.18, camera.aspect * 1.1)
    } else {
      camera.zoom = Math.min(1, camera.aspect)
    }
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  render()
  new ResizeObserver(render).observe(canvas)
  if (import.meta.env.DEV) window.initialMatch = match
}

