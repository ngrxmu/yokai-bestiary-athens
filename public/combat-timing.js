// The speed is local to this viewer. It never delays a move or a server update.
export const battleSpeeds = {
  fast: { label: '快速', motion: 1, read: 0.6 },
  normal: { label: '标准', motion: 1.4, read: 1 },
  slow: { label: '慢速', motion: 1.8, read: 1.45 },
}

export function battleSpeed(key) {
  return Object.hasOwn(battleSpeeds, key) ? battleSpeeds[key] : battleSpeeds.normal
}

// At 1×, the strike lands 180 ms into the 490 ms lunge. Sound, particles,
// defense and card fragments use this same instant at every playback speed.
export const impactMs = 180
export const lungeMs = 490

const mainEffects = new Set(['kill', 'block', 'enter', 'equip', 'bond', 'pierce', 'dice'])

export function battleNotice(events, speed) {
  const focus = events.find((e) => mainEffects.has(e.fx)) || events[0]
  const headline = { ...focus, count: 1 }
  const lines = [headline]
  for (const e of events) {
    if (e === focus || ['attack', 'leave', 'end'].includes(e.fx)) continue
    // Coalesce identical skill triggers, but never combine two players' effects
    // or two separate dice rolls that happened to land on the same value.
    const same = e.fx !== 'dice' && lines.find((x) => x.actor === e.actor && x.fx === e.fx && x.text === e.text)
    if (same) same.count++
    else lines.push({ ...e, count: 1 })
  }
  const length = lines.reduce((sum, line) => sum + line.text.length, 0)
  const reading = Math.min(5000, 3300 + 300 * (lines.length - 1) + 20 * Math.max(0, length - 18))
  return { headline, details: lines.slice(1), duration: Math.round(reading * speed.read) }
}
