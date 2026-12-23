import { duelWithDecks as duel, decide } from '../../scripts/duel.mjs'
import { botChoice, battleView, replay, submit } from '../../engine/battle.mjs'
import { catalog as c } from '../../engine/catalog.mjs'
import { botPrepare } from '../../engine/market.mjs'
import { seatPlayer, createGame, action, view, tick } from '../../engine/game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'

mkdirSync('work/v5.0.0', { recursive: true })
const scenes = {}
// Complete snapshots, including changes to player gear and the supply queue.
const snapshot = (g, id = 0) => ({ g: structuredClone(view(g, id)) })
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
      if (name==='pierce') {
        scenes.exhausted = { g: { battle: battleView(m,0), players, me:{...players[0],stage:'battle'} } }
      }
      if (name)
        scenes[name] = { prev, g: pose(), events: m.state.events.filter((e) => e.id > prev.battle.seq) }
    }
  }
}

const roll = duel({ deck: [4, 0] }, { deck: [0, 4, 15] })
roll.moves = []
replay(roll)
while (roll.state.prompt.kind === 'roll') {
  const id = roll.state.prompt.actor
  scenes.dice = { g: { battle: battleView(roll, id), players: gPlayers(), me: { ...gPlayers()[id], stage: 'battle' } } }
  decide(roll, 'roll')
}
function gPlayers() {
  return [4, 3].map((hero, id) => ({ id, hero, hex: [], name: c.heroes[hero].name.split('·')[0] }))
}
const picker = roll.state.prompt.actor
scenes.firstPick = { g: { battle: battleView(roll, picker), players:gPlayers(), me:{ ...gPlayers()[picker], stage:'battle' } } }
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
  ['flip', 0, 'swap'],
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
battle({ deck: [98, 0, 4], hex: [16, 62, 66], gold: 25, hand:[118] },
  { deck: [81, 48, 55], hand: [102,122], hero:2 })(
  'flip', 'equip', 'stand', 'flip', ['equip', 2], 'attack',
  ['flip', 0, 'nymph'], ['target', 0, 'ferry'], ['target', 0, 'rebirth'],
)
battle({ deck: [98, 0, 4], hex: [16, 62, 66], gold:25, hand:[118] },
  { deck: [45, 41, 77, 39], hand:[115,120], hero:5 })(
  'flip','equip','stand','flip',['equip',2],'attack',['flip',0,'forge'],['target',0],['equip',1],
  'attack',['flip',0,'moon'],['target',1,'imitate'],['target',0,'secondForge'],
)
let seed = 2334
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const g = createGame('100003')
for (const [i, h] of c.heroes.entries()) {
  seatPlayer(g, h.name.split('·')[0], i)
  if (i) action(g, i, { type: 'ready' })
}
const snap = (name, id = 0) => (scenes[name] = snapshot(g, id))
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
const offer = me.shop.findIndex(x => x && g.stock[x.n])
doIt('buy', {i:offer, n:me.shop[offer].n})
snap('bought')

// Follow an actual six-seat schedule from the perspective of a finalist.
// Decisions use the built-in shop and battle bots. No outcome is assigned.
function league(s) {
  seed = s
  const t = createGame('100006', 'solo')
  const p = seatPlayer(t, '旅行者', 0)
  const saved = {}
  const save = name => saved[name] ??= snapshot(t)
  const play = a => action(t, 0, a)
  play({type:'start',fill:true})
  for (let i=0;i<12000 && t.phase!=='end';i++) {
    if (p.stage === 'spectator') return
    if (t.phase === 'prep') {
      if (t.playoff === 'shop') save('lock')
      if (t.round===4 && t.sub===2) {
        save('late')
        // Demonstrate the fourth shop on a fork, without changing the tournament.
        const previous=seed
        for (let attempt=0;attempt<64 && !saved.guarantee;attempt++) {
          seed=301+attempt
          const copy=structuredClone(t), trader=copy.players[0]
          for (let j=0;j<7 && trader.gold>=2;j++) {
            const before=trader.miss
            action(copy,0,{type:'refresh'})
            if (before>=3 && c.cards[trader.shop[4]?.n]?.rarity==='SSR') {
              saved.guarantee=snapshot(copy)
              break
            }
          }
        }
        seed=previous
      }
      if (t.round===1 && t.sub===2) save('inter')
      botPrepare(t,p)
      p.ready=false
      play({type:'ready'})
    } else if (t.phase === 'battle') {
      const m=t.matches.find(m=>m.input.some(x=>x.id===0))
      if(!m) return
      const pr=m.state.prompt
      if (pr?.actor===0) {
        if (t.playoff && pr.kind==='order' && pr.label.includes('高种子')) save('order')
        if (t.playoff && pr.kind==='first') save('advantage')
        play({type:'move',step:m.moves.length,value:botChoice(pr,m.state)})
      } else if(!tick(t)) return
    } else if (t.phase === 'result') {
      if(t.round===1 && t.sub===1) save('score')
      play({type:'next',spoils:'ticket'})
    } else if (t.phase === 'supply') {
      save('supply'+t.supply.rarity)
      play({type:'claim',n:view(t,0).supply.choices[0]})
    } else return
  }
  if (t.phase!=='end' || !saved.order || t.ranks?.[0] > 0 || !saved.lock) return
  save('finish')
  if(saved.finish.g.ranking[0]!==0) return
  return saved
}
for (let n=1;n<90;n++) {
  const saved=league(n*417)
  if(saved){Object.assign(scenes,saved);break}
}
if (!scenes.finish) throw Error('No complete seeded match')
for (const [id, s] of Object.entries(scenes))
  console.log(
    id,
    s.g.battle?.sides.map((p) => [p.field?.n, p.field?.atk, p.field?.def]),
    s.events?.map((e) => e.text).join(' / ') || s.g.me.stage,
  )
writeFileSync('work/v5.0.0/scenes.json', JSON.stringify(scenes))
