// Sample the complete league with the game's normal shop, draft and combat bots.
import { startingPlan } from '../engine/bot-plan.mjs'
import { action, createGame, ranking, seatPlayer } from '../engine/game.mjs'
import { heroes, hex, shuffle, range, oracleLimits } from '../engine/catalog.mjs'
const count = Number(process.argv[2] ?? 500)
const rounds = range(6).map(() => ({ sides: 0, overflow: 0, left: 0, roles: 0, missed: 0, gold: 0, size: 0 }))
const conditions = { 27: [0, 0, 0, 0], 64: [0, 0, 0, 0], 72: [0, 0, 0, 0] }
function observe(p) {
  for (const [k, h] of p.history.entries()) {
    const round = rounds[k >> 1], r = h.recap
    round.sides++
    if (!h.won && h.reason === '结界爆库') {
      round.overflow++
      round.left += r.remaining
    }
    round.size += r.size
    round.roles += r.roles
    round.missed += r.unplayed
    round.gold += r.gold
    for (const n of p.hex) {
      if (!conditions[n] || k < (n === 27 ? 4 : 8)) continue
      const row = conditions[n]
      row[0]++
      row[1] += Number(n === 27 ? r.size <= oracleLimits.loopSize : n === 64 ? r.democracy : true)
      const uses = n === 27 ? Number(r.loop) : n === 64 ? r.democracyBuffs : r.cut
      row[2] += Number(uses > 0)
      row[3] += uses
    }
  }
}
let seed
Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
const stats = ({ name }) => ({ name, games: 0, win: 0, finals: 0, top4: 0, points: 0 })
const plans = new Map()
const players = heroes.map(stats),
  augments = hex.map(stats)
for (let i = 0; i < count; i++) {
  // Keep later games comparable even if an earlier match took more decisions.
  const initial = (123456 + Math.imul(0x9e3779b9, i)) >>> 0
  seed = initial
  const g = createGame('000000')
  try {
    for (const hero of shuffle(range(6))) {
      const p = seatPlayer(g, '测试' + hero, hero)
      if (p.id) action(g, p.id, { type: 'ready' })
    }
    action(g, 0, { type: 'start' })
    for (const p of g.players) action(g, p.id, { type: 'leave' })
    if (g.phase !== 'end') throw Error('未正常结束 ' + g.phase)
    for (const [place, id] of ranking(g).entries()) {
      const p = g.players[id]
      observe(p)
      const { style, size } = startingPlan(g, p)
      const name = { stack: '叠席', compact: '精简', spirit: '器灵' }[style] + ' ' + size
      if (!plans.has(name)) plans.set(name, stats({ name }))
      for (const row of [players[p.hero], plans.get(name), ...p.hex.map((n) => augments[n])]) {
        row.games++
        row.win += Number(place === 0)
        row.finals += Number(place < 2)
        row.top4 += Number(place < 4)
        row.points += p.score
      }
    }
  } catch (e) {
    console.error({ i, initial, phase: g.phase, round: g.round })
    throw e
  }
}
function report(rows) {
  const pct = (a, b) => ((100 * a) / b).toFixed(1)
  return rows.map((r) => ({
    名称: r.name,
    局数: r.games,
    均分: (r.points / r.games).toFixed(1),
    前四率: pct(r.top4, r.games),
    决赛率: pct(r.finals, r.games),
    夺冠率: pct(r.win, r.games),
  }))
}
console.table(report(players))
console.table(report([...plans.values()]))
console.table(report(augments).sort((a, b) => b.均分 - a.均分))

console.table(rounds.map((r, i) => ({
  大轮: i + 1,
  对局: r.sides / 2,
  爆库: r.overflow,
  爆库败者余牌: r.overflow ? (r.left / r.overflow).toFixed(2) : '—',
  平均出战: (r.size / r.sides).toFixed(2),
  角色登场率: (100 * (1 - r.missed / r.roles)).toFixed(1),
  开战金币: (r.gold / r.sides).toFixed(2),
})))
console.table(Object.entries(conditions).map(([n, [total, active, used, uses]]) => ({
  神谕: hex[n].name, 出战: total, 满足条件: active, 生效场次: used, 发动次数: uses,
})))
