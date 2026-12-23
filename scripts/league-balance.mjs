// Sample the complete league with the game's normal shop, draft and combat bots.
import { action, createGame, ranking, seatPlayer } from '../engine/game.mjs'
import { heroes, hex, shuffle, range } from '../engine/catalog.mjs'
const count = Number(process.argv[2] ?? 500)
let seed
Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
const stats = ({ name }) => ({ name, games: 0, win: 0, finals: 0, top4: 0, points: 0 })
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
      for (const row of [players[p.hero], ...p.hex.map((n) => augments[n])]) {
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
console.table(report(augments).sort((a, b) => b.均分 - a.均分))
