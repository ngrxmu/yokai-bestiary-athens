// The log is authoritative. Cues never change game state, wait for a choice,
// or recalculate damage. A packet retains its own target even after a KO.
const hues = {
  bolt: '#89beff',
  tide: '#48edff',
  fire: '#ff8939',
  bloom: '#79ffb0',
  stone: '#d3cca2',
  soul: '#c497ff',
  guard: '#76ddff',
  sun: '#ffd773',
  steel: '#ffc482',
  wound: '#ff6243',
  void: '#e690ff',
}
export function school(e) {
  const label = e.source || e.text
  if (e.healed) return 'bloom'
  if (e.hit === 0 || e.fx === 'block') return 'guard'
  if (e.fx === 'burn' || /焚毁|日珥|火神|阿波罗|熔断|薪火/.test(label)) return 'fire'
  if (/天雷|电弧|雷荷|雷霆|宙斯|拉冬|侍女|狮鹫|雷鸣/.test(label)) return 'bolt'
  if (/逆流|潮汐|潜航|波塞冬|海皇|鱼雷/.test(label)) return 'tide'
  if (/复苏|回复|月影箭|金羊毛|丰收|宁芙/.test(label)) return 'bloom'
  if (/石化|巨人|塔罗斯|重装|盖亚/.test(label)) return 'stone'
  if (/摆渡|冥|骨炮|斩杀|死神|沉默/.test(label)) return 'soul'
  if (e.fx === 'bond' || /重塑|拟态|归手/.test(label)) return 'void'
  if (e.hit > 0 || e.fx === 'kill') return 'wound'
  if (e.fx === 'attack' || e.fx === 'pierce') return 'steel'
  return 'sun'
}
export function impactPlan(events, ids) {
  const cues = []
  const other = (id) => ids.find((x) => x !== id)
  let beat = 0
  const slots = new Map()
  const action = events.find((e) => e.fx === 'attack')
  const struck = events.some((e) => e.hit != null)
  for (const e of events) {
    let target = e.actor,
      kind = school(e),
      label = '',
      weight = 1
    if (e.hit != null) {
      label = e.hit ? '−' + e.hit : '抵挡'
      weight = Math.min(1.65, 0.85 + e.hit * 0.09)
      if (e.combat && e.hit) kind = action && school(action) === 'stone' ? 'stone' : 'steel'
    } else if (e.healed) label = '+' + e.healed
    else if (e.fx === 'burn' || e.fx === 'pierce') target = other(e.actor)
    else if (e.fx === 'kill') {
      if (struck) continue
      if (/击破 · |斩杀/.test(e.text)) target = other(e.actor)
      weight = 1.4
    } else if (e.fx === 'block') {
      if (struck) continue
    } else if (e.fx === 'enter') weight = 0.86
    else if (e.fx === 'equip' || e.fx === 'bond' || e.fx === 'mute') weight = 1.14
    else if (e.fx === 'relay' || (e.fx === 'leave' && kind === 'soul')) {
      if (cues.some((c) => c.kind === kind && c.target === target && !c.label)) continue
    } else continue
    if (target == null) continue
    const index = slots.get(target) || 0
    if (label) slots.set(target, index + 1)
    const delay = label ? Math.min(680, beat++ * 102) : 0
    cues.push({ kind, target, color: hues[kind], label, weight, delay, index, seed: e.id ?? 0 })
  }
  // A long move can contain dozens of reactions. Keep damage and heals ahead of scenery.
  return cues.sort((a, b) => Number(!a.label) - Number(!b.label)).slice(0, 10)
}

const tau = Math.PI * 2
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)]
const mix = (a, b, t) => a + (b - a) * t
function paths(seed) {
  let v = seed + 148
  const rand = () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296
  return Array.from({ length: 54 }, (_, i) => [(i / 54) * tau, rand(), rand(), rand()])
}
function paint(c, burst, t) {
  const { color, kind, x, y, size, particles } = burst
  const u = 1 - (1 - t) ** 3,
    fade = (1 - t) ** 1.5
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = fade
  c.lineCap = 'round'
  function line(points, width = 1, tone = color) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.lineWidth = width
    c.strokeStyle = tone
    c.stroke()
  }
  function arc(r, start, end, width = 1, tone = color) {
    c.beginPath()
    c.arc(0, 0, r, start, end)
    c.lineWidth = width
    c.strokeStyle = tone
    c.stroke()
  }
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 135)
  gradient.addColorStop(0, color + 'cc')
  gradient.addColorStop(0.35, color + '60')
  gradient.addColorStop(1, color + '00')
  c.fillStyle = gradient
  c.fillRect(-135, -135, 270, 270)
  if (kind === 'bolt') {
    // Forked, discontinuous lightning. A new branch pattern at each pulse.
    c.globalAlpha = fade * (0.66 + 0.34 * Math.cos(t * 35))
    for (const side of [-1, 1]) {
      const path = [[0, 0]]
      for (let i = 1; i < 20; i++) {
        const [, a, b] = particles[(i + Math.floor(t * 15) + 21 + side * 14) % 54]
        const px = side * (16 * i + 45 * a - 23)
        const py = -i * 28 + b * 14
        path.push([px, py])
        if (i % 4 === 1)
          line(
            [
              [px, py],
              [px - 26 * side, py - 22],
              [px - 12 * side, py - 42],
              [px - 60 * side, py - 86],
            ],
            1.6,
          )
      }
      line(path, 13, color + '45')
      line(path, 5)
      line(path, 2, 'white')
    }
  } else if (kind === 'tide') {
    c.save()
    c.scale(1, 0.56)
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7 + 5 * t
      const path = Array.from({ length: 38 }, (_, j) =>
        polar((28 + j * 3.8) * (1.36 - u * 0.5), a + j * 0.049),
      )
      line(path, 11, color + '40')
      line(path, 2)
      line(path.slice(21), 1.2, '#f8ffff')
    }
    c.restore()
  } else if (kind === 'steel' || kind === 'wound') {
    c.rotate(-0.54)
    c.scale(1, 0.095)
    arc(222 * u + 0.1, 2.8, 6.7, 25, color + '72')
    arc(221 * u + 0.1, 2.6, 6.4, 8, '#fffdda')
    c.scale(1, 1 / 0.095)
    line(
      [
        [-170 * u, 0],
        [190 * u, 0],
      ],
      3,
      'white',
    )
  } else if (kind === 'guard' || kind === 'stone') {
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6
      const hex = Array.from({ length: 7 }, (_, j) => polar(60 + 43 * u, (tau * j) / 6 + t * 0.18))
      line([hex[i], hex[i + 1]], 5, color + '67')
      line([hex[i], hex[i + 1]], 1.6, '#fff2de')
      line([hex[i], polar(42, a + 0.48), polar(14, a + 0.1)], 1.5)
    }
  } else {
    // Concentric zodiac with counter-rotating etched ticks and stars.
    c.rotate((kind === 'soul' ? -1 : 1) * t * 1.8)
    const r = 60 + 74 * u
    for (const radius of [r * 0.64, r - 8, r, r + 5]) arc(radius, 0, tau, 1.1)
    for (let i = 0; i < 48; i++) {
      const a = (i * tau) / 48
      line([polar(r + 5, a), polar(r + (i % 4 ? 9 : 19), a)], i % 4 ? 0.7 : 1.8)
      if (i % 6 === 0) {
        line([polar(r - 8, a), polar(r * 0.64, a + 0.77), polar(r - 8, a + 1.57)], 1.4)
        arc(r * 0.84, a + 0.07, a + 0.64, 2)
      }
    }
  }
  c.globalAlpha = fade
  for (const [a, b, d, e] of particles) {
    const r = (45 + 174 * b) * u + 20
    const spin = a + (kind === 'soul' || kind === 'tide' ? u * 1.6 : 0)
    let [px, py] = polar(r, spin)
    if (kind === 'fire' || kind === 'bloom' || kind === 'soul') {
      py = (d - 0.45) * 159 - u * (74 + 120 * b)
      px = (b - 0.5) * 206 + Math.sin(a + 7 * t) * 18
    }
    if (kind === 'stone') py += 90 * t * t
    const len = (2 + e * 14) * (1 - t)
    if (kind === 'fire' || kind === 'bloom') {
      line(
        [
          [px, py],
          [px + len * 0.3, py - len * (kind === 'fire' ? 3 : 1)],
        ],
        2 + d * 3,
        color + 'ac',
      )
      line(
        [
          [px, py],
          [px, py - len],
        ],
        1.4,
        '#fff9d1',
      )
    } else {
      const dx = len * Math.cos(spin),
        dy = len * Math.sin(spin)
      line(
        [
          [px, py],
          [px + dx, py + dy],
        ],
        1 + e * 1.7,
        e > 0.57 ? '#fff6db' : color,
      )
      if (d > 0.78)
        line(
          [
            [px - dy * 0.45, py + dx * 0.45],
            [px + dy * 0.45, py - dx * 0.45],
          ],
          1.25,
        )
    }
  }
  c.restore()
}
export function impactCanvas(host) {
  const layer = document.createElement('canvas')
  layer.className = 'impact-canvas'
  const ctx = layer.getContext('2d')
  let active = [],
    frame = 0
  function draw(now) {
    frame = 0
    if (!layer.isConnected) {
      active = []
      return
    }
    const density = Math.min(2, devicePixelRatio, 2200 / innerWidth)
    const width = Math.round(innerWidth * density),
      height = Math.round(innerHeight * density)
    if (layer.width !== width || layer.height !== height) {
      layer.width = width
      layer.height = height
    }
    ctx.setTransform(density, 0, 0, density, 0, 0)
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    active = active.filter((b) => {
      const t = (now - b.start) / b.duration
      if (t >= 0 && t < 1) paint(ctx, b, t)
      return t < 1
    })
    if (active.length) frame = requestAnimationFrame(draw)
    else layer.remove()
  }
  return {
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
      active = []
      layer.remove()
    },
    launch(cues, impact, tempo) {
      if (!cues.length || !ctx) return
      if (!layer.isConnected) host.append(layer)
      const now = performance.now()
      for (const cue of cues) {
        const el = document.querySelector('.inplay[data-field="' + cue.target + '"]')
        if (!el) continue
        const rect = el.getBoundingClientRect()
        const x = rect.left + rect.width * 0.5,
          y = rect.top + rect.height * 0.46
        const delay = impact + cue.delay * tempo
        const size = Math.min(1.5, rect.width / 166) * cue.weight
        active.push({
          ...cue,
          x,
          y,
          size,
          particles: paths(cue.seed),
          start: now + delay,
          duration: 740 * tempo,
        })
        if (!cue.label) continue
        const label = document.createElement('span')
        label.className = 'damage-float'
        label.textContent = cue.label
        label.style.cssText =
          'left:' +
          (x + ((cue.index % 3) - 1) * rect.width * 0.19) +
          'px;top:' +
          y +
          'px;color:' +
          (cue.label.startsWith('−') ? '#ffb078' : cue.color)
        host.append(label)
        label.animate(
          [
            { opacity: 0, transform: 'translate(-50%,-20%) scale(.4)' },
            { opacity: 1, transform: 'translate(-50%,-74%) scale(1.28)', offset: 0.14 },
            { opacity: 1, transform: 'translate(-50%,-93%) scale(.98)', offset: 0.38 },
            { opacity: 1, transform: 'translate(-50%,-125%)', offset: 0.65 },
            { opacity: 0, transform: 'translate(-50%,-190%) scale(.78)' },
          ],
          { delay, duration: 820 * tempo, fill: 'both' },
        ).onfinish = () => label.remove()
      }
      active = active.slice(-15)
      if (!frame) frame = requestAnimationFrame(draw)
    },
  }
}
