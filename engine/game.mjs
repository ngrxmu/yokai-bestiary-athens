import {
  catalog,
  cards,
  heroes,
  hex,
  tiers,
  range,
  shuffle,
  check,
  has,
  pick,
  heaven,
  tournament,
  barrierSlots,
} from './catalog.mjs'
import { buildPlan, preferredCard } from './bot-plan.mjs'
import { makeMatch, submit, battleView, botChoice, battleFinished, recap } from './battle.mjs'
import {
  market,
  prepare,
  botPrepare,
  privateMarket,
  syncShops,
  relics,
  grantRelic,
  canOwn,
  addCard,
} from './market.mjs'
import { equipQuickDeck } from './quick.mjs'
import { trialBuild, trialError } from '../public/trial-rules.js'
export function createGame(code, mode = 'online') {
  let r = Math.random() * 100
  return {
    code,
    rulesVersion: catalog.version,
    rulesBuild: catalog.build,
    mode,
    host: 0,
    players: [],
    phase: 'lobby',
    version: 0,
    round: 0,
    sub: 0,
    schedule: [],
    matches: [],
    priority: [],
    pattern: tiers.find((t) => (r -= t.weight) < 0).pattern,
    stock: cards.map((c) => c.publicCopies),
    reserve: cards.map((c) => c.reserveCopies),
  }
}
export function seatPlayer(g, name, hero, bot = false) {
  check(g.phase === 'lobby' && g.players.length < 6, '房间已满或对局已开始')
  const id = range(6).find((i) => !g.players.some((p) => p.id === i))
  const mirrorTrial = g.mode === 'quick' && bot && g.trialDecks?.some(Boolean)
  if (!Number.isInteger(hero) || !heroes[hero] || (!mirrorTrial && g.players.some((p) => p.hero === hero)))
    hero = range(6).find((i) => !g.players.some((p) => p.hero === i))
  const player = {
    id,
    hero,
    name: name || heroes[hero].name,
    bot,
    ready: bot,
    stage: 'lobby',
    hex: [],
    gear: [],
    deck: [],
    shop: [],
    tickets: 0,
    sources: [],
    clones: 0,
    miss: 0,
    played: 0,
    wins: 0,
    score: 0,
    roundWins: 0,
    metric: 0,
    forged: 0,
    loans: [],
    acquired: [],
    mimics: 0,
    bonusTicket: 0,
    history: [],
    streak: 0,
    revision: 0,
  }
  g.players.push(player)
  return player
}
const find = (g, id) => (id === 6 ? g.mirror : g.players.find((p) => p.id === id))
function tieStats(g, p) {
  const real = p.history.filter((h) => h.id !== 6)
  const tied = real.filter((h) => find(g, h.id).score === p.score)
  const late = g.round < 6 ? [g.round] : [6, 5, 4]
  return [
    p.score,
    p.wins,
    tied.reduce((a, h) => a + (h.won ? 1 : -1), 0),
    real.reduce((a, h) => a + (h.won ? find(g, h.id).score : 0), 0),
    ...late.map((r) => p.history.filter((h) => h.turn.startsWith(r + '-') && h.won).length),
  ]
}
export function ranking(g) {
  if (g.placements || g.seeds) return [...(g.placements || g.seeds)]
  return [...g.players]
    .sort((a, b) => {
      const aa = tieStats(g, a),
        bb = tieStats(g, b)
      for (const i of range(aa.length)) if (aa[i] !== bb[i]) return bb[i] - aa[i]
      return (
        (b.gold || 0) - (a.gold || 0) ||
        (g.seats ? g.seats.indexOf(a.id) - g.seats.indexOf(b.id) : a.id - b.id)
      )
    })
    .map((p) => p.id)
}
const schedule = tournament.matchmakingSystem.sixPlayerSchedule
const repeats = (pairs, last) =>
  pairs.some((pair) => last?.some((prev) => pair.every((id) => prev.includes(id))))
const mapTemplate = (ids, entry) => entry.matches.map((pair) => pair.map((v) => ids[Number(v.slice(1)) - 1]))
function rotation(g) {
  const ids = g.seats.slice()
  if (ids.length === 5) ids.push(6)
  if (ids.length === 6) return schedule.canonicalFiveMatchPool.map((entry) => mapTemplate(ids, entry))
  const [a, b, c, d] = ids
  return [
    [
      [a, d],
      [b, c],
    ],
    [
      [a, c],
      [b, d],
    ],
    [
      [a, b],
      [c, d],
    ],
  ]
}
function showdown(g, last) {
  const ids = ranking(g)
  if (ids.length === 6)
    return schedule.phaseC_R6BracketedShowdown.tabletopPriorityTemplates
      .map((entry) => mapTemplate(ids, entry))
      .find((pairs) => !repeats(pairs, last))
  for (const odd of ids.slice().reverse()) {
    const [a, b, c, d] = ids.filter((i) => i !== odd)
    for (const plan of [
      [
        [a, b],
        [c, d],
      ],
      [
        [a, c],
        [b, d],
      ],
      [
        [a, d],
        [b, c],
      ],
    ]) {
      const pairs = [...plan, [odd, 6]]
      if (!repeats(pairs, last)) return pairs
    }
  }
}
export function pairing(g) {
  const k = g.schedule.length,
    last = g.schedule.at(-1)
  let pairs
  if (k >= 10 && g.players.length !== 4) {
    pairs = showdown(g, last)
    g.candidates = null
  } else {
    const pool = rotation(g),
      past = g.schedule.slice(k - (k % pool.length))
    const choices = pool.filter((t) => !past.some((round) => repeats(t, round)) && !repeats(t, last))
    g.candidates = Object.fromEntries(
      g.seats.map((id) => [
        id,
        choices.map((t) => t.find((pair) => pair.includes(id)).find((n) => n !== id)),
      ]),
    )
    pairs = pick(choices)
  }
  if (g.players.length === 5) {
    const odd = pairs.find((pair) => pair.includes(6)).find((id) => id !== 6)
    const ids = ranking(g),
      i = ids.indexOf(odd),
      src = ids[i - 1] ?? ids[i + 1]
    const source = find(g, src)
    g.mirror = {
      id: 6,
      hero: source.hero,
      name: '幻影 · ' + heroes[source.hero].codename,
      bot: true,
      src,
      streak: 0,
      hex: source.hex,
    }
  }
  return pairs
}
function autoPrepare(g) {
  // A bot may forge in its own position even if a human ahead of it takes time.
  for (const id of [...g.priority, ...g.seats]) {
    const p = find(g, id)
    if (!p.bot || p.ready || (g.priority.includes(id) && g.priority[0] !== id)) continue
    botPrepare(g, p)
    g.priority = g.priority.filter((k) => k !== id)
  }
  syncShops(g)
}
function newRound(g) {
  g.phase = 'prep'
  g.matches = []
  const ranks = ranking(g)
  if (g.playoff) {
    g.pairs = [
      [ranks[0], ranks[3]],
      [ranks[1], ranks[2]],
    ]
    g.candidates = null
    delete g.mirror
  } else g.pairs = pairing(g)
  g.tier = g.pattern[(g.round - 1) >> 1]
  const ids = g.playoff ? ranks.slice(0, 4) : ranks
  g.priority =
    g.round >= 4 && (g.sub === 1 || g.playoff)
      ? ids
          .slice()
          .reverse()
          .sort((a, b) => Number(!!find(g, b).priorityWin) - Number(!!find(g, a).priorityWin))
      : []
  for (const p of g.players) {
    if (ids.includes(p.id)) prepare(g, p, ranks.indexOf(p.id))
    else {
      p.stage = 'spectator'
      p.ready = true
    }
  }
  autoPrepare(g)
}
function begin(g, compact, { rival, playerDeck, rivalDeck }) {
  const quick = g.mode === 'quick'
  check(quick || (playerDeck == null && rivalDeck == null), '自定义牌组仅用于快速对决')
  if (quick) {
    const builds = [playerDeck, rivalDeck].map((raw) => {
      if (raw == null) return null
      const error = trialError(catalog, raw)
      check(!error, error)
      return trialBuild(catalog, raw)
    })
    check(!builds[0] || builds[0].hero === g.players[0].hero, '牌组与契约者不符')
    if (builds[1]) rival = builds[1].hero
    const choices = range(heroes.length).filter((i) => i !== g.players[0].hero)
    if (builds.some(Boolean)) choices.push(g.players[0].hero)
    check(rival == null || choices.includes(rival), '请选择另一位契约者作为对手')
    if (builds.some(Boolean)) g.trialDecks = builds
    seatPlayer(g, '', rival ?? pick(choices), true)
  }
  g.round = g.sub = 1
  const size = quick ? 2 : compact ? g.players.length : 6
  if (size === 4 || size === 5) {
    for (const c of cards.filter((c) => c.publicCopies)) {
      g.stock[c.n] = {
        N: size + 2,
        R: size + 2,
        SR: size,
        SSR: size === 4 ? 2 : 3,
        地: size,
        天: size === 4 ? 2 : 3,
      }[c.rarity]
    }
  }
  while (g.players.length < size) seatPlayer(g, '', undefined, true)
  const ids = g.players.map((p) => p.id)
  g.seats = quick ? ids : shuffle(ids)
  for (const p of g.players) {
    const h = heroes[p.hero]
    p.gold = h.startingResources.gold
    p.capacity = barrierSlots
    p.gear = [{ n: h.relic, spirit: false }]
  }
  if (quick) {
    g.pairs = [g.seats]
    for (const p of g.players) {
      equipQuickDeck(p, g.trialDecks?.[p.id])
      p.forged = p.gear.filter((x) => heaven.includes(x.n)).length
    }
    beginDuels(g)
  } else newRound(g)
}
function beginDuels(g) {
  g.phase = 'battle'
  if (!g.playoff) g.schedule.push(g.pairs)
  for (const p of g.players) {
    p.stage = g.pairs.flat().includes(p.id) ? 'battle' : 'spectator'
    p.ready = false
    p.shop = []
  }
  if (g.mirror) g.mirror.hex = find(g, g.mirror.src).hex
  g.matches = g.pairs.map((pair) => {
    const players = pair.map((id) => (id === 6 ? { ...find(g, g.mirror.src), ...g.mirror } : find(g, id)))
    const loadouts = players.map((p) => ({
      ...p,
      gold: p.lockGold ?? p.gold,
      seedRank: p.lockGold != null ? g.seeds.indexOf(p.id) + 1 : undefined,
    }))
    return makeMatch(
      loadouts,
      players.every((p) => p.bot),
    )
  })
  settle(g)
}
function award(g, m) {
  const b = m.state,
    turn = g.round + '-' + g.sub
  const r = tournament.subRoundRewards.victoryPointsBySubRound[g.round - 1]
  const bounty = find(g, b.sides.find((s) => s.id !== b.winner).id).streak >= 4
  for (const s of b.sides) {
    if (s.id === 6) continue
    const p = find(g, s.id),
      other = b.sides[1 - s.side],
      won = s.id === b.winner,
      bonus = []
    const old = p.gold
    p.mimics += s.mimics || 0
    p.streak = won ? Math.max(p.streak + 1, 1) : Math.min(p.streak - 1, -1)
    const streak = Math.min(4, Math.abs(p.streak) - 1)
    p.gold = s.gold + (won ? r.winTotalGold : r.lossTotalGold) + streak
    p.score += won ? r.winVP : 0
    if (streak) bonus.push(Math.abs(p.streak) + (won ? ' 连胜' : ' 连败') + ' +' + streak + ' 金')
    if (won && !p.cheer && s.slots <= 4 && b.reason !== '主动认输') {
      p.cheer = true
      p.gold++
      bonus.push('诸神喝彩 +1 金')
    }
    if (won && bounty) {
      p.gold += 3
      bonus.push('弑神赏金 +3 金')
    }
    if (p.streak <= -4) p.bonusTicket++
    if (has(p, 35) && won) {
      p.gold++
      bonus.push(hex[35].name + ' +1 金')
    }
    p.wins += Number(won)
    p.played++
    p.roundWins += Number(won)
    const metric = s.metrics[g.round - 1]
    p.metric = [2, 3].includes(g.round)
      ? p.metric + metric
      : Math.max(p.metric, g.round === 5 && !won ? 0 : metric)
    if (g.round === 1) p.control += s.control
    p.history.push({
      id: other.id,
      mirrorOf: other.id === 6 ? g.mirror.src : undefined,
      recap: recap(m, p.id),
      won,
      reason: b.reason,
      bonus,
      turn,
      delta: [won ? r.winVP : 0, p.gold - old],
    })
    if (g.sub === 2) {
      const w = p.roundWins
      p.priorityWin = w === 0
      if (!w) p.bonusTicket++
      if (w === 2) {
        if (p.bot) p.tickets++
        else p.spoils = true
      }
      bonus.push(['涅槃蛰伏', '城邦中坚', '桂冠战神'][w])
    }
  }
}
function end(g, ids) {
  g.phase = 'end'
  g.placements = ids
  g.champion = ids[0]
  for (const p of g.players) p.stage = 'end'
}
function settle(g) {
  if (g.phase !== 'battle') return
  for (const m of g.matches) {
    if (!m.scored && battleFinished(m.state)) {
      if (!g.playoff && g.mode !== 'quick') award(g, m)
      if (g.playoff) {
        for (const { id } of m.input) {
          const p = find(g, id)
          p.knockout ??= []
          p.knockout.push({
            turn: { semi: '半决赛', final: '总决赛', tiebreak: '资格加赛' }[g.playoff],
            reason: m.state.reason, won: id === m.state.winner, recap: recap(m, id),
          })
        }
      }
      m.scored = true
    }
  }
  if (g.matches.some((m) => !m.scored)) return
  const winners = g.matches.map((m) => m.state.winner)
  if (g.mode === 'quick') {
    for (const p of g.players) {
      p.played++
      p.history.push({
        id: g.seats.find((id) => id !== p.id),
        recap: recap(g.matches[0], p.id),
        won: winners[0] === p.id,
        reason: g.matches[0].state.reason,
        bonus: [],
        turn: '1-1',
        delta: [0, 0],
      })
    }
    find(g, winners[0]).wins++
    return end(g, [winners[0], g.seats.find((id) => id !== winners[0])])
  }
  if (g.playoff === 'final') {
    return end(g, [
      winners[0],
      g.pairs[0].find((id) => id !== winners[0]),
      ...g.thirdFourth,
      ...g.seeds.slice(4),
    ])
  }
  if (g.playoff === 'semi') {
    g.thirdFourth = g.seeds.slice(0, 4).filter((id) => !winners.includes(id))
    g.finalists = winners
  } else if (g.playoff === 'tiebreak') {
    if (g.seeds[4] === winners[0]) [g.seeds[3], g.seeds[4]] = [g.seeds[4], g.seeds[3]]
  } else if (g.sub === 2) {
    const best = [...g.players].sort(
      (p, q) => q.metric - p.metric || (g.round === 1 ? q.control - p.control : 0) || p.score - q.score,
    )[0]
    best.tickets++
    const award = catalog.highlights[g.round - 1].award
    best.history.at(-1).bonus.push('史诗桂冠 · ' + award + ' · 成绩 ' + best.metric + ' · 永恒刷新券 +1')
    if (g.round === 6) {
      g.seeds = ranking(g)
      if (g.seeds.length > 4) {
        const a = tieStats(g, find(g, g.seeds[3])),
          b = tieStats(g, find(g, g.seeds[4]))
        g.needTiebreak = a.every((v, i) => v === b[i])
      }
    }
  }
  g.phase = 'result'
  for (const p of g.players) {
    p.stage = 'result'
    p.ready = p.bot || (!!g.playoff && !g.pairs.flat().includes(p.id))
  }
}
function startSupply(g, rarity) {
  const queue = ranking(g).reverse()
  const offers = []
  if (rarity !== '地') {
    const pool = cards.filter((c) => !c.spirit && c.publicCopies && c.rarity === rarity).map((c) => c.n)
    const copies = shuffle(pool.flatMap((n) => Array(g.stock[n]).fill(n)))
    for (let i = 0; i < 6; i++) {
      const n = copies[i] ?? pick(pool)
      const source = i < copies.length ? 'stock' : 'gift'
      if (source === 'stock') g.stock[n]--
      offers.push({ n, source })
    }
  }
  g.phase = 'supply'
  g.matches = []
  g.pairs = []
  g.supply = { queue, offers, rarity }
  for (const p of g.players) p.stage = 'supply'
}
function choices(g, p) {
  const { rarity, offers } = g.supply
  if (rarity === '地') return relics(g, p)
  const legal = offers.filter((o) => canOwn(p, o.n))
  return (legal.length ? legal : offers).map((o) => o.n)
}
function canClaim({ rarity, queue }, id) {
  return rarity === '地' ? queue.includes(id) : queue[0] === id
}
function claim(g, p, n) {
  const { rarity, offers, queue } = g.supply
  check(canClaim(g.supply, p.id) && choices(g, p).includes(n),
    rarity === '地' ? '该神器已领取或不可用' : '请按逆序顺位选择可领取的卡牌')
  if (rarity === '地') grantRelic(g, p, n)
  else {
    const [item] = offers.splice(
      offers.findIndex((o) => o.n === n),
      1,
    )
    if (!canOwn(p, n)) p.overflow = n
    addCard(p, n, item.source)
  }
  queue.splice(queue.indexOf(p.id), 1)
}
function advance(g) {
  // Consume unattended decisions until a real player has something to do.
  while (true) {
    if (g.phase === 'supply') {
      const { queue, rarity, offers } = g.supply
      if (rarity === '地') {
        // Each player can claim each earth relic only once. Everyone can choose
        // independently, including a bot behind a human or a played-out collection.
        for (const id of [...queue]) {
          const p = find(g, id)
          const options = choices(g, p)
          if (!options.length) queue.splice(queue.indexOf(id), 1)
          else if (p.bot) claim(g, p, pick(options))
        }
        if (queue.length) return
        delete g.supply
        g.round++
        g.sub = 1
        newRound(g)
      } else if (queue.length) {
        const p = find(g, queue[0])
        if (!p.bot) return
        claim(g, p, preferredCard(p, buildPlan(g, p), choices(g, p)))
      } else {
        for (const o of offers) if (o.source === 'stock') g.stock[o.n]++
        startSupply(g, '地')
      }
    } else if (g.phase === 'prep') {
      if (!g.players.every((p) => p.ready)) return
      if (g.playoff) g.playoff = 'semi'
      beginDuels(g)
    } else if (g.phase === 'result' && g.players.every((p) => p.ready)) {
      if (g.playoff === 'semi') {
        g.playoff = 'final'
        g.pairs = [g.finalists]
        beginDuels(g)
      } else if (g.sub === 1) {
        g.sub = 2
        newRound(g)
      } else if (g.round < 6) startSupply(g, { 2: 'SR', 4: 'SSR' }[g.round] || '地')
      else if (g.needTiebreak) {
        g.needTiebreak = false
        g.playoff = 'tiebreak'
        g.pairs = [g.seeds.slice(3, 5)]
        beginDuels(g)
      } else {
        g.playoff = 'shop'
        newRound(g)
      }
    } else return
  }
}
const matchOf = (g, id) => g.matches.find((m) => m.input.some((s) => s.id === id))
export function tick(g) {
  if (g.phase !== 'battle') return false
  let changed = false
  for (const m of g.matches) {
    const pr = m.state.prompt
    if (pr && find(g, pr.actor).bot) {
      submit(m, pr.actor, m.moves.length, botChoice(pr, m.state))
      changed = true
    }
  }
  if (changed) {
    settle(g)
    advance(g)
  }
  return changed
}
export function action(g, id, a) {
  const p = find(g, id)
  check(p && !p.bot, '席位已失效')
  check(a && typeof a.type === 'string')
  if (a.i != null) check(Number.isInteger(a.i))
  if (a.n != null) check(Number.isInteger(a.n))
  if (a.type === 'leave') {
    if (g.phase === 'lobby') g.players = g.players.filter((x) => x !== p)
    else {
      p.bot = true
      if (g.phase === 'prep') autoPrepare(g)
      if (g.phase === 'result') p.ready = true
      g.priority = g.priority.filter((i) => i !== id)
      advance(g)
    }
    if (g.host === id) g.host = g.players.find((x) => !x.bot)?.id
    return
  }
  if (g.phase === 'lobby') {
    if (a.type === 'hero') {
      check(heroes[a.i] && !g.players.some((q) => q.hero === a.i && q.id !== id), '这位契约者已被选中')
      p.hero = a.i
      p.ready = false
    } else if (a.type === 'ready') p.ready = !p.ready
    else if (a.type === 'start') {
      check(g.host === id, '只有房主能开始游戏')
      check(
        g.players.every((x) => x.id === id || x.ready),
        '请等待其他玩家准备',
      )
      const compact = a.compact === true && [4, 5].includes(g.players.length)
      check(g.players.length === 6 || a.fill === true || compact, '空位需要以人机补足')
      begin(g, compact, a)
    } else throw Error('请先开始对局')
  } else if (g.phase === 'supply') {
    check(a.type === 'claim')
    claim(g, p, a.n)
  } else if (g.phase === 'prep') {
    check(p.stage !== 'spectator', '常规赛已结束')
    const limited = a.type === 'forge' && heaven.includes(a.n)
    if (limited && g.priority.length) check(g.priority[0] === id, '请等待限量购权轮到你')
    if (a.type === 'pass') check(g.priority.includes(id))
    else market(g, p, a)
    if (limited || p.ready || a.type === 'pass') g.priority = g.priority.filter((i) => i !== id)
    autoPrepare(g)
  } else if (g.phase === 'battle') {
    check(a.type === 'move' && matchOf(g, id))
    submit(matchOf(g, id), id, a.step, a.value)
    settle(g)
  } else if (g.phase === 'result' && a.type === 'next') {
    if (p.spoils) {
      check(['ticket', 'discount'].includes(a.spoils), '请选择一项完胜战利品')
      if (a.spoils === 'ticket') p.tickets++
      else p.nextDiscount = 2
      p.spoils = false
    }
    p.ready = true
  } else throw Error('该阶段已结束')
  advance(g)
}
export function view(g, id) {
  const p = find(g, id)
  check(p && !p.bot, '未找到席位')
  const { code, mode, host, round, sub, phase, tier, version, priority, playoff, seeds } = g
  const hidden = phase === 'prep' && g.candidates
  const match = matchOf(g, id) ?? g.matches.find((m) => !m.scored) ?? g.matches[0]
  const supply = g.supply
  return {
    code,
    mode,
    host,
    trialDecks: g.trialDecks,
    round,
    sub,
    phase,
    tier,
    version,
    priority,
    playoff,
    seeds,
    pairs: hidden ? [] : g.pairs,
    candidates: hidden ? g.candidates[id] : undefined,
    supply: supply && {
      rarity: supply.rarity,
      queue: supply.queue,
      offers: supply.offers.map((o) => o.n),
      choices: canClaim(supply, id) ? choices(g, p) : [],
    },
    ranking: ranking(g),
    me: privateMarket(p),
    players: g.players.map(({ id, name, hero, bot, ready, score, wins, played, hex, stage, streak }) => ({
      id,
      name,
      hero,
      bot,
      ready,
      score,
      wins,
      played,
      hex,
      stage,
      streak,
    })),
    supplies: g.stock.slice(100),
    availability:
      p.stage === 'market' && g.players.every((x) => ['market', 'spectator'].includes(x.stage))
        ? g.stock.slice(0, 100)
        : undefined,
    mirror: hidden ? undefined : g.mirror,
    battle: match ? battleView(match, id) : null,
    tables: g.matches.map((m) => ({
      ids: m.input.map((s) => s.id),
      winner: m.state.winner,
      turn: m.state.turn,
    })),
  }
}
