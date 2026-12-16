import { esc, icon } from './ui.js'
import { battleNotice, battleSpeed, impactMs } from './combat-timing.js'
export const preferences = Object.assign(
  { sound: true, music: true, fx: true, volume: 40, battleSpeed: 'normal' },
  JSON.parse(localStorage.athensSettings || '{}'),
)
const canvas = document.querySelector('#dust'),
  ctx = canvas.getContext('2d')
const stars = Array.from({ length: 75 }, () => Array.from({ length: 5 }, () => Math.random()))
let sparks = [],
  last = 0
function draw(t) {
  requestAnimationFrame(draw)
  if (document.hidden || t - last < (sparks.length ? 14 : 33)) return
  last = t
  if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
    canvas.width = innerWidth
    canvas.height = innerHeight
  }
  const w = canvas.width,
    h = canvas.height
  ctx.clearRect(0, 0, w, h)
  if (!preferences.fx) return
  for (const [a, b, c, d, e] of stars) {
    const x = w * a + 14 * Math.cos(c * 20 + t / 4600),
      y = h * (1 - ((b + (t / 80000) * (0.4 + d)) % 1))
    const alpha = (1 + Math.sin(e * 60 + t / 1400)) * 0.37
    ctx.fillStyle = 'rgba(255,213,124,' + alpha + ')'
    ctx.beginPath()
    ctx.arc(x, y, c * 1.4 + 0.45, 0, Math.PI * 2)
    ctx.fill()
  }
  sparks = sparks.filter((s) => {
    const age = (t - s.start) / s.lifetime
    if (age >= 1) return false
    if (age < 0) return true
    const x = s.x + s.dx * age,
      y = s.y + s.dy * age + age * age * 135
    ctx.globalAlpha = 1 - age
    ctx.fillStyle = s.color
    ctx.fillRect(x, y, s.size, s.size * 1.5)
    ctx.globalAlpha = 1
    return true
  })
}
requestAnimationFrame(draw)
let ac,
  master,
  idx = 0
function note(freq, seconds, gain = 0.06, start = 0, type = 'sine', end = freq) {
  if (!ac || !preferences.sound) return
  const o = ac.createOscillator(),
    v = ac.createGain(),
    t = ac.currentTime + start
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(end, t + seconds)
  v.gain.setValueAtTime(0, t)
  v.gain.linearRampToValueAtTime(gain, t + 0.012)
  v.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  o.connect(v).connect(master)
  o.start(t)
  o.stop(t + seconds)
}
function score() {
  if (!preferences.music || document.hidden) return
  const bass = [110, 87.31, 130.81, 98][Math.floor(idx / 8) % 4]
  if (idx % 8 === 0) {
    note(bass, 7, 0.055)
    note(bass * 1.5, 6, 0.029, 0.4)
  }
  const pitch = [2, 3, 4, 6, 5, 3, 4, 0, 2, 4, 6, 8, 5, 0, 4, 3][idx % 16]
  if (pitch) {
    note(bass * pitch, 3, 0.033)
    note(bass * pitch * 2.003, 1.7, 0.009)
  }
  idx++
}
export function audio() {
  try {
    if (!ac) {
      ac = new AudioContext()
      master = ac.createGain()
      master.connect(ac.destination)
      setInterval(score, 780)
    }
    if (ac.state === 'suspended') ac.resume()
    master.gain.value = preferences.sound ? preferences.volume / 65 : 0
    note(760, 0.15, 0.045)
    note(1140, 0.2, 0.015, 0.035)
  } catch {}
}
export function savePreferences() {
  localStorage.athensSettings = JSON.stringify(preferences)
  document.body.classList.toggle('still', !preferences.fx)
  if (!preferences.fx) clearEffects()
  if (master) master.gain.value = preferences.sound ? preferences.volume / 65 : 0
}

const host = document.querySelector('#effects')
const feed = document.createElement('div')
feed.className = 'effect-feed'
const waiting = []

export function clearEffects() {
  sparks = []
  waiting.length = 0
  feed.replaceChildren()
  host.replaceChildren()
}

// Keep text between the fighters on desktop. On a narrow screen use the top
// of the arena, leaving the stats and decision buttons unobstructed.
export function positionEffects() {
  if (!feed.childElementCount && !waiting.length) return
  const scene = document.querySelector('.arena')
  if (!scene) return clearEffects()
  const rect = scene.getBoundingClientRect()
  const [left, right] = scene.querySelectorAll('.inplay')
  const space = right.getBoundingClientRect().left - left.getBoundingClientRect().right - 24
  const narrow = space < 270
  feed.classList.toggle('compact', narrow)
  feed.style.width = (narrow ? 450 : Math.floor(space)) + 'px'
  feed.style.top = (narrow ? rect.top + 3 : rect.top + rect.height / 2) + 'px'
  const limit = narrow ? rect.height * 0.5 : rect.height - 20
  // Reading time starts when the group actually fits on screen. Resizing
  // to a smaller viewport can temporarily move the newest group back in line.
  while (feed.childElementCount > 1 && feed.offsetHeight > limit)
    waiting.unshift(feed.removeChild(feed.lastElementChild))
  while (waiting.length) {
    const previous = feed.lastElementChild
    previous?.classList.add('prior')
    const next = waiting[0]
    feed.append(next)
    if (previous && feed.offsetHeight > limit) {
      next.remove()
      break
    }
    waiting.shift()
  }
}
window.addEventListener('resize', positionEffects)
window.addEventListener('scroll', positionEffects, { passive: true })

function announce({ headline, details, duration }, id, color) {
  const card = document.createElement('div')
  card.className = 'burst ' + headline.fx
  card.style.setProperty('--fx', color)
  card.style.animationDuration = duration + 'ms'
  const side = (e) => e.actor === id ? '我方' : '对方'
  const text = (e) => esc(e.text) + (e.count > 1 ? ' ×' + e.count : '')
  card.innerHTML = `<strong><b>${side(headline)}</b>${text(headline)}</strong>` +
    details.map((e) => '<small>' + (e.actor === headline.actor ? '' : side(e) + ' · ') + text(e) + '</small>').join('')
  card.addEventListener('animationend', () => {
    card.remove()
    positionEffects()
  })
  if (!feed.isConnected) host.append(feed)
  // Do not replay a long backlog from earlier moves after rapid input.
  // All events, including superseded groups, remain in the battle log.
  if (waiting.length >= 3) waiting.shift()
  waiting.push(card)
  positionEffects()
}

export function fx(events, id) {
  // The verdict has a permanent place in the command area. A standalone
  // end event must not displace the preceding strike or play a second hit.
  if (!events.length || events.every((e) => e.fx === 'end')) return
  const speed = battleSpeed(preferences.battleSpeed)
  const notice = battleNotice(events, speed)
  const action = events.find((e) => e.fx === 'attack')
  const focus = notice.headline
  const block = focus.fx === 'block'
  const color = block ? '#9ce6ff' : focus.fx === 'kill' ? '#ff9350' : '#ffdb88'
  const impact = action ? impactMs * speed.motion / 1000 : 0
  if (action) {
    note(220, 0.34, 0.28, 0.04, 'triangle', 32)
    note(80, 0.6, 0.38, impact, 'sine', 26)
  }
  if (focus.fx === 'enter' || focus.fx === 'equip') {
    note(330, 0.55, 0.08)
    note(660, 0.8, 0.07, 0.09)
  }
  if (block) {
    note(880, 0.7, 0.08, impact)
    note(1320, 0.7, 0.05, impact + 0.02)
  }
  if (focus.fx === 'kill') {
    note(96, 1, 0.26, impact, 'triangle', 22)
    note(184, 0.52, 0.16, impact, 'sine', 80)
  }
  if (!preferences.fx) return
  const scene = document.querySelector('.arena')
  if (!scene) return
  if (action) {
    scene.style.animationDelay = impact + 's'
    scene.classList.add('quake')
  }
  const rect = scene.getBoundingClientRect()
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2
  const target = document
    .querySelector('.fighter.' + (focus.actor === id ? 'own' : 'other') + ' .inplay')
    ?.getBoundingClientRect()
  const dx = target ? target.x + target.width / 2 : x
  const start = performance.now() + impact * 1000
  sparks.push(...Array.from({ length: action ? 110 : 45 }, () => ({
    x: action ? x : dx,
    y,
    color,
    start,
    lifetime: 880 * speed.motion,
    size: 1 + Math.random() * 3,
    dx: (Math.random() - 0.5) * 520,
    dy: (Math.random() - 0.65) * 500,
  })))
  // New effects must not destroy a previous impact or its still-readable text.
  const wave = document.createElement('div')
  wave.className = 'effect-wave'
  wave.style.cssText = `--fx:${color};--tempo:${speed.motion};--target:${dx - x}px;left:${x}px;top:${y}px`
  wave.innerHTML = `${action ? '<i class="slash"></i>' : ''}<i class="shock"></i>${block ? icon('shield', 106) : ''}`
  wave.querySelector('.shock').addEventListener('animationend', () => wave.remove())
  host.append(wave)
  announce(notice, id, color)
}

export async function finishPlayback() {
  // When the player has moved faster than the text queue, give the last
  // exchange the available space. Earlier groups remain in the log.
  if (waiting.length) {
    feed.replaceChildren(waiting.at(-1))
    waiting.length = 0
  }
  // Capture finite card motion and notices only. The foil and deck glows
  // loop forever. Cancellation (e.g. disabling effects) also completes a wait.
  const animations = [host, document.querySelector('.arena')]
    .flatMap((el) => el?.getAnimations?.({ subtree: true }) || [])
    .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
  const read = battleSpeed(preferences.battleSpeed).read
  const verdict = new Promise((resolve) => setTimeout(resolve, 1600 * read))
  await Promise.allSettled([verdict, ...animations.map((a) => a.finished)])
}
