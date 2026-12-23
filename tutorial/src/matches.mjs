import { duelWithDecks as duel, decide } from '../../scripts/duel.mjs'
import { battleView } from '../../engine/battle.mjs'
import { catalog as c } from '../../engine/catalog.mjs'
import { seatPlayer, createGame, action, view } from '../../engine/game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'

mkdirSync('work', { recursive: true })
const scenes = {}
function battle(left, right) {
  const m = duel({ hero: 4, contract: false, ...left }, { hero: 3, contract: false, ...right })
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

battle({ deck: [31] }, { deck: [23] })(
  'flip',
  ['stand', 0, 'first'],
  ['flip', 0, 'last'],
  ['attack', 0, 'pierce'],
  ['flip', 0, 'empty'],
)
battle({ deck: [4, 0] }, { deck: [0, 4, 15] })(
  ['flip', 0, 'guard'],
  ['stand', 0, 'turn'],
  ['flip', 0, 'attack'],
  ['attack', 0, 'hit'],
  'flip',
  ['target', 1, 'equal'],
  ['attack', 0, 'takeover'],
)
battle({ deck: [4, 14] }, { deck: [39, 14, 0, 8] })(
  'flip',
  'stand',
  ['flip', 0, 'miss'],
  ['peek', 0, 'confirm'],
)
battle({ deck: [63, 1] }, { deck: [39, 116, 14, 0] })(
  'flip',
  'stand',
  ['flip', 0, 'found'],
  ['peek', 0, 'fetch'],
  ['target', 2, 'equip'],
)
battle({ deck: [4, 14, 8] }, { deck: [23, 0], hex: [0] })(
  'flip',
  'stand',
  ['flip', 0, 'choose'],
  ['choose', 2, 'thunder'],
)
battle({ deck: [63, 0] }, { deck: [68, 0] })('flip', 'stand', ['flip', 0, 'stone'])
battle({ deck: [98, 0, 4], hex: [16] }, { deck: [28, 33, 5, 0] })(
  'flip',
  'stand',
  ['flip', 0, 'siren'],
  ['target', 1, 'dive'],
  'attack',
  ['flip', 0, 'rise'],
  'attack',
  ['flip', 0, 'beast'],
)
battle({ deck: [63] }, { deck: [36, 13, 0], hand: [107] })(
  'flip',
  'stand',
  'flip',
  ['equip', 0, 'wear'],
  ['attack', 0, 'spent'],
  ['flip', 0, 'charge'],
)
battle({ deck: [98] }, { deck: [25, 28, 31, 32, 0] })(
  'flip',
  'stand',
  'flip',
  'attack',
  'flip',
  ['target', 0, 'shell'],
  'attack',
  'flip',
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
