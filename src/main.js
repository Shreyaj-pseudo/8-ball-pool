import * as THREE from 'three'
import { createMatch } from './simulation.js'
import { addTable, addBalls } from './equipment.js'
import { step, tick } from './physics.js'
import { testShot } from './shots.js'

const input = document.querySelector('#seed')
const rawSeed = new URLSearchParams(location.search).get('seed') ?? '42'
input.value = rawSeed
if (!/^[0-9]+$/.test(rawSeed) || !input.validity.valid) {
  document.querySelector('#error').textContent = 'Enter a whole number from 0 to 4294967295.'
} else {
  const match = createMatch(input.valueAsNumber)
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
  const status = document.querySelector('#turn')
  const shot = document.querySelector('select')
  let active = match
  let frame
  let lastTime
  let elapsed = 0
  const drops = new Map()
  const previous = match.balls.map(() => new THREE.Vector3())
  const rotations = match.balls.map(() => new THREE.Quaternion())
  function sync() {
    for (const [index, { mesh, contact }] of models.entries()) {
      const ball = active.balls[index]
      mesh.visible = Boolean(ball)
      contact.visible = Boolean(ball) && ball.pocket === null
      if (!ball) continue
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
    elapsed += Math.min((now - lastTime) / 1000, 0.1)
    lastTime = now
    while (elapsed >= tick) {
      elapsed -= tick
      for (const [index, ball] of active.balls.entries()) {
        previous[index].fromArray(ball.position)
        rotations[index].fromArray(ball.orientation)
      }
      for (const event of active.restTicks === 12 ? [] : step(active)) {
        if (event.type === 'pocket') drops.set(active.balls.findIndex(b => b.number === event.ball), 0)
      }
      for (const [index, time] of drops) drops.set(index, time + tick)
    }
    sync()
    renderer.render(scene, camera)
    if (active.restTicks >= 12 && [...drops.values()].every(time => time >= 0.14)) {
      status.textContent = drops.size ? 'Pocketed ' + drops.size : 'At rest'
      if (import.meta.env.DEV) window.lastShot = active
      return
    }
    frame = requestAnimationFrame(animate)
  }

  function reset() {
    cancelAnimationFrame(frame)
    drops.clear()
    active = match
    status.textContent = match.shooter + ' to break'
    sync()
    renderer.render(scene, camera)
  }
  document.querySelector('#reset').onclick = reset
  shot.onchange = reset
  document.querySelector('#shoot').onclick = () => {
    reset()
    active = testShot(match.seed, shot.value)
    for (const [index, ball] of active.balls.entries()) {
      previous[index].fromArray(ball.position)
      rotations[index].fromArray(ball.orientation)
    }
    status.textContent = shot.value + ' in motion'
    if (view === 'Rack') views[1].click()
    elapsed = 0
    lastTime = performance.now()
    frame = requestAnimationFrame(animate)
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
      camera.position.set(2.3, 1.65, 1.35)
      camera.lookAt(0, -0.31, 0)
      camera.zoom = Math.min(0.8, camera.aspect * 0.63)
    }
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  render()
  new ResizeObserver(render).observe(canvas)
  if (import.meta.env.DEV) window.initialMatch = match
}

