import { createGame, seatPlayer, action, tick } from '../../engine/game.mjs'
import { replay, botChoice } from '../../engine/battle.mjs'
import { cards } from '../../engine/catalog.mjs'

export function start(a, b, seed) {
  const game = createGame('121314', 'quick')
  seatPlayer(game, '逐星者', a)
  action(game, 0, { type: 'start', fill: true, rival: b })
  const m = game.matches[0]
  m.seed = seed
  replay(m)
  return game
}
export function track(a, b, seed, quiet = false) {
  const g = start(a, b, seed),
    m = g.matches[0]
  let i = 0,
    last = 0
  let seq = []
  for (; i < 1500; i++) {
    const s = m.state,
      p = s.prompt,
      v = p ? botChoice(p, s) : -1,
      r = s.sides.map((x) => x.deck.length),
      events = s.events.filter((e) => e.id > last).map((e) => e.text)
    const row = [
      i,
      s.turn,
      p?.actor,
      p?.kind,
      p?.label,
      p?.options?.[v] ?? '—',
      r.join(','),
      s.sides
        .map((x) => (x.field ? cards[x.field.n].name + x.field.atk + '/' + x.field.def : '·'))
        .join(' vs '),
      events.join(';'),
    ]
    if (!quiet) console.log(row.join(' '))
    seq.push({
      i,
      v,
      row,
      events,
      who: p?.actor,
      kind: p?.kind,
      left: r[0],
      right: r[1],
      card: s.sides[0].field?.n,
    })
    if (!p) break
    last = s.seq
    if (p.actor === 0) action(g, 0, { type: 'move', step: i, value: v })
    else tick(g)
  }
  return seq
}
if (process.argv[1].endsWith('scout.mjs')) {
  if (process.argv.length !== 5) throw Error('Usage: node src/scout.mjs hero opponent seed')
  track(...process.argv.slice(2).map(Number))
}
