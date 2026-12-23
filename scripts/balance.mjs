// Play both seat orders with identical seeds for comparable balance checks.
import { quickDecks, equipQuickDeck } from '../engine/quick.mjs'
import { heroes, range } from '../engine/catalog.mjs'
import { battleFinished, replay } from '../engine/battle.mjs'
const samples = Number(process.argv[2] || 100)
const offset = Number(process.argv[3] || 0)
const decks = quickDecks.map((build, hero) => {
  const p = { hero, gear: [{ n: heroes[hero].relic, spirit: false }] }
  equipQuickDeck(p)
  return {
    hero,
    contract: false,
    hex: p.hex,
    gold: p.gold,
    hand: p.gear.filter((g) => !g.spirit).map((g) => g.n),
    deck: p.deck.concat(p.gear.filter((g) => g.spirit).map((g) => g.n)),
  }
})
const ids = range(decks.length)
const wins = ids.map(() => ids.map(() => 0))
const outcomes = {}
let count = 0,
  turns = 0
for (const i of ids)
  for (const j of ids)
    if (i !== j) {
      const input = [
        { ...decks[i], id: 0 },
        { ...decks[j], id: 1 },
      ]
      for (let k = 0; k < samples; k++) {
        const seed = Math.imul(0x9e3779b9, offset + k + 1) >>> 0
        const m = { input, seed, moves: [] }
        try {
          const b = replay(m, true)
          if (!battleFinished(b)) throw Error('对局未正常结束')
          wins[b.winner ? j : i][b.winner ? i : j]++
          outcomes[b.reason] = (outcomes[b.reason] || 0) + 1
          turns += b.turn
          count++
        } catch (e) {
          console.error({ i, j, seed })
          throw e
        }
      }
    }
console.table(
  wins.map((row, i) => ({
    流派: quickDecks[i].name,
    张数: decks[i].deck.length,
    ...Object.fromEntries(
      row.map((n, j) => [quickDecks[j].name.slice(0, 2), i === j ? '—' : ((50 * n) / samples).toFixed(1)]),
    ),
    胜率: ((50 * row.reduce((a, b) => a + b)) / samples / (ids.length - 1)).toFixed(1),
  })),
)
console.log({ count, turns: turns / count, outcomes })
