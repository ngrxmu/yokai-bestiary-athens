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
  minimum,
} from './catalog.mjs'
import { makeMatch, submit, battleView, botChoice, battleFinished } from './battle.mjs'
import { market, prepare, botPrepare, privateMarket, heavenlyReward, giveRandomCharacter } from './market.mjs'
import { equipQuickDeck } from './quick.mjs'
export function createGame(code, mode = 'online') {
  let r = Math.random() * 100
  return {
    code,
    rulesVersion: catalog.version,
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
  if (!Number.isInteger(hero) || !heroes[hero] || g.players.some((p) => p.hero === hero))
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
    expanded: 0,
    miss: 0,
    played: 0,
    wins: 0,
    score: 0,
    roundWins: 0,
    metric: 0,
    finalScore: 0,
    history: [],
    streak: 0,
    revision: 0,
  }
  g.players.push(player)
  return player
}
const find = (g, id) => (id === 6 ? g.mirror : g.players.find((p) => p.id === id))
function tieStats(g, p) {
  const tied = p.history.filter((h) => h.id !== 6 && find(g, h.id).score === p.score)
  return [
    p.score,
    p.wins,
    tied.reduce((s, h) => s + (h.won ? 1 : -1), 0),
    p.history.reduce((s, h) => s + (h.won && h.id !== 6 ? find(g, h.id).score : 0), 0),
    p.finalScore,
    p.gold + p.grace,
  ]
}
export function ranking(g) {
  return [...g.players]
    .sort((a, b) => {
      if (g.champion != null && (a.id === g.champion || b.id === g.champion))
        return a.id === g.champion ? -1 : 1
      const aa = tieStats(g, a),
        bb = tieStats(g, b)
      for (let i = 0; i < aa.length; i++) if (aa[i] !== bb[i]) return bb[i] - aa[i]
      return a.id - b.id
    })
    .map((p) => p.id)
}
function* allPairs(ids) {
  if (!ids.length) {
    yield []
    return
  }
  for (const b of ids.slice(1)) {
    for (const rest of allPairs(ids.slice(1).filter((i) => i !== b))) yield [[ids[0], b], ...rest]
  }
}
export function pairing(g) {
  const schedule = tournament.matchmakingSystem.sixPlayerSchedule,
    k = g.schedule.length
  if (g.players.length === 4) {
    const [a, b, c, d] = k < 3 ? g.seats : ranking(g)
    const pairs = [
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
    ]
    if (k < 3) return pairs[2 - k]
    if (k >= 10) return pairs[k === 10 ? 1 : 0]
    return pairs.find(
      (t) => !t.some((pair) => g.schedule.at(-1).some((prev) => pair.every((id) => prev.includes(id)))),
    )
  }
  if (g.players.length === 5) {
    const ranks = ranking(g)
    const frequency = (id) => find(g, id).history.filter((h) => h.id === 6).length
    const odd = ranks
      .slice()
      .reverse()
      .sort((a, b) => frequency(a) - frequency(b))[0]
    const neighbours = ranks.filter((i) => i !== odd)
    const distance = (i) => Math.abs(ranks.indexOf(i) - ranks.indexOf(odd))
    const src = pick(neighbours.filter((i) => distance(i) === 1))
    const source = find(g, src)
    g.mirror = {
      id: 6,
      hero: source.hero,
      name: '幻影 · ' + heroes[source.hero].codename,
      bot: true,
      hex: source.hex,
      src,
      streak: 0,
    }
    const choices = [...allPairs(neighbours)]
    const cost = (plan) =>
      plan.reduce((total, pair) => {
        const prior = g.schedule.map((t) => t.some((p) => pair.every((i) => p.includes(i))))
        return total + (prior.at(-1) ? 100 : 0) + prior.filter(Boolean).length * (k < 5 ? 10 : 1)
      }, 0)
    const matches = choices.sort((a, b) => cost(a) - cost(b))[0]
    if (k === 10)
      return [
        [neighbours[0], neighbours[2]],
        [neighbours[1], neighbours[3]],
        [odd, 6],
      ]
    if (k === 11)
      return [
        [neighbours[0], neighbours[1]],
        [neighbours[2], neighbours[3]],
        [odd, 6],
      ]
    return [...matches, [odd, 6]]
  }
  const ids = k < 5 ? g.seats : ranking(g)
  const map = (entry) => entry.matches.map((pair) => pair.map((v) => ids[Number(v.slice(1)) - 1]))
  if (k < 5) return map(schedule.phaseA_RoundRobin.fixedPairings[k])
  if (k >= 10)
    return k === 10
      ? [
          [ids[0], ids[2]],
          [ids[1], ids[3]],
          [ids[4], ids[5]],
        ]
      : [
          [ids[0], ids[1]],
          [ids[2], ids[3]],
          [ids[4], ids[5]],
        ]
  const templates = schedule.phaseB_SwissPairing.tabletopPriorityTemplates.map(map).concat([...allPairs(ids)])
  function legal(pair) {
    const encounters = g.schedule
      .slice(5)
      .filter((round) => round.some((p) => pair.every((id) => p.includes(id))))
    return encounters.length < 2 && !g.schedule.at(-1).some((p) => pair.every((id) => p.includes(id)))
  }
  return templates.find((t) => t.every(legal))
}
function newRound(g) {
  g.phase = 'prep'
  g.matches = []
  g.pairs = pairing(g)
  const ranks = ranking(g)
  g.tier = g.pattern[(g.round - 1) >> 1]
  g.priority =
    g.round >= 4 && g.sub === 1
      ? ranks
          .slice()
          .reverse()
          .filter((id) => !find(g, id).bot)
          .sort((a, b) => Number(!!find(g, b).priorityWin) - Number(!!find(g, a).priorityWin))
      : []
  for (const p of g.players) {
    p.loans = []
    p.vault = []
    prepare(g, p, ranks.indexOf(p.id))
    if (p.bot) botPrepare(g, p)
  }
}
function begin(g, compact, rival) {
  const quick = g.mode === 'quick'
  if (quick) {
    const choices = range(heroes.length).filter((i) => i !== g.players[0].hero)
    check(rival == null || choices.includes(rival), '请选择另一位契约者作为对手')
    seatPlayer(g, '', rival ?? pick(choices), true)
  }
  g.round = 1
  g.sub = 1
  const size = quick ? 2 : compact ? g.players.length : 6
  if (size === 4 || size === 5) {
    for (const c of cards) {
      if (c.rarity === 'N') g.stock[c.n] = size
      if (c.n >= 4 && c.n < 8) {
        g.stock[c.n] = 3
        g.reserve[c.n] = 3
      }
      if (c.rarity === 'R' && c.n >= 8) g.stock[c.n] = c.n === 91 ? size - 3 : c.category === '冥府' ? size : 4
      if (c.rarity === 'SR' && c.publicCopies) g.stock[c.n] = c.category === '神明' && size === 4 ? 2 : 3
      if (size === 4 && c.grade === '天') g.stock[c.n] = 2
    }
  }
  while (g.players.length < size) seatPlayer(g, '', undefined, true)
  const ids = g.players.map((p) => p.id)
  g.seats = quick ? ids : shuffle(ids)
  for (const p of g.players) {
    const h = heroes[p.hero]
    p.gold = h.startingResources.gold
    p.grace = h.startingResources.grace
    p.capacity = h.startingResources.barrierSlots
    p.gear = [{ n: h.relic, spirit: false }]
  }
  if (quick) {
    g.pairs = [g.seats]
    for (const p of g.players) equipQuickDeck(p)
    beginDuels(g)
  } else newRound(g)
}
function beginDuels(g) {
  g.phase = 'battle'
  g.schedule.push(g.pairs)
  if (g.mirror) g.mirror.hex = find(g, g.mirror.src).hex
  g.matches = g.pairs.map((pair) => {
    const players = pair.map((id) => (id === 6 ? { ...find(g, g.mirror.src), ...g.mirror } : find(g, id)))
    for (const p of players) {
      p.stage = 'battle'
      p.ready = false
    }
    const loadouts = players.map((p) => ({
      ...p,
      minimum: minimum(g.round),
      deck: p.deck.concat(p.loans || []),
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
  const vp = tournament.subRoundRewards.victoryPointsBySubRound.find((x) => x.subRounds.includes(turn)).winVP
  const bounty = find(g, b.sides.find((s) => s.id !== b.winner).id).streak >= 4
  for (const s of b.sides) {
    if (s.id === 6) continue
    const p = find(g, s.id),
      other = b.sides[1 - s.side],
      won = s.id === b.winner
    const prev = p.streak,
      bonus = []
    p.before = [p.score, p.gold, p.grace]
    p.gold = s.gold + (won ? 2 : 1)
    p.grace = s.grace + Number(!won)
    p.score += won ? vp : 0
    if (won && !p.cheer && s.slots <= 4 && b.reason !== '主动认输' && !b.selfLoss) {
      p.gold++
      p.cheer = true
      bonus.push('诸神喝彩')
    }
    if (!won && (other.slots >= 7 || other.deck.length <= 2)) {
      p.score++
      bonus.push('浴血顽抗')
    }
    if (won && bounty) {
      p.gold += 2
      p.score++
      bonus.push('弑神赏金')
    }
    if (won && turn === '6-2' && g.pairs[0].includes(s.id)) {
      p.score += 2
      bonus.push('神王加冕')
    }
    p.streak = won ? Math.max(prev + 1, 1) : Math.min(prev - 1, -1)
    if (Math.abs(p.streak) >= 2) p.gold += Math.abs(p.streak) === 2 ? 1 : 2
    if (p.streak >= 4) p.grace++
    if (p.streak <= -4) {
      if (g.sub === 1) p.temp++
      else p.bonusTicket++
    }
    if (has(p, 26) && !won) {
      p.gold += 2
      p.grace++
      bonus.push(hex[26].name)
    }
    if (has(p, 47) && won && prev < 0) {
      if (prev === -1) p.gold += 3
      if (prev === -2) {
        p.gold += 6
        p.grace += 2
      }
      if (prev <= -3 && !p.trialClaimed) {
        p.gold += 8
        p.reward = heavenlyReward(p)
        p.trialClaimed = true
      }
    }
    if (has(p, 61) && !p.hatched) {
      p.egg = (p.egg || 0) + 1 + Number(won)
      if (p.egg >= 3) {
        p.hatched = true
        if (p.reward?.length) p.pendingEgg = true
        else {
          p.reward = heavenlyReward(p)
          p.eggReward = true
        }
        p.gold += 6
        for (let j = 0; j < 2; j++) giveRandomCharacter(g, p, 'SSR')
        bonus.push('神卵孵化')
      }
    }
    p.wins += Number(won)
    p.played++
    p.roundWins += Number(won)
    const metric = s.metrics[g.round - 1]
    p.metric = [2, 3].includes(g.round)
      ? p.metric + metric
      : Math.max(p.metric, g.round === 5 && !won ? 0 : metric)
    if (g.round === 1) p.control += s.control
    p.history.push({ id: other.id, won, reason: b.reason, bonus, turn })
    if (g.sub === 2) {
      const w = p.roundWins
      p.score += w
      p.gold += w === 2 ? 2 : 1
      p.grace += w === 0 ? 2 : 1
      p.priorityWin = w === 0
      if (!w) p.bonusTicket++
      if (w === 2 && g.round < 6) {
        if (p.bot) p.tickets++
        else p.spoils = true
      }
      bonus.push(['涅槃蛰伏', '城邦中坚', '桂冠战神'][w])
    }
  }
}
function settle(g) {
  if (g.phase !== 'battle') return
  if (g.playoff) {
    const final = g.matches.at(-1)
    if (!battleFinished(final.state)) return
    g.champion = final.state.winner
    g.phase = 'end'
    for (const p of g.players) p.stage = 'end'
    find(g, g.champion).history.at(-1).bonus.push('加赛夺冠')
    return
  }
  for (const m of g.matches) {
    if (!m.scored && battleFinished(m.state)) {
      award(g, m)
      m.scored = true
    }
  }
  if (g.matches.some((m) => !m.scored)) return
  if (g.sub === 2) {
    const best = [...g.players].sort(
      (p, q) => q.metric - p.metric || (g.round === 1 ? q.control - p.control : 0) || p.score - q.score,
    )[0]
    best.score++
    best.grace++
    best.history
      .at(-1)
      .bonus.push(
        '史诗桂冠 · ' + tournament.grandRoundRewards.grandRoundHighlightAward.rotationPool[g.round - 1].award,
      )
  }
  g.phase = g.mode === 'quick' || (g.round === 6 && g.sub === 2) ? 'end' : 'result'
  for (const p of g.players) {
    if (g.round === 6) p.finalScore += p.score - p.before[0]
    if (g.phase === 'end' && g.mode !== 'quick') p.score += Math.min(3, Math.floor(p.grace / 4))
    p.stage = g.phase
    p.ready = p.bot
    p.history.at(-1).delta = [p.score, p.gold, p.grace].map((v, i) => v - p.before[i])
  }
  if (g.phase === 'end' && g.mode !== 'quick') {
    // The crown is decided on the arena when even the fourth tiebreak is tied.
    const finalists = ranking(g)
      .slice(0, 2)
      .map((id) => find(g, id))
    const other = tieStats(g, finalists[1])
    if (
      tieStats(g, finalists[0])
        .slice(0, 5)
        .every((v, i) => v === other[i])
    ) {
      g.playoff = true
      g.phase = 'battle'
      for (const p of g.players) p.stage = 'battle'
      const extra = finalists.map((p) => ({ ...p, deck: p.deck.concat(p.loans || []), gear: [] }))
      g.matches.push(
        makeMatch(
          extra,
          extra.every((p) => p.bot),
        ),
      )
      g.pairs = [...g.pairs, finalists.map((p) => p.id)]
      settle(g)
    }
  }
}
function advance(g) {
  if (!g.players.every((p) => p.ready)) return
  if (g.phase === 'prep') beginDuels(g)
  else if (g.phase === 'result') {
    if (g.sub === 2) {
      g.round++
      g.sub = 1
    } else g.sub = 2
    newRound(g)
  }
}
const matchOf = (g, id) => g.matches.findLast((m) => m.input.some((s) => s.id === id))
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
  if (changed) settle(g)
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
      if (g.phase === 'prep' && !p.ready) botPrepare(g, p)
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
      begin(g, compact, a.rival)
    } else throw Error('请先开始对局')
  } else if (g.phase === 'prep') {
    const limited = (a.type === 'forge' && heaven.includes(a.n)) || a.type === 'summon'
    if (limited && g.priority.length) check(g.priority[0] === id, '请等待限量购权轮到你')
    if (a.type === 'pass') check(g.priority.includes(id))
    else market(g, p, a)
    if (limited || p.ready || a.type === 'pass') g.priority = g.priority.filter((i) => i !== id)
    if (!p.ready) p.loans = []
  } else if (g.phase === 'battle') {
    check(a.type === 'move')
    submit(matchOf(g, id), id, a.step, a.value)
    settle(g)
  } else if (g.phase === 'result' && a.type === 'next') {
    if (p.spoils) {
      check(['ticket', 'discount'].includes(a.spoils), '请选择一项完胜战利品')
      if (a.spoils === 'ticket') p.tickets++
      else p.nextDiscount = 1
      p.spoils = false
    }
    p.ready = true
  } else throw Error('该阶段已结束')
  advance(g)
}
export function view(g, id) {
  const p = find(g, id)
  check(p && !p.bot, '未找到席位')
  const { code, mode, host, round, sub, phase, tier, version, pairs, priority } = g
  return {
    code,
    mode,
    host,
    round,
    sub,
    phase,
    tier,
    version,
    pairs,
    priority,
    playoff: !!g.playoff,
    minimum: round ? minimum(round) : 0,
    ranking: ranking(g),
    me: privateMarket(p, g),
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
      p.stage === 'market' && g.players.every((x) => x.stage === 'market') ? g.stock.slice(0, 100) : undefined,
    mirror: g.mirror,
    battle: g.matches.length ? battleView(matchOf(g, id), id) : null,
    tables: g.matches.map((m) => ({
      ids: m.input.map((s) => s.id),
      winner: m.state.winner,
      turn: m.state.turn,
    })),
  }
}
