import { duelWithDecks as duel, decide } from '../../../scripts/duel.mjs'
import { battleView } from '../../../engine/battle.mjs'
import { catalog as c } from '../../../engine/catalog.mjs'
import { seatPlayer, createGame, action, view } from '../../../engine/game.mjs'
import { writeFileSync } from 'node:fs'

const scenes = {}
function battle(left, right) {
  const m = duel(left, right)
  const players = m.input.map(({ id, hero, hex }) => ({
    id,
    hero,
    hex,
    name: c.heroes[hero].name.split('·')[0],
  }))
  function pose() {
    const battle = battleView(m, 1)
    return { battle, players, me: { ...players[1], stage: 'battle' } }
  }
  return (...steps) => {
    for (const a of steps) {
      const [kind, v, name] = typeof a === 'string' ? [a] : a
      const prev = pose()
      decide(m, kind, v)
      if (name)
        scenes[name] = { prev, g: pose(), events: m.state.events.filter((e) => e.id > prev.battle.seq) }
    }
  }
}
const pass = ['equip', 1]
const main = battle(
  { hero: 4, deck: [63, 0, 88], hand: [114] },
  { deck: [19, 19, 47, 23], hand: [111], hex: [13] },
)
main(
  'flip',
  ['equip', 0, 'armor'],
  'stand',
  'flip',
  pass,
  ['attack', 0, 'ninelife'],
  'flip',
  pass,
  ['attack', 0, 'five'],
  'flip',
  pass,
  ['attack', 0, 'four'],
  ['flip', 0, 'zeus'],
  ['equip', 0, 'spear'],
  ['attack', 0, 'shock'],
  ['flip', 0, 'soldier'],
  ['stand', 0, 'second'],
  ['flip', 0, 'dog'],
  ['stand', 0, 'third'],
  ['flip', 0, 'fin'],
)
battle({ hero: 4, deck: [0, 4, 0] }, { deck: [23], hex: [0] })(
  'flip',
  'stand',
  'flip',
  ['choose', 1, 'thunder'],
  'flip',
  ['stand', 0, 'arc'],
  ['attack', 0, 'strike'],
)
battle({ hero: 4, deck: [4] }, { deck: [34, 4], hex: [13] })(
  'flip',
  'stand',
  'flip',
  ['attack', 0, 'hydra'],
  ['choose', 1, 'dive'],
  ['flip', 0, 'saved'],
)
battle({ hero: 4, deck: [80, 0, 26], hex: [28] }, { deck: [4] })(
  'flip',
  ['choose', 1, 'jump'],
  ['flip', 0, 'twins'],
)
battle({ hero: 4, deck: [93, 4] }, { deck: [23, 0], hex: [55] })(
  'flip',
  'stand',
  'flip',
  ['attack', 0, 'fire'],
  ['flip', 0, 'rest'],
)
battle({ hero: 4, deck: [61] }, { deck: [17, 4] })('flip', 'stand', ['flip', 0, 'reflect'])
battle({ hero: 1, deck: [4, 4, 4] }, { deck: [95, 0], hex: [47] })('flip', 'stand', 'flip', [
  'choose',
  1,
  'midas',
])
battle({ hero: 4, deck: [98, 0, 4], hand: [118], hex: [16, 62, 66], gold: 25 }, { deck: [28, 33, 5, 0] })(
  'flip',
  'equip',
  'stand',
  'flip',
  ['target', 0, 'kraken'],
  ['attack', 0, 'heal'],
  ['flip', 0, 'sailor'],
  'attack',
  ['flip', 0, 'beast'],
)
battle({ hero: 4, deck: [98, 4] }, { deck: [87, 0, 82] })('flip', 'stand', 'flip', ['choose', 2, 'bones'])
battle({ hero: 4, deck: [93, 4] }, { deck: [68, 14], hero: 3, hex: [30] })(
  'flip',
  'stand',
  ['flip', 0, 'stone'],
  ['attack', 0, 'snake'],
)
battle({ hero: 4, deck: [4, 0] }, { deck: [0, 4], hand: [120] })(
  'flip',
  'stand',
  'flip',
  ['equip', 0, 'achilles'],
  ['attack', 0, 'shield'],
)
battle({ hero: 4, deck: [98, 0, 4] }, { deck: [39, 112, 4, 41], hex: [69] })(
  'flip',
  'stand',
  ['flip', 0, 'forge'],
  'equip',
  ['attack', 0, 'blade'],
  ['target', 1],
  ['flip', 0, 'cyclops'],
)
let seed = 2334
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const g = createGame('100003')
for (const [i, h] of c.heroes.entries()) {
  seatPlayer(g, h.name.split('·')[0], i)
  if (i) action(g, i, { type: 'ready' })
}
const snap = (name, id = 0) => (scenes[name] = { g: view(g, id) })
snap('roster')
action(g, 0, { type: 'start' })
snap('draft')
const me = g.players[0]
const doIt = (type, opts) => action(g, 0, { type, ...opts })
doIt('draft', { i: me.options.find((i) => ![12, 20].includes(i)) })
snap('pack')
for (let i = 0; i < 6; i++) doIt('unseal', { i })
snap('unsealed')
doIt('pack', { i: 0, r: 3 })
snap('relics')
doIt('reward', { n: me.reward[0] })
snap('market')
for (const [id, s] of Object.entries(scenes))
  console.log(
    id,
    s.g.battle?.sides.map((p) => [p.field?.n, p.field?.atk, p.field?.def]),
    s.events?.map((e) => e.text).join(' / ') || s.g.me.stage,
  )
writeFileSync('work/scenes.json', JSON.stringify(scenes))
