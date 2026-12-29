import * as THREE from 'three'
import { table } from './table.js'
import { stance, standing, walk } from './stance.js'
import { beginStroke, moveStroke } from './stroke.js'

const clamp = (x, low, high) => Math.min(high, Math.max(low, x))
const eyeHeight = 0.88

function cueRig() {
  const cue = new THREE.Group()
  const maple = new THREE.MeshStandardMaterial({ color: 0xe9ae63, roughness: 0.36 })
  const walnut = new THREE.MeshStandardMaterial({ color: 0x713a20 })
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a04b, metalness: 0.35 })
  function segment(start, end, a, b, material) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(b, a, end - start, 24), material)
    mesh.rotation.x = Math.PI / 2
    mesh.position.z = (start + end) / 2
    cue.add(mesh)
  }
  segment(0, 0.006, 0.006, 0.006, new THREE.MeshStandardMaterial({ color: 0x416b89 }))
  segment(0.006, 0.03, 0.006, 0.0065, new THREE.MeshStandardMaterial({ color: 0xfff4dc }))
  segment(0.03, 0.74, 0.0065, 0.011, maple)
  segment(0.74, 0.75, 0.011, 0.011, brass)
  segment(0.75, 1.47, 0.011, 0.016, walnut)
  return cue
}

function bridgeRig() {
  const hand = new THREE.Group()
  const skin = new THREE.MeshStandardMaterial({ color: 0xe6a275 })
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x656166 })
  const sphere = new THREE.SphereGeometry(1, 24, 16)
  function oval(x, y, z, w, h, length, material = skin) {
    const mesh = new THREE.Mesh(sphere, material)
    mesh.scale.set(w, h, length)
    mesh.position.set(x, y, z)
    hand.add(mesh)
    return mesh
  }
  oval(-0.05, 0.023, 0.015, 0.046, 0.022, 0.06)
  for (let i = 0; i < 4; i++) {
    const finger = oval(-0.082 + i * 0.021, 0.012, -0.05, 0.011, 0.012, 0.052)
    finger.rotation.y = 0.42 - 0.21 * i
  }
  oval(-0.01, 0.032, 0.005, 0.015, 0.016, 0.036).rotation.y = -0.7
  oval(-0.066, 0.038, 0.09, 0.037, 0.033, 0.048)
  const arm = oval(-0.13, 0.09, 0.26, 0.052, 0.052, 0.19, sleeve)
  arm.rotation.set(-0.3, -0.35, 0)
  return hand
}

function mechanicalBridge() {
  const rest = new THREE.Group()
  const metal = new THREE.MeshStandardMaterial({ color: 0xd6a658, metalness: 0.5 })
  for (const sign of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.07, 0.012), metal)
    foot.position.set(sign * 0.023, -0.021, 0)
    foot.rotation.z = sign * 0.73
    rest.add(foot)
  }
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x6b3219 }))
  handle.rotation.x = Math.PI / 2
  handle.position.set(-0.045, -0.026, 0.7)
  rest.add(handle)
  return rest
}

export function firstPerson(scene, camera, canvas, getMatch, redraw, shoot) {
  const player = standing()
  const keys = new Set()
  const cue = cueRig()
  const hand = bridgeRig()
  const rest = mechanicalBridge()
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.008, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xd6a658, metalness: 0.5 }))
  rest.add(crossbar)
  const line = new THREE.Group()
  line.add(hand, rest)
  scene.add(line, cue)
  const start = new THREE.Vector3()
  const end = new THREE.Vector3()
  const upright = new THREE.Quaternion()
  const lowered = new THREE.Quaternion()
  let pose
  let down = false
  let progress = 0
  let aim = 0
  let elevation = 0
  let pitch = 0
  let frame
  let time
  const hint = document.querySelector('#hint')
  const spin = document.querySelector('#spin')
  const marker = document.querySelector('#marker')
  let offset = [0, 0]
  let stroke
  let follow = 0
  let impact
  let audio

  function contactSound(miscue) {
    if (!audio) return
    const now = audio.currentTime
    const tone = audio.createOscillator()
    const gain = audio.createGain()
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(miscue ? 1900 : 950, now)
    tone.frequency.exponentialRampToValueAtTime(miscue ? 350 : 220, now + 0.035)
    gain.gain.setValueAtTime(0.15, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055)
    tone.connect(gain).connect(audio.destination)
    tone.start(now)
    tone.stop(now + 0.06)
  }

  function update() {
    const t = progress * progress * (3 - 2 * progress)
    start.set(player.x, eyeHeight, player.z)
    upright.setFromEuler(new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ'))
    camera.position.copy(start)
    camera.quaternion.copy(upright)
    cue.position.set(0.27, 0.24, -0.53).applyQuaternion(upright).add(start)
    cue.quaternion.copy(upright).multiply(new THREE.Quaternion().setFromEuler(
      new THREE.Euler(1.49, 0.12, 0)))
    hand.visible = rest.visible = false
    if (!t || !pose) return
    const { x, z, yaw, angle, bridge, mechanical, onRail, tip } = pose
    const radius = table.diameter / 2
    line.position.set(x, 0, z)
    line.rotation.y = yaw
    const [side, top] = offset
    const lateral = stroke?.lateral ?? (follow ? impact.lateral : 0)
    const contact = radius * Math.sqrt(1 - side * side - top * top)
    const height = radius + Math.tan(angle) * bridge + radius * top / Math.cos(angle)
    const base = onRail ? 0.052 : 0
    hand.visible = !mechanical
    rest.visible = mechanical
    hand.scale.y = (height - base) / 0.049
    hand.position.set(side * radius, base + (1 - t) * 0.22, bridge)
    rest.position.set(side * radius, height + (1 - t) * 0.22, bridge)
    rest.scale.y = (height - base) / 0.05
    crossbar.visible = Boolean(pose.pocket)
    crossbar.position.y = -0.05
    crossbar.scale.y = 1 / rest.scale.y
    const eye = 0.59
    end.set(x + Math.sin(yaw) * eye, 0.16 + Math.tan(angle) * eye, z + Math.cos(yaw) * eye)
    lowered.setFromEuler(new THREE.Euler(-0.17 - angle + pitch, yaw, 0, 'YXZ'))
    camera.position.lerp(end, t)
    camera.quaternion.slerp(lowered, t)
    const travel = stroke ? contact + stroke.pull : follow
      ? contact - Math.min(0.045, (1 - follow) * 0.35) : contact + tip - radius
    const back = travel * Math.cos(angle) - radius * top * Math.sin(angle)
    const sideways = radius * side + lateral * (bridge - back)
    end.set(x + Math.sin(yaw) * back + Math.cos(yaw) * sideways,
      radius + travel * Math.sin(angle) + radius * top * Math.cos(angle),
      z + Math.cos(yaw) * back - Math.sin(yaw) * sideways)
    cue.position.lerp(end, t)
    cue.quaternion.slerp(lowered.setFromEuler(new THREE.Euler(-angle, yaw - lateral, 0, 'YXZ')), t)
  }

  function animate(now) {
    const dt = Math.min(0.05, (now - time) / 1000)
    time = now
    if (follow) {
      follow = keys.has('KeyF') ? 0 : Math.max(0, follow - dt)
      if (!follow) {
        down = false
        controls()
      }
    }
    if (!progress && !down) {
      const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'))
      const right = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
      walk(player, forward, right, dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.55 : 1.65))
    }
    progress = clamp(progress + (down ? 1 : -1) * dt / 0.62, 0, 1)
    update()
    redraw()
    frame = requestAnimationFrame(animate)
  }

  function adjust(nextAim, nextElevation) {
    const next = stance(player, getMatch().balls, nextAim, nextElevation)
    if (!next) return
    pose = next
    aim = nextAim
    elevation = nextElevation
  }

  let dragging = false
  const locked = () => document.pointerLockElement === canvas
  const playing = () => locked() || dragging
  function controls() {
    hint.textContent = down ? 'Hold left · Pull back, then push forward · Right for spin · E to stand'
      : 'Move mouse to look · WASD to walk · E to get down · Esc to pause'
  }
  function toggle() {
    if (!down) {
      const match = getMatch()
      if (match.balls[0].pocket !== null) {
        hint.textContent = 'Cue ball pocketed · Esc, then Reset to rack again'
        return
      }
      if (match.balls.some(ball => ball.velocity.some(Boolean) || ball.angularVelocity.some(Boolean))) {
        hint.textContent = 'Wait for the balls to settle'
        return
      }
      pose = stance(player, match.balls)
      if (!pose) {
        hint.textContent = 'Move closer and face the cue ball with a clear line'
        return
      }
      aim = elevation = pitch = 0
      offset = [0, 0]
    }
    down = !down
    controls()
  }

  function fallback() {
    if (!cue.visible || playing()) return
    dragging = true
    updateInput()
  }
  canvas.addEventListener('click', event => {
    if (event.pointerType !== 'mouse' || !cue.visible || playing()) return
    if (!canvas.requestPointerLock) return fallback()
    canvas.requestPointerLock()?.catch(fallback)
  })
  document.addEventListener('pointerlockerror', fallback)
  document.addEventListener('pointerlockchange', updateInput)
  function updateInput() {
    cancelAnimationFrame(frame)
    keys.clear()
    stroke = undefined
    spin.hidden = true
    document.body.classList.toggle('playing', playing())
    if (playing()) {
      time = performance.now()
      frame = requestAnimationFrame(animate)
      controls()
    } else {
      hint.textContent = 'Click the table to resume'
    }
  }
  function pause() {
    if (locked()) document.exitPointerLock()
    if (dragging) {
      dragging = false
      updateInput()
    }
  }
  document.addEventListener('keydown', event => {
    if (!playing()) return
    if (event.code === 'Escape') return pause()
    keys.add(event.code)
    if (event.code === 'KeyE' && !event.repeat && !stroke && spin.hidden && !follow) toggle()
  })
  document.addEventListener('keyup', event => keys.delete(event.code))
  window.addEventListener('blur', () => {
    keys.clear()
    pause()
  })
  canvas.addEventListener('contextmenu', event => {
    if (playing()) event.preventDefault()
  })
  canvas.addEventListener('mousedown', event => {
    if (!playing() || !down || progress !== 1 || follow || stroke || !spin.hidden) return
    if (event.button === 0) {
      if (window.AudioContext) {
        audio ??= new AudioContext()
        if (audio.state === 'suspended') audio.resume()
      }
      stroke = beginStroke(event.timeStamp)
      hint.textContent = 'Pull back, then push forward · Release to cancel'
    } else if (event.button === 2) {
      spin.hidden = false
      marker.style.left = 50 + offset[0] * 50 + '%'
      marker.style.top = 50 - offset[1] * 50 + '%'
      hint.textContent = 'Move to choose contact · Release right button to confirm'
    }
  })
  document.addEventListener('mouseup', event => {
    if (!playing() || follow) return
    if (event.button === 0 && stroke) stroke = undefined
    else if (event.button === 2 && !spin.hidden) spin.hidden = true
    else return
    controls()
  })
  document.addEventListener('mousemove', event => {
    if (!playing() || follow) return
    if (!spin.hidden) {
      const scale = 2 / spin.clientWidth
      const x = offset[0] + event.movementX * scale
      const y = offset[1] - event.movementY * scale
      const limit = Math.max(1, Math.hypot(x, y) / 0.86)
      offset = [x / limit, y / limit]
      marker.style.left = 50 + offset[0] * 50 + '%'
      marker.style.top = 50 - offset[1] * 50 + '%'
      return
    }
    if (stroke) {
      const speed = moveStroke(stroke, event.movementX, event.movementY, event.timeStamp)
      if (speed === null) return
      impact = shoot(pose, offset, speed, stroke.lateral)
      stroke = undefined
      if (!impact) return
      follow = 1
      contactSound(impact.type === 'miscue')
      hint.textContent = impact.type === 'miscue' ? 'Miscue · F to fast-forward' : 'F to fast-forward'
      return
    }
    if (down) {
      adjust(clamp(aim - event.movementX * 0.00045, -0.12, 0.12), elevation)
      pitch = clamp(pitch - event.movementY * 0.0006, -0.11, 0.11)
    } else if (!progress) {
      player.yaw -= event.movementX * 0.0025
      player.pitch = clamp(player.pitch - event.movementY * 0.0025, -1.42, 1.42)
    }
  })
  canvas.addEventListener('wheel', event => {
    if (!playing() || !down || stroke || !spin.hidden || follow) return
    event.preventDefault()
    adjust(aim, clamp(elevation - Math.sign(event.deltaY) * 0.015, 0, 0.3))
  }, { passive: false })
  if (import.meta.env.DEV) window.cameraState = () => ({ position: camera.position.toArray(), progress, pose, offset, stroke, impact })
  return function show(enabled) {
    cue.visible = line.visible = enabled
    hint.hidden = !enabled
    if (enabled) update()
    else {
      down = false
      progress = 0
      follow = 0
      stroke = undefined
      spin.hidden = true
      pause()
    }
  }
}
