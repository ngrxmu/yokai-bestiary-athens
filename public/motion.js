import { preferences, motionEnabled } from './fx.js'
import { battleSpeed, impactMs, lungeMs } from './combat-timing.js'

// Preserve the two visible cards long enough to animate the impact even
// when the server has already moved the loser out of the arena.
export function beforeImpact() {
  const saved = {}
  for (const side of ['own', 'other']) {
    const face = document.querySelector('.fighter.' + side + ' .inplay .card')
    if (face) saved[side] = { node: face.cloneNode(true), bounds: face.getBoundingClientRect() }
  }
  return saved
}
function ghost(snapshot) {
  const { node, bounds } = snapshot
  const copy = node.cloneNode(true)
  copy.classList.remove('flipped')
  copy.classList.add('afterimage')
  copy.tabIndex = -1
  copy.setAttribute('aria-hidden', 'true')
  Object.assign(copy.style, {
    left: bounds.x + 'px',
    top: bounds.y + 'px',
    width: bounds.width + 'px',
    height: bounds.height + 'px',
  })
  document.querySelector('#effects').append(copy)
  return copy
}
function animate(el, keyframes, ms, delay = 0, easing = 'cubic-bezier(.23,.63,.33,1)') {
  const animation = el.animate(keyframes, {
    duration: ms,
    easing,
    delay,
    fill: 'both',
  })
  animation.onfinish = () => el.remove()
}
function scatter(snapshot, tempo, delay) {
  const { bounds } = snapshot
  for (let k = 0; k < 12; k++) {
    const x = ((k % 3) * 100) / 3,
      y = Math.floor(k / 3) * 25
    const corners = [
      [x, y],
      [x + 34, y],
      [x + 34, y + 26],
      [x, y + 26],
    ]
    for (const triangle of [
      [0, 1, 3],
      [3, 1, 2],
    ]) {
      const el = ghost(snapshot)
      el.style.clipPath =
        'polygon(' + triangle.map((i) => corners[i][0] + '% ' + corners[i][1] + '%').join(',') + ')'
      el.style.transformOrigin = x + 17 + '% ' + (y + 13) + '%'
      const dx = (x / 100 - 0.33 + (Math.random() - 0.5) * 0.43) * bounds.width * 1.7
      const dy = (Math.random() * 0.7 + 0.25) * bounds.height
      animate(
        el,
        [
          { transform: 'none', filter: 'brightness(1.2)' },
          {
            transform: 'translate(' + dx * 0.2 + 'px,-14px)',
            filter: 'brightness(3.2) sepia(1)',
            offset: 0.19,
          },
          {
            opacity: 0,
            transform:
              'translate(' + dx + 'px,' + dy + 'px) rotate(' + (Math.random() * 150 - 75) + 'deg) scale(.45)',
            filter: 'brightness(.6) sepia(1)',
          },
        ],
        (530 + Math.random() * 300) * tempo,
        delay,
      )
    }
  }
}
export function combatMotion(events, id, old) {
  if (!motionEnabled() || !events.length || !document.querySelector('.arena')) return
  const tempo = battleSpeed(preferences.battleSpeed).motion
  const attack = events.find((e) => e.fx === 'attack')
  const impact = attack ? impactMs * tempo : 0
  const kill = events.find((e) => e.fx === 'kill')
  const block = events.find((e) => e.fx === 'block')
  const enter = events.find((e) => e.fx === 'enter')
  const side = (actor) => (actor === id ? 'own' : 'other')
  const opposite = (n) => (n === 'own' ? 'other' : 'own')
  const field = (n) => document.querySelector('.fighter.' + n + ' .inplay .card')
  if (enter) {
    const n = side(enter.actor),
      el = field(n)
    const pile = document.querySelector('.fighter.' + n + ' .pile > :first-child')
    if (el && pile) {
      const a = pile.getBoundingClientRect(),
        b = el.parentElement.getBoundingClientRect()
      const dx = a.x + a.width / 2 - b.x - b.width / 2,
        dy = a.y + a.height / 2 - b.y - b.height / 2
      el.classList.remove('flipped')
      el.animate(
        [
          {
            transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.68) rotateY(100deg)',
            filter: 'brightness(2.4)',
          },
          {
            transform: 'translateY(-16px) scale(1.1) rotateY(12deg)',
            filter: 'brightness(1.55) drop-shadow(0 0 18px #ffd071)',
            offset: 0.68,
          },
          { transform: 'none', filter: 'none' },
        ],
        { duration: 630 * tempo, easing: 'cubic-bezier(.25,.72,.34,1)' },
      )
    }
  }
  if (!attack && !kill && !block) return
  const from = attack ? side(attack.actor) : kill ? side(kill.actor) : opposite(side(block.actor))
  const to = opposite(from),
    def = old[to],
    att = old[from]
  if (attack && att && def) {
    const delta = def.bounds.x - att.bounds.x
    const el = ghost(att)
    el.style.zIndex = 4
    const live = field(from)
    const duration = lungeMs * tempo
    if (live) live.animate([{ opacity: 0 }, { opacity: 0, offset: 0.93 }, { opacity: 1 }], duration)
    animate(
      el,
      [
        { transform: 'none', easing: 'ease-out' },
        {
          transform: 'translateX(' + -delta * 0.08 + 'px) rotate(' + Math.sign(delta) * -9 + 'deg)',
          easing: 'ease-in',
          offset: 0.14,
        },
        {
          transform:
            'translateX(' + delta * 0.75 + 'px) rotate(' + Math.sign(delta) * 14 + 'deg) scale(1.12)',
          filter: 'brightness(1.9)',
          easing: 'ease-out',
          offset: impactMs / lungeMs,
        },
        {
          transform:
            'translateX(' + delta * 0.73 + 'px) rotate(' + Math.sign(delta) * 10 + 'deg) scale(1.08)',
          filter: 'brightness(1.36)',
          offset: 0.48,
        },
        { transform: 'none', filter: 'brightness(1)' },
      ],
      duration,
      0,
      'linear',
    )
  }
  if (kill && def) scatter(def, tempo, impact)
  if (block && def) {
    const live = field(to)
    live?.animate(
      [
        { filter: 'none' },
        {
          filter: 'brightness(1.75) drop-shadow(0 0 30px #67dbff)',
          transform: 'scale(.94)',
          offset: impactMs / 720,
        },
        { filter: 'none', transform: 'none' },
      ],
      720 * tempo,
    )
    if (att && !field(from)) {
      const el = ghost(att)
      animate(
        el,
        [
          { opacity: 0 },
          { opacity: 0, offset: 0.54 },
          { opacity: 0.9, transform: 'scale(1)', offset: 0.56 },
          { opacity: 0, transform: 'translateY(65%) scale(.4) rotate(-18deg)' },
        ],
        890 * tempo,
      )
    }
  }
}
