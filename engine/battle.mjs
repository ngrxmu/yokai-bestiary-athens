import { canStack } from '../public/formation.js'
import {
  cards as C,
  hex,
  high,
  has,
  shuffle,
  check,
  range,
  heaven,
  earth,
  isTalos,
  barrierSlots,
  oracleLimits,
} from './catalog.mjs'
import { cardUsage, physical, sideUsage } from './limits.mjs'

// Replay the same private seed and validated decisions through all nested reactions.
const cardAt = (side, n, index) => ({ n, uid: side * 1000 + index })
const name = (n) => C[n].name
const skill = (n) => '技能 · ' + name(n)
const equipment = (n) => '装备 · ' + name(n)
const aura = (n) => '结界 · ' + name(n)
const oracle = (i) => '神谕 · ' + hex[i].name

const type = (x) => C[x.n].category
const low = (x) => ['N', 'R'].includes(C[x.n].rarity)
const dark = (x) => type(x) === '冥府'
const all = (p) => p.bar.concat(p.exit)
const is =
  (...ns) =>
  (x) =>
    ns.includes(x.n)
const not = (n) => (x) => x.n !== n
const groups = (p) => {
  const bySeat = new Map()
  for (const x of p.bar) {
    if (!bySeat.has(x.seat)) bySeat.set(x.seat, [])
    bySeat.get(x.seat).push(x)
  }
  return [...bySeat.values()]
}
const row = (p, x) => p.bar.filter((y) => y.seat === x.seat)
const sparta = is(0, 4, 8)
const innatePierce = (n) => [8, 12, 18, 23, 24, 46, 55, 88].includes(n)
// A stone statue or an enemy intruder cannot join a formation, even when
// another copy of the same character is already in a normal seat.
const formation = (p, member) =>
  groups(p).find((g) => g.some(member) && !g.some((x) => x.stone || x.intruder)) || []
function shared(p, x, group) {
  if (group.some((y) => y.stone || y.intruder)) return false
  const other = group.filter(not(56))
  if (other.some((y) => canStack(x.n, y.n, p.hex))) return true
  if (new Set(other.map((y) => y.n)).size !== 1) return false
  return has(p, 61) && low(x) && low(other[0]) && type(x) === type(other[0])
}
function take(arr, x) {
  const i = arr.indexOf(x)
  if (i >= 0) arr.splice(i, 1)
  return x
}
const ready = (p, key, max = 1) => (p.used[key] || 0) < max
function use(p, key, max = 1) {
  if ((p.used[key] || 0) >= max) return false
  p.used[key] = (p.used[key] || 0) + 1
  return true
}
// Aggregate repeated triggers, keeping buffs and debuffs distinct. Only actual
// changes count, e.g. a -2 penalty on a character with 1 attack removes 1.
function record(rows, source, atk, def) {
  if (!atk && !def) return
  const row = rows.find((r) => r.source === source && r.atk * atk >= 0 && r.def * def >= 0)
  if (row) {
    row.atk += atk
    row.def += def
    row.count++
  } else rows.push({ source, atk, def, count: 1 })
}
function buff(p, source, a, d = a, previous) {
  const f = p.field
  if (!f) return
  let extraA = 0,
    extraD = 0
  if (f.skill === 78) {
    if (previous) {
      f.sunA = Math.max(0, f.sunA - (previous.sunA || 0))
      f.sunD = Math.max(0, f.sunD - (previous.sunD || 0))
    }
    extraA = Math.max(0, Math.min(6 - f.sunA, a))
    extraD = Math.max(0, Math.min(6 - f.sunD, d))
    a += extraA
    d += extraD
    f.sunA += extraA
    f.sunD += extraD
  }
  // Update a changing aura in one step. Removing all layers before adding
  // the remaining ones would clamp a wounded defender to zero and heal it.
  if (previous) {
    a -= previous.attack
    d -= previous.defense
  }
  const { atk, max, def } = f
  f.atk = Math.max(0, atk + a)
  f.def = Math.max(0, f.def + d)
  f.max = Math.max(0, max + d)
  p.metrics[5] = Math.max(p.metrics[5], f.atk + f.def)
  record(f.buffs, source, f.atk - atk, f.max - max)
  // A leave effect can add defense after a lethal hit. The part absorbed by
  // overkill raises the cap without raising visible remaining defense.
  const difference = f.def - Math.max(0, def) - (f.max - max)
  if (difference) record(f.defChanges, difference < 0 ? '受伤 · 溢出伤害' : '修正 · 防御下限', 0, difference)
  return { extraA, extraD }
}
// Damage and healing only affect remaining defense. Do not include overkill
// in the visible loss, but preserve negative defense for pierce resolution.
function changeDefense(f, source, amount) {
  const before = Math.max(0, f.def)
  f.def = Math.min(f.max, f.def + amount)
  record(f.defChanges, source, 0, Math.max(0, f.def) - before)
}
const end = Symbol('end')
function* fight(b, input, seed) {
  // Deck charges stay private until this physical card is revealed. Rebuilding
  // from the input and decisions also rebuilds the charges after reconnecting.
  const charges = new WeakMap()
  function enhance(x, source, atk, def = atk, lasting = false) {
    if (!x || (!atk && !def)) return
    if (!charges.has(x)) charges.set(x, [])
    charges.get(x).push({ source, atk, def, lasting })
  }
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const randomCards = (p, count = 3) => shuffle(p.deck, rand).slice(0, count)
  const die = () => 1 + Math.floor(rand() * 6)
  const foe = (p) => b.sides[1 - p.side]
  const log = (p, text, fx = 'skill', n = p.field?.n, details) => {
    b.events.push({ id: ++b.seq, actor: p.id, text, fx, n, ...details })
    if (b.events.length > 60) b.events.shift()
  }
  function lose(p, reason, detail) {
    b.selfLoss = (reason !== '牌库耗尽' && !p.forced && (p.field?.suicide || p.resolvingCost)) || false
    b.reason = reason
    b.reasonDetail = detail
    b.winner = foe(p).id
    log(p, detail ? reason + ' · ' + detail : reason, 'end')
    throw end
  }
  function* ask(p, kind, label, options = [], extra = {}) {
    return yield { actor: p.id, kind, label, options, ...extra }
  }
  const attack = (p) => p.field?.role === '攻'
  const guard = (p) => p.field?.role === '守'
  const broken = () => b.sides.some((p) => has(p, 65))
  const matches = (p, x, t) => {
    if (!x) return false
    if (x.n >= 100) return false
    return type(x) === t || (type(x) === '神明' && t !== '冥府')
  }
  const domain = (p, t) => (x) => matches(p, x, t)
  const resident = (p, n) => p.bar.filter((x) => x.n === n && !x.intruder && !x.goldStatue)
  const layers = (p, n) => resident(p, n).length
  const types = (p) => new Set(p.bar.filter((x) => !x.intruder).map(type)).size
  const active = (p) => p.field && !p.field.leaving && p.field.def > 0
  const usable = (p, x, key, max) => ready(p, physical(x, key), max)
  const trigger = (p, x, key, max) => use(p, physical(x, key), max)
  const liveBonuses = new WeakMap()
  function updateWall(p) {
    if (guard(p) && p.field.origin < 100 && has(p, 16) && use(p, 'wall', 6)) buff(p, oracle(16), 0, 1)
  }
  function refreshAuras(p) {
    if (!active(p)) return
    const f = p.field
    let granted = liveBonuses.get(f)
    if (!granted) liveBonuses.set(f, (granted = new Map()))
    function maintain(source, a, d) {
      const prev = granted.get(source)
      if (prev?.a === a && prev.d === d) return
      if (!prev && !a && !d) return
      const atk = f.atk - (prev?.attack || 0)
      const max = f.max - (prev?.defense || 0)
      const sun = buff(p, source, a, d, prev)
      if (!a && !d) granted.delete(source)
      else
        granted.set(source, {
          a,
          d,
          attack: f.atk - atk,
          defense: f.max - max,
          sunA: sun?.extraA || 0,
          sunD: sun?.extraD || 0,
        })
    }
    const kindlingBoost = layers(p, 36) && (f.origin >= 100 || f.gear.length) ? layers(p, 36) : 0
    maintain(aura(36), kindlingBoost, 0)
    const apolloBoost = layers(p, 45) && matches(p, f, '烈焰') ? layers(p, 45) * 2 : 0
    maintain(aura(45) + ' · 烈焰', apolloBoost, apolloBoost)
    const amphitriteBoost = layers(p, 29) && matches(p, f, '海洋') ? layers(p, 29) : 0
    maintain(aura(29), amphitriteBoost, amphitriteBoost)
    const persephone = dark(f) ? p.exit.filter(is(89)).length : 0
    maintain('冥响 · ' + name(89), persephone, persephone)
    if (f.origin >= 100) return
    maintain(aura(0), 0, matches(p, f, '凡人') ? layers(p, 0) : 0)
    if (has(p, 45)) {
      const boost = Number(all(p).some((y) => !y.intruder && C[y.n].rarity === 'SSR'))
      maintain(oracle(45), boost, boost)
    }
    if (has(p, 67)) {
      const dual = Number(f.gear.length >= 2)
      maintain(oracle(67), dual, dual)
    }
  }
  function permanent(p, source, a, d = a) {
    if (!active(p)) return
    enhance(p.field.card, source, a, d, true)
    p.field.permanentDefense += d
    buff(p, source, a, d)
  }
  function lightning(p, layers) {
    if (!layers) return
    p.lightning += layers
    log(p, '雷荷 +' + layers + ' · 现有 ' + p.lightning + ' 层', 'relay')
  }
  function tides(p, amount = 0) {
    p.tide += amount
    if (p.tide >= 2 && active(p) && p.field.origin < 100) {
      const bonus = Math.floor(p.tide / 2)
      p.tide %= 2
      buff(p, '阵营 · 潮汐', bonus)
      log(p, '潮汐 · +' + bonus + '/+' + bonus, 'relay')
    }
  }
  function* discharge(p, k) {
    if (!k) return
    check(k <= p.lightning)
    p.lightning -= k
    p.discharged += k
    log(p, '消耗 ' + k + ' 层雷荷')
    if (layers(p, 14)) buff(p, aura(14), layers(p, 14), 0)
    if (has(p, 53)) {
      yield* bolt(p, k, 1, hex[53].name)
    }
  }
  const heal = (p, amount, source) => {
    const f = p.field
    if (!f || f.def <= 0 || f.def === f.max) return
    const healed = Math.min(amount, f.max - f.def)
    changeDefense(f, '回复 · ' + source, amount)
    log(p, source + ' · 回复防御至 ' + f.def, 'relay', f.n, { healed })
  }
  function reduce(p, value, source, min = 1) {
    const f = p.field
    if (f?.def > min) changeDefense(f, '削防 · ' + source, -Math.min(value, f.def - min))
  }
  const isShield = (n) => n === 104 || n === 120
  const weaponPierce = (p) => p.field.gear.some((n) => [101, 111].includes(n))
  function silence(p) {
    if (!active(p) || p.field.origin >= 100) return
    const f = p.field
    f.silent = true
    f.skill = -1
    f.armored = false
    f.pierce = !!(f.externalPierce || weaponPierce(p))
    f.innatePierce = !!f.externalPierce
    if (!f.externalImmune && !f.gear.some(isShield)) f.immune = false
    log(p, '沉默 · 角色技能失效', 'mute')
    checkLimits(p)
  }
  function petrify(p) {
    if (!active(p) || has(p, 52) || p.field.origin >= 100) return
    const f = p.field
    if (!f.stone && f.atk > 1) buff(p, '状态 · 石化', Math.max(1, Math.floor(f.atk / 2)) - f.atk, 0)
    f.stone = true
    log(p, '石化 · 战斗易伤，战败独占一席', 'mute')
  }
  function measure(p) {
    const seats = groups(p)
    p.slots = seats.length
    // Version 4 fixes every player's barrier at nine seats. Card and hex effects
    // can rearrange or merge seats, but they cannot change this capacity.
    p.limit = barrierSlots
    p.metrics[0] = Math.max(p.metrics[0], ...seats.map((g) => g.length))
  }
  function checkLimits(p) {
    measure(p)
    if (!p.crossing && p.slots > p.limit) {
      if (p.forced) foe(p).metrics[4]++
      lose(p, '结界爆库', '结界占用 ' + p.slots + ' 席，超过上限 ' + p.limit + ' 席')
    }
  }
  function* choose(p, label, ...options) {
    if (options.length < 2) return 0
    return yield* ask(p, 'choose', label, options)
  }
  function* yes(p, label, action = '发动') {
    return (yield* choose(p, label, '跳过', action)) === 1
  }
  // Preserve the exact option indices, including identical cards in a seat.
  const optionsFor = (arr) => ({
    cards: arr.map((x) => x.n),
    // Equipped items wrap the physical card and may have a promoted skill.
    usage: arr.map((x) => cardUsage(b, x.card ?? x, x.n)),
  })
  function* target(p, label, arr, optional = false, { kind = 'target', tags, incoming, chosen = [] } = {}) {
    if (!arr.length) return null
    if (arr.length === 1 && !optional) return arr[0]
    tags ??= arr.map((x) => {
      for (const s of b.sides) {
        const prefix = s === p ? '' : '敌方'
        if (s.bar.includes(x))
          return (
            prefix +
            '结界 ' +
            (groups(s).findIndex((g) => g.includes(x)) + 1) +
            ' 席 · ' +
            row(s, x).length +
            ' 张'
          )
        if (s.exit.includes(x)) return prefix + '退场'
        if (s.hand.includes(x)) return '手牌'
        if (s.spent.includes(x)) return '失灵'
        if (s.deck.includes(x)) return prefix + '牌库'
      }
      return ''
    })
    // Only annotate a real move. Borrowing or copying a skill leaves its source in place.
    const leaving = /摆渡|移入退场区|焚毁|潜航|逆流|回到牌顶|塞入对手|双生海卫/.test(label)
    const seats = leaving || incoming ? arr.map((x) => {
      if (!p.bar.includes(x)) return null
      const rest = row(p, x).filter((y) => y !== x && !chosen.includes(y))
      const frees = label.includes('整席') || rest.every(is(56))
      return { frees, left: frees ? 0 : rest.length }
    }) : []
    const i = yield* ask(
      p,
      kind,
      label,
      arr.map((x) => name(x.n)).concat(optional ? [kind === 'equip' ? '暂不装备' : '跳过'] : []),
      { ...optionsFor(arr), tags, incoming: incoming?.n, seats: seats.some(Boolean) ? seats : undefined },
    )
    return arr[i] ?? null
  }
  function* select(p, label, arr, num, min = 0) {
    const chosen = []
    while (arr.length && chosen.length < num) {
      const x = yield* target(p, label + ' · 第 ' + (chosen.length + 1) + ' 张', arr, chosen.length >= min, { chosen })
      if (!x) break
      chosen.push(x)
      arr = arr.filter((y) => y !== x)
    }
    return chosen
  }
  function* order(p, label, arr) {
    if (arr.length < 2) return arr
    const v = yield* ask(p, 'order', label, [], optionsFor(arr))
    return v.order.map((i) => arr[i])
  }
  function relay(p, source, a = 0, d = 0, mark = '') {
    const label = mark || [a, d].map((v) => (v < 0 ? String(v) : '+' + v)).join('/')
    if (mark && p.marks.some((m) => m.label === mark)) return
    p.marks.push({ source, a, d, label })
    log(p, '神谕接力 · ' + label, 'relay')
  }
  function money(p, amount) {
    const delta = Math.min(amount, p.initialGold + 6 - p.gold)
    if (!delta) return
    p.gold += delta
    log(p, '金币 ' + (delta > 0 ? '+' : '') + delta)
  }
  function spend(p, amount) {
    check(amount <= p.gold, '技能所需金币不足')
    money(p, -amount)
  }
  function roll(p) {
    const n = die()
    log(p, '掷出 ' + n + ' 点', 'dice')
    return n
  }
  function* swapEnds(p) {
    if (p.deck.length < 2) return
    const top = p.deck[0],
      bottom = p.deck.at(-1)
    yield* batch(p, [
      [top, 'bottom'],
      [bottom, 'top'],
    ])
  }
  function* inspected(p) {
    p.control++
    if (p.deck.length < 2) return
    if (p.contract !== false && p.hero === 1 && ready(p, 'star', 2) && p.deck.length >= 2) {
      if (yield* yes(p, '星轨织命 · 顶底对调', '触发潜航和逆流')) {
        use(p, 'star', 2)
        yield* swapEnds(p)
      }
    }
  }
  function* inspect(p, num, label, sink = false) {
    const arr = p.deck.slice(0, num)
    if (!arr.length) return
    const v = yield* ask(p, 'order', label, [], {
      ...optionsFor(arr),
      canSink: sink,
    })
    const sorted = v.order.map((i) => arr[i])
    p.deck.splice(0, arr.length, ...sorted.filter((x) => x !== arr[v.sink]))
    if (v.sink >= 0) yield* move(p, arr[v.sink], 'bottom', label)
    log(p, label + ' · 已整理牌序')
    yield* inspected(p)
  }
  function* inspectFerry(p, label, self) {
    const top = p.deck.slice(0, 3)
    const choices = self ? [...top, self] : top
    const tags = choices.map((x, i) => (x === self ? '本卡' : '牌顶第 ' + (i + 1) + ' 张'))
    const x = yield* target(p, label, choices, true, { tags })
    // A departing card still needs to go through leave() and unequip().
    if (x && x !== self) yield* move(p, x, 'exit')
    if (top.length) yield* inspected(p)
    return x
  }
  function* spy(p, num, label, sink = true, required = false) {
    const q = foe(p),
      arr = q.deck.slice(0, num)
    if (!arr.length) return
    if (sink) yield* move(q, yield* target(p, label + ' · 移至敌方牌底', arr, !required), 'base')
    else yield* ask(p, 'peek', label, ['确认检视'], optionsFor(arr))
  }
  function cut(p) {
    p.deck = shuffle(p.deck, rand)
    log(p, '洗切牌库')
  }
  function* search(p, label, optional = false) {
    // Never disclose physical deck order through a search, even for ties.
    const arr = p.deck.slice().sort((x, y) => x.n - y.n || x.uid - y.uid)
    if (!arr.length) return
    const tags = arr.map((x) => {
      const mods = charges.get(x) || []
      return [
        C[x.n].attack + mods.reduce((s, c) => s + c.atk, 0),
        C[x.n].defense + mods.reduce((s, c) => s + c.def, 0),
      ].join('/')
    })
    const i = yield* ask(
      p,
      'target',
      label + ' · 图鉴顺序',
      arr.map((x) => name(x.n)).concat(optional ? ['跳过'] : []),
      { ...optionsFor(arr), tags },
    )
    return arr[i]
  }
  // 'top', 'bottom' and 'exit' denote 逆流, 潜航 and 摆渡. Plain
  // placements (front/base/grave) never fire these three named effects.
  function* batch(p, steps, pending) {
    const hooks = pending ?? []
    for (const [x, to, source, a, d] of steps)
      if (x && (p.deck.includes(x) || all(p).includes(x))) yield* move(p, x, to, source, a, d, hooks)
    if (!pending) for (const hook of hooks) yield* hook()
  }
  function* move(p, x, to, source = '轮转 · 回库', a = 0, d = a, hooks = null, burner = null) {
    if (!x) return
    const fromBar = p.bar.includes(x),
      fromExit = p.exit.includes(x)
    const group = fromBar ? row(p, x) : []
    const intruder = x.intruder
    for (const zone of [p.deck, p.bar, p.exit]) take(zone, x)
    if (fromBar) {
      if (group.length === 1) p.lastClear = { turn: b.turn, n: x.n }
      delete x.stone
      delete x.seat
      delete x.intruder
      delete x.goldStatue
      measure(p)
    }
    const owner = p
    if (intruder) {
      p = foe(p)
    }
    const q = foe(p)
    const returned = ['top', 'front', 'bottom', 'base', 'second'].includes(to)
    let enteredExit = false
    if (returned) {
      if (fromBar || fromExit) p.metrics[3]++
      enhance(x, source, a, d, true)
      if (to === 'bottom' || to === 'base') p.deck.push(x)
      else p.deck.splice(to === 'second' ? 1 : 0, 0, x)
    } else if (to === 'remove') {
      p.removed.push(x)
      b.removals++
      if (source.includes('焚毁')) b.burns = (b.burns || 0) + 1
      log(p, name(x.n) + ' · 本战移除', 'leave', x.n)
    } else if (to === 'send') {
      x.intruder = true
      x.stone = true
      yield* barrier(q, x)
    } else if (x.n >= 100) {
      yield* spirit(p, x, hooks)
      return
    } else if (to === 'bar' && !isTalos(x.n) && x.n !== 97) {
      yield* barrier(p, x)
    } else {
      enteredExit = true
      p.exit.push(x)
      log(p, name(x.n) + (to === 'exit' ? ' · 摆渡' : ' · 进入退场区'), 'leave', x.n)
    }
    const after = function* () {
      refreshAuras(p)
      if (p !== owner) refreshAuras(owner)
      if (to === 'send') refreshAuras(q)
      if (fromExit && returned) {
        p.returns++
        p.metrics[2]++
        for (const oak of resident(p, 47)) enhance(x, aura(47), 1, 1, true)
        if (has(p, 26) && p.spent.length && use(p, 'sunForge', 2))
          yield* forge(p, yield* target(p, hex[26].name, p.spent))
        if (has(p, 56) && p.returns % 3 === 0 && use(p, 'tree', 2)) {
          relay(p, hex[56].name, 0, 0, '双倍登场')
        }
      }
      if (to === 'remove') {
        if (source.includes('焚毁')) yield* phoenix(burner ?? p)
      } else if (to === 'top' || to === 'bottom') {
        const reverse = to === 'top'
        p.metrics[2]++
        log(p, (reverse ? '逆流' : '潜航') + ' · ' + name(x.n), 'relay', x.n)
        for (const y of p.bar.filter((y) => !y.intruder && !y.goldStatue)) {
          if (y.n === 25) tides(p, 1)
        }
        if (reverse) yield* onReverse(p, x)
        else yield* onDive(p, x)
      } else if (enteredExit) {
        yield* buried(p, x, to === 'exit')
      }
      if (fromBar) {
        for (const y of group) {
          if (y === x || y.n !== 56 || !owner.bar.includes(y)) continue
          if (to === 'exit' && usable(owner, y, 'love')) {
            const z = yield* recover(owner, owner.exit.filter(not(56)), 0, 0, true, '爱神 · 逆流')
            if (z) trigger(owner, y, 'love')
          }
          if (row(owner, y).every(is(56))) yield* move(owner, y, 'exit')
        }
      }
      checkLimits(owner)
      if (owner !== p) checkLimits(p)
    }
    if (hooks) hooks.push(after)
    else yield* after()
    return x
  }
  function* onDive(p, x) {
    const q = foe(p)
    if (x.n === 27) {
      if (active(q)) {
        buff(q, skill(27), -2, -2)
        if (q.field?.def <= 0 && !q.field.leaving) {
          const wasGuard = guard(q)
          yield* leave(q, null, false, true)
          if (wasGuard) yield* replacement(q)
        }
      }
    }
    if (x.n === 30 && usable(p, x, 'whirlpool') && p.bar.length) {
      const y = yield* target(p, '卡律布狄斯 · 摆渡结界牌', p.bar, true)
      if (y) {
        trigger(p, x, 'whirlpool')
        yield* move(p, y, 'exit')
      }
    }
    if (x.n === 34) {
      enhance(x, skill(34), 2, 2, true)
    }
    if (x.n === 33) {
      enhance(x, skill(33), 2, 2, true)
      if (q.deck.length && !has(q, 52) && trigger(p, x, 'krakenPull', 2)) {
        const y = q.deck[0]
        if (y.n >= 100) {
          take(q.deck, y)
          q.hand.push(y)
          log(q, name(y.n) + ' · 克拉肯拖入手牌', 'relay', y.n)
        } else yield* stuff(p, y)
      }
    }
  }
  function* onReverse(p, x) {
    if (has(p, 8) && use(p, 'monsoon', 3)) enhance(x, oracle(8), 2, 1)
    if (has(p, 24) && ready(p, 'triad', 2)) {
      const y = yield* target(p, hex[24].name + ' · 退场牌潜航', p.exit, true)
      if (y) {
        use(p, 'triad', 2)
        yield* move(p, y, 'bottom')
      }
    }
    if (x.n === 26) {
      enhance(x, skill(26), 3, 3)
    }
    if (x.n === 32) {
      enhance(x, skill(32), 2, 2, true)
      x.nextEntryPierce = true
    }
    if (x.n === 34 && usable(p, x, 'hydraReverse')) {
      const y = yield* target(p, '许德拉 · 焚毁敌方牌', foe(p).bar.concat(foe(p).exit), true)
      if (y) {
        trigger(p, x, 'hydraReverse')
        p.burns++
        log(p, '焚毁 · ' + name(y.n), 'burn', y.n)
        yield* move(foe(p), y, 'remove', '许德拉 · 焚毁', 0, 0, null, p)
        yield* flare(p)
      }
    }
    if (x.n === 35 && usable(p, x, 'reverse35') && p.spent.length) {
      const y = yield* target(p, '波塞冬 · 充能失灵神器', p.spent, true)
      if (y) {
        trigger(p, x, 'reverse35')
        yield* chargeAndReact(p, y)
      }
    }
    if (x.n === 54) {
      enhance(x, skill(54), 2, 1, true)
      x.pierce = true
    }
    if (
      has(p, 28) &&
      guard(p) &&
      active(p) &&
      x.n < 100 &&
      ready(p, 'jump', 2) &&
      p.deck.includes(x) &&
      (yield* yes(p, hex[28].name + ' · ' + name(x.n), '换位跃出'))
    ) {
      use(p, 'jump', 2)
      log(p, '深海鱼雷舱 · 换守', 'bond', x.n)
      yield* leave(p, 'bottom')
      yield* reveal(p, false, p.deck.includes(x) ? x : null)
    }
  }
  function* reverse(p, a = 0, source = '逆流') {
    return yield* move(p, p.deck.at(-1), 'top', source, a)
  }
  function* buried(p, x, ferry) {
    const q = foe(p)
    if (x.n === 76 && p.exit.includes(x) && trigger(p, x, 'hebe', 2)) yield* move(p, x, 'top', skill(76), 1)
    if (x.n === 94 && p.exit.includes(x) && trigger(p, x, 'restart')) {
      log(p, '塔罗斯 · 重启', 'relay', x.n)
      yield* move(p, x, 'second')
    }
    if (!ferry) return
    if (has(p, 25)) {
      const z = p.exit.find(domain(p, '自然'))
      if (z && use(p, 'seasons', 3)) yield* move(p, z, 'top')
    }
    if (x.n === 50 && usable(p, x, 'wood')) {
      if (
        yield* recover(
          p,
          p.exit.filter((y) => y.n !== 50 && low(y)),
          0,
          0,
          true,
          '林地精灵 · 逆流 N/R',
        )
      )
        trigger(p, x, 'wood')
    }
    if (x.n === 81) yield* direct(p, 4, name(81))
    if (x.n === 86 && usable(p, x, 'lethe')) {
      const y = yield* target(p, '勒忒 · 逆流己方退场牌', p.exit, true)
      if (y) {
        trigger(p, x, 'lethe')
        yield* move(p, y, 'top')
      }
    }
    if (x.n === 87 && usable(p, x, 'minos')) {
      const y = yield* target(p, '米诺斯 · 摆渡敌方结界牌', q.bar, true)
      if (y) {
        trigger(p, x, 'minos')
        yield* move(q, y, 'exit')
      }
    }
  }
  function* phoenix(p) {
    for (const x of p.exit.filter(is(43)))
      if (p.exit.includes(x)) {
        yield* move(p, x, 'top', skill(43), 2, 2)
      }
  }
  function* apollo(p) {
    for (const y of resident(p, 45)) {
      if (!active(foe(p))) break
      yield* direct(p, 1, '太阳神·阿波罗')
    }
  }
  function* flare(p) {
    if (has(p, 55) && active(foe(p)) && use(p, 'flare' + b.turn, 2)) yield* direct(p, 2, hex[55].name)
  }
  function* embers(p) {
    if (has(p, 49) && foe(p).deck.length && use(p, 'ember', oracleLimits.embers)) yield* burn(p)
  }
  function* burn(p, bottom = false) {
    const q = foe(p),
      x = q.deck.at(bottom ? -1 : 0)
    if (!x) return
    p.burns++
    log(p, '焚毁 · ' + name(x.n), 'burn', x.n)
    yield* move(q, x, 'remove', '焚毁', 0, 0, null, p)
    yield* flare(p)
    return x
  }
  function* stuff(p, x = foe(p).deck[0]) {
    const q = foe(p)
    if (!x || has(q, 52)) return
    q.forced = true
    yield* move(q, x, 'bar')
    q.forced = false
    return x
  }
  function* recover(p, arr = p.exit, a = 0, d = a, opt = false, label = '选择回到牌顶的卡牌') {
    const x = yield* target(p, label, arr, opt)
    yield* move(p, x, 'top', '回春 · ' + (p.field ? name(p.field.n) : '复苏'), a, d)
    return x
  }
  function* clear(p, opt = true, arr = p.bar, to = 'exit', label) {
    const x = yield* target(p, label || '选择一张' + (to === 'exit' ? '移入退场区' : '本战移除'), arr, opt)
    const before = p.resolvingCost
    if (x && opt) p.resolvingCost = true
    yield* move(p, x, to)
    p.resolvingCost = before
    return x
  }
  function mergeOptions(p) {
    const valid = groups(p).filter((g) => g.every((x) => !x.intruder))
    // Two statues of the same character still have the same name.
    const partners = (group) => valid.filter((other) => other !== group && other[0].n !== group[0].n)
    return { partners, candidates: valid.filter((group) => partners(group).length) }
  }
  function* merge(p) {
    const { partners, candidates } = mergeOptions(p)
    if (!candidates.length) return false
    const first = yield* target(
      p,
      '合席 · 选择移出的席位',
      candidates.map((g) => g[0]),
    )
    if (!first) return false
    const second = yield* target(
      p,
      '选择共同驻守的席位',
      partners(candidates.find((group) => group[0] === first)).map((group) => group[0]),
    )
    p.lastClear = { turn: b.turn, n: first.n }
    for (const x of [...row(p, first), ...row(p, second)]) {
      x.seat = second.seat
      x.stone = false
    }
    measure(p)
    return true
  }
  function* barrier(p, x) {
    const seats = groups(p)
    let group = x.stone ? null : seats.find((g) => shared(p, x, g))
    if (x.n === 56 && !x.stone) {
      const host = yield* target(
        p,
        '爱神 · 选择附着席位',
        seats.filter((g) => g.every((y) => !y.stone)).map((g) => g[0]),
      )
      if (!host) return yield* move(p, x, 'exit')
      group = row(p, host)
    }
    if (!group && !p.crossing && has(p, 60) && seats.length >= 4 && use(p, 'conveyor', 2)) {
      yield* batch(
        p,
        seats[0].map((y) => [y, 'exit']),
      )
    }
    x.seat = group?.[0].seat ?? ++p.nextSeat
    p.bar.push(x)
    if (!group) p.lastSeat = { turn: b.turn, n: x.n, forced: !!x.intruder || !!x.stone || !!p.forced }
    log(p, name(x.n) + ' · ' + (x.stone ? '独占新席' : group ? '叠席' : '进入结界'), 'leave', x.n)
    checkLimits(p)
    if (!p.crossing) trade(p)
  }
  function trade(p) {
    if (has(p, 10) && p.slots >= 3 && use(p, 'trade')) money(p, 2)
  }
  function charge(p, x) {
    if (!x) return
    take(p.spent, x)
    p.hand.push(x)
    p.metrics[1]++
    log(p, '充能 · ' + name(x.n), 'relay', x.n)
    return x
  }
  function* lavaHound(p) {
    // Each resident hound responds independently to a charge or forge.
    for (const y of resident(p, 37)) {
      const arr = p.deck.slice(-3)
      if (!arr.length) break
      const chosen = yield* target(p, '熔岩猎犬 · 牌底逆流', arr)
      if (!chosen) break
      yield* move(p, chosen, 'top', skill(37))
      yield* inspected(p)
    }
  }
  function* chargeAndReact(p, x) {
    if (!x) return
    charge(p, x)
    yield* apollo(p)
    yield* lavaHound(p)
    return x
  }
  function* forge(p, x, a = 0) {
    if (!x) return
    take(p.spent, x)
    take(p.hand, x)
    log(p, '铸灵 · ' + name(x.n) + ' 置底', 'relay', x.n)
    p.metrics[1]++
    p.metrics[3]++
    enhance(x, '铸灵 · ' + name(x.n), a)
    yield* move(p, x, 'bottom')
    yield* apollo(p)
    yield* lavaHound(p)
    return x
  }
  function* spent(p, x) {
    p.spent.push(x)
    log(p, '失去灵力 · ' + name(x.n), 'leave', x.n)
    if (earth.includes(x.n) && has(p, 2) && use(p, 'fireTotem')) yield* forge(p, x)
    if (heaven.includes(x.n) && has(p, 68) && use(p, 'armory')) yield* chargeAndReact(p, x)
    yield* embers(p)
  }
  function* spirit(p, x, hooks = null) {
    // Hand placement belongs to the move. The return skill waits for the
    // other cards selected by the same effect to finish moving.
    p.hand.push(x)
    if (hooks) hooks.push(() => returnSkill(p, x))
    else yield* returnSkill(p, x)
  }
  function* returnSkill(p, x) {
    const n = x.n,
      q = foe(p),
      label = name(n)
    const times = has(p, 69) || (has(p, 42) && use(p, 'firstSpirit')) ? 2 : 1
    for (let i = 0; i < times; i++) {
      p.metrics[1]++
      log(p, '器灵归手 · ' + label, 'relay', n)
      switch (n) {
        case 100:
          yield* inspect(p, 3, label)
          break
        case 101:
        case 111:
          relay(p, label, 0, 0, '穿透')
          break
        case 102:
          if (usable(p, x, 'helmReturn') && p.deck.length) {
            const y = yield* clear(p, true, p.deck.slice(0, 1), 'exit', label + ' · 摆渡牌顶')
            if (y) trigger(p, x, 'helmReturn')
          }
          break
        case 122:
          yield* clear(p, true)
          break
        case 103:
          lightning(p, 2)
          break
        case 108:
          yield* sinkOne(p, 2, label)
          break
        case 104:
          yield* reverse(p, 0, equipment(n))
          break
        case 113: {
          const list = p.deck.slice(-3)
          if (ready(p, physical(x, 'return113')) && list.length) {
            const y = yield* target(p, label + ' · 牌底逆流', list, true)
            if (y) {
              use(p, physical(x, 'return113'))
              yield* move(p, y, 'top', equipment(n))
            }
            yield* inspected(p)
          }
          break
        }
        case 123:
          if (ready(p, physical(x, 'fateReturn')) && p.bar.length) {
            const y = yield* target(p, label + ' · 摆渡结界牌', p.bar, true)
            if (y) {
              use(p, physical(x, 'fateReturn'))
              yield* move(p, y, 'exit', equipment(n))
            }
          }
          break
        case 105:
          yield* burn(p)
          break
        case 106:
          yield* clear(p, true)
          break
        case 116:
          yield* inspectFerry(p, label + ' · 摆渡')
          break
        case 107:
          relay(p, label, 0, 3)
          break
        case 124:
          p.freeSwap = (p.freeSwap || 0) + 1
          break
        case 109:
        case 125:
          relay(p, label, 2, 2)
          break
        case 110:
          yield* move(p, p.deck.at(-1), 'exit')
          break
        case 112:
          relay(p, label, 3, 1)
          break
        case 114:
          if (ready(p, physical(x, 'return114'))) {
            const list = p.deck.slice(0, 3)
            const y = yield* target(p, label + ' · 牌顶潜航', list, true)
            if (y) {
              use(p, physical(x, 'return114'))
              yield* move(p, y, 'bottom', equipment(n))
            }
            yield* inspected(p)
          }
          break
        case 115: {
          const y = yield* target(p, label + ' · 铸灵', p.spent, true)
          if (y) yield* forge(p, y)
          break
        }
        case 126: {
          const y = yield* target(
            p,
            label + ' · 召回器灵',
            p.deck.filter((z) => z.n >= 100),
            true,
          )
          if (y) yield* move(p, y, 'bar')
          break
        }
        case 120:
          yield* direct(p, 2, label)
          break
        case 117:
          yield* recover(p, p.exit, 0, 0, true)
          break
        case 118:
          yield* move(p, yield* target(p, label + ' · 退场牌潜航', p.exit, true), 'bottom')
          break
        case 119:
          if (active(q) && q.field.origin < 100) petrify(q)
          else q.stoneNext = true
          break
        case 121:
          if (trigger(p, x, 'aegis')) relay(p, label, 0, 0, '双倍登场')
          break
      }
    }
  }
  function* sinkOne(p, count, label, bonus = 0) {
    const list = p.deck.slice(0, count)
    if (!list.length) return false
    const x = yield* target(p, label + ' · 牌顶潜航', list, true)
    if (x) yield* move(p, x, 'bottom', label, bonus)
    yield* inspected(p)
  }
  function* equip(p, x) {
    if (!x || !active(p)) return
    take(p.hand, x)
    take(p.spent, x)
    const f = p.field,
      q = foe(p)
    let n = x.n
    if (f.skill === 10 && earth.includes(n)) {
      const opts = heaven.filter((k) => C[k].category === type(x))
      n = opts[yield* choose(p, '借神兵 · 升格本件神器', ...opts.map(name))]
    }
    const source = equipment(n)
    const { attack: a, defense: d } = C[n].equip
    buff(p, source, a, d)
    f.items.push({ n, card: x })
    f.gear.push(n)
    f.everEquipped = true
    log(p, '装备 · ' + name(n), 'equip', n)
    refreshAuras(p)
    if (f.skill === 11 && f.gear.length >= 2) f.pierce = true
    switch (n) {
      case 100:
        yield* spy(p, 2, name(n))
        break
      case 101:
        f.pierce = true
        break
      case 103:
        if (guard(q)) yield* direct(p, 2, name(n))
        break
      case 104:
        f.immune = !broken()
        break
      case 106:
        yield* recover(p, p.exit.filter(low), 0, 0, true)
        break
      case 109:
        yield* inspect(p, 3, name(n))
        break
      case 110:
        yield* clear(p)
        break
      case 111:
        lightning(p, 2)
        f.pierce = true
        break
      case 114:
        f.lock = !broken()
        break
      case 115: {
        const list = p.deck.slice(-3)
        const y = yield* target(p, '赫菲斯托斯锻炉 · 牌底逆流', list, true)
        if (y) yield* move(p, y, 'top', source)
        if (list.length) yield* inspected(p)
        break
      }
      case 116: {
        const y = yield* target(p, '日神战车 · 焚毁退场牌', p.exit, true)
        if (y) {
          p.burns++
          yield* move(p, y, 'remove', '焚毁', 0, 0, null, p)
          yield* flare(p)
          if (active(p) && p.field === f) yield* direct(p, 4, name(n))
        }
        break
      }
      case 117: {
        if (!p.deck.length) break
        const list = yield* select(p, '丰饶之角 · 牌顶摆渡', p.deck.slice(0, 3), 2)
        yield* batch(
          p,
          list.map((y) => [y, 'exit']),
        )
        yield* inspected(p)
        break
      }
      case 119:
        petrify(q)
        buff(p, source, Math.min(3, Math.floor(q.slots / 2)))
        break
      case 120:
        permanent(p, source, 1, 2)
        f.immune = !broken()
        break
      case 121:
        yield* copy(p, n)
        break
      case 122: {
        if (usable(p, x, 'ruby')) {
          const list = yield* select(p, '红石榴 · 依次逆流，后选先出', p.exit, 2)
          if (list.length) {
            trigger(p, x, 'ruby')
            yield* batch(
              p,
              list.map((y) => [y, 'top']),
            )
          }
        }
        break
      }
      case 123: {
        if (usable(p, x, 'fateEquip') && p.exit.length) {
          const y = yield* target(p, '命运纺锤 · 退场牌潜航', p.exit, true)
          if (y) {
            trigger(p, x, 'fateEquip')
            yield* move(p, y, 'bottom', source)
          }
        }
        break
      }
      case 124:
        permanent(p, source, 0, 1)
        break
      case 125:
        if (guard(q) && active(q)) {
          const lowered = Math.max(1, q.field.def - 3)
          const capped = q.field.def > q.field.atk ? Math.max(1, Math.min(lowered, q.field.atk)) : lowered
          reduce(q, q.field.def - capped, name(n), 1)
        }
        break
      case 126:
        if (usable(p, x, 'hammer') && p.spent.length) {
          const y = yield* target(p, '神锤 · 充能', p.spent, true)
          if (y) {
            trigger(p, x, 'hammer')
            yield* chargeAndReact(p, y)
          }
        }
        break
    }
    yield* apollo(p)
  }
  function* unequip(p, f, refund = false) {
    let recast
    const bounce = f.skill === 94
    // Charging an item can interrupt departure with a new defensive flip.
    // Detach it before its reactions so it only appears in its new zone.
    while (f.items.length) {
      const item = f.items.shift()
      f.gear.shift()
      const x = item.card
      if (refund || bounce) p.hand.push(x)
      else if (f.skill === 9 && !x.passed) {
        x.passed = true
        p.legacy.push(x)
      } else {
        // A pass or an automatic return isn't a failed item. Don't spend
        // one of the two host departures on either of those events.
        recast ??= f.origin < 100 && has(p, 43) && use(p, 'recast', 2)
        if (recast) yield* forge(p, x)
        else yield* spent(p, x)
      }
    }
  }
  function assign(p, a, d, source) {
    const f = p.field
    if (!f) return
    const delta = d - f.def
    record(f.buffs, source, a - f.atk, delta)
    f.atk = a
    f.max += delta
    f.def = d
  }
  function mirror(p) {
    p.field.copied = true
  }
  function* copy(p, mode) {
    const f = p.field,
      q = foe(p)
    const pool = all(p)
      .concat(mode === 96 ? p.deck.slice(-1) : mode === 121 ? [] : q.bar)
      .filter((x) => x.n < 100 && C[x.n].rarity !== 'SP' && (mode !== 77 || x.n !== 77))
    const label = mode === 121 ? '重塑' : mode === 77 ? '效仿' : '拟态'
    const x = yield* target(p, label + ' · 选择技能来源', pool, mode === 121)
    if (!x) {
      if (mode !== 77 && mode !== 121) permanent(p, '神力溢流 · ' + name(mode), 2)
      return false
    }
    if (mode === 96) p.mimics++
    if (mode !== 77) {
      f.n = f.skill = x.n
      if (innatePierce(x.n)) f.pierce = f.printedPierce = true
    }
    if (mode === 121) {
      const a = C[x.n].attack,
        d = C[x.n].defense
      if (f.origin < 100) f.card.n = x.n
      f.atk += a - f.base.atk
      f.max += d - f.base.def
      f.def += d - f.base.def
      f.permanentDefense += d - f.base.def
      f.base = { atk: a, def: d }
      if (f.atk < 0 || f.def < 1) assign(p, Math.max(0, f.atk), Math.max(1, f.def), '重塑 · ' + name(x.n))
    }
    refreshAuras(p)
    mirror(p)
    log(p, label + ' · ' + name(x.n), 'bond', x.n)
    yield* entries(p, x.n, mode === 97 || (mode === 96 && f.twice), true)
    return true
  }
  function* entries(p, n, twice = false, copied = false) {
    const f = p.field
    for (let i = 0; i < (twice ? 2 : 1) && p.field === f && active(p) && !f.silent; i++) {
      const success = yield* entry(p, n)
      if (p.field !== f || !active(p)) return
      if (success === false && (i || copied)) permanent(p, '神力溢流 · ' + name(n), 2)
      if (attack(p)) yield* settleHits(p)
    }
  }
  function* entry(p, n) {
    const f = p.field,
      q = foe(p),
      own = skill(n),
      label = name(n),
      card = f.card
    const present = () => p.field === f && active(p)
    const add = (a, d = a) => present() && buff(p, own, a, d)
    const top = (k) => p.deck.slice(0, k)
    const defender = () => guard(q) && active(q)
    const can = () => usable(p, card, 'entry' + n)
    const once = () => trigger(p, card, 'entry' + n)
    const other = (x) => x.n !== n && x.n !== f.n
    const targetBar = () => p.bar.filter(other)
    let x, list, num
    switch (n) {
      case 1:
        if (!attack(p) || !q.gold || p.gold >= p.initialGold + 6 || !use(p, 'pirate1', 2)) return false
        money(q, -1)
        money(p, 1)
        break
      case 2:
        return yield* sinkOne(p, 3, label)
      case 3:
        if (yield* yes(p, '决死冲锋 · 交战后移除', '冲锋 +3/2')) {
          f.suicide = true
          add(3, 2)
        }
        break
      case 5:
        if (!p.deck.length) return false
        yield* reverse(p, 1, own)
        break
      case 6:
        if (!p.deck.length) return false
        yield* inspectFerry(p, label + ' · 摆渡')
        break
      case 8:
        add(formation(p, sparta).filter(sparta).length)
        break
      case 12:
        if (has(q, 52)) return false
        x = yield* target(
          p,
          '伪装 · 塞入对手结界',
          targetBar().filter((y) => !y.intruder),
          true,
        )
        if (x) {
          q.forced = true
          yield* move(p, x, 'send')
          q.forced = false
        }
        break
      case 13:
        if (!p.spent.length) return false
        yield* chargeAndReact(p, yield* target(p, '阿喀琉斯 · 充能', p.spent))
        break
      case 15:
        lightning(p, 2)
        break
      case 16:
        if (!can() || !p.lightning || !targetBar().length) return false
        x = yield* target(p, '风神信使 · 1 雷荷逆流', targetBar(), true)
        if (x) {
          once()
          yield* discharge(p, 1)
          if (present() && p.bar.includes(x)) yield* move(p, x, 'top')
        }
        break
      case 17:
        if (!p.lightning) return false
        if (yield* yes(p, label, '1 雷荷 · +3 攻和穿透')) {
          yield* discharge(p, 1)
          add(3, 0)
          f.pierce = true
        }
        break
      case 19:
        add(Math.min(6, p.discharged), 0)
        if (p.discharged >= 3) f.pierce = true
        break
      case 21:
        if (!p.lightning || !defender()) return false
        if (yield* yes(p, label, '1 雷荷 · 破障并造成2点直伤')) {
          yield* discharge(p, 1)
          if (present() && defender()) {
            q.field.disarmed = true
            q.field.immune = q.field.lock = false
            yield* direct(p, 2, label)
          }
        }
        break
      case 23:
        if (!defender() || !p.lightning) return false
        num = yield* choose(
          p,
          '天雷 · 每层 3 点直伤',
          '跳过',
          ...range(Math.min(3, p.lightning)).map((i) => i + 1 + ' 雷荷'),
        )
        yield* discharge(p, num)
        if (present()) yield* bolt(p, num, 3, '天雷')
        break
      case 24:
        lightning(p, Math.min(3, groups(p).filter((g) => g.length >= 2).length))
        break
      case 28:
        if (!can() || !p.deck.length) return false
        list = randomCards(p)
        x = yield* target(p, label + ' · 随机三张牌潜航', list, true)
        if (x) {
          once()
          yield* move(p, x, 'bottom')
        }
        yield* inspected(p)
        break
      case 29:
        if (!can() || !p.bar.length) return false
        x = yield* target(p, label + ' · 结界牌逆流', p.bar, true)
        if (x) {
          once()
          yield* move(p, x, 'top')
        }
        break
      case 30:
        if (!can() || !p.bar.length) return false
        x = yield* target(p, label + ' · 结界牌潜航', p.bar, true)
        if (x) {
          once()
          yield* move(p, x, 'bottom')
        }
        break
      case 31:
        if (!can() || !p.deck.length) return false
        list = randomCards(p)
        x = yield* target(p, label + ' · 随机三张牌逆流', list, true)
        if (x) {
          once()
          yield* move(p, x, 'top')
        }
        yield* inspected(p)
        break
      case 35: {
        if (!can() || !p.deck.length) return false
        const action = yield* choose(p, label, '逆流', '潜航')
        x = yield* search(p, label + ' · 选择牌', true)
        if (x) {
          once()
          yield* move(p, x, action ? 'bottom' : 'top')
        }
        break
      }
      case 37:
        return false
      case 39: {
        list = top(3)
        const spirits = list.filter((y) => y.n >= 100)
        // Show the complete private inspection even on a miss or an empty deck.
        const choice = yield* ask(
          p,
          'peek',
          label + (spirits.length ? ' · 召回至多1件器灵' : list.length ? ' · 未发现器灵' : ' · 牌库为空'),
          [...spirits.map((y) => '召回' + name(y.n)), spirits.length ? '跳过' : '确认检视'],
          optionsFor(list),
        )
        if (spirits[choice]) yield* move(p, spirits[choice], 'bar')
        if (list.length) yield* inspected(p)
        break
      }
      case 40:
        return false
      case 41:
        list = p.hand.concat(p.spent).filter((y) => y.n >= 100)
        if (!usable(p, card, 'entry41') || !list.length) return false
        x = yield* target(p, '独眼巨人 · 铸灵', list, true)
        if (!x) return false
        trigger(p, card, 'entry41')
        yield* forge(p, x)
        break
      case 42:
        return false
      case 44:
        if (!usable(p, card, 'entry44') || !p.spent.length) return false
        list = yield* select(p, '火神 · 选择失灵神器', p.spent, 2)
        if (!list.length) return false
        once()
        for (const y of list) {
          if (!p.spent.includes(y)) continue
          if (yield* choose(p, label, '充能', '铸灵')) yield* forge(p, y)
          else yield* chargeAndReact(p, y)
        }
        break
      case 45:
        return false
      case 46:
        list = yield* select(
          p,
          '提丰 · 焚毁神器',
          p.hand.concat(p.spent).filter((y) => y.n >= 100),
          2,
        )
        for (const y of list) {
          take(p.hand, y)
          take(p.spent, y)
          p.burns++
          yield* move(p, y, 'remove', '焚毁')
          yield* flare(p)
        }
        for (let i = 0; i < list.length; i++) if (foe(p).deck.length) yield* burn(p)
        add(b.burns || 0, 0)
        break
      case 48:
        if (!p.bar.length && (!can() || !p.exit.some(other))) return false
        yield* clear(p)
        if (can() && present() && (yield* recover(p, p.exit.filter(other), 0, 0, true))) once()
        break
      case 51:
        if (!p.bar.length) return false
        list = yield* select(p, '萨提尔 · 摆渡', p.bar, 2)
        yield* batch(
          p,
          list.map((y) => [y, 'exit']),
        )
        add(list.length)
        break
      case 52:
        if (!can() || !p.exit.length) return false
        if (yield* recover(p, p.exit, 0, 0, true)) once()
        break
      case 53:
        if (!p.exit.length) return false
        list = yield* select(p, '酒神祭司 · 移除退场牌', p.exit, 2)
        yield* batch(
          p,
          list.map((y) => [y, 'remove']),
        )
        if (present()) permanent(p, own, 2 * list.length)
        break
      case 55:
        if (!defender() || !p.returns) return false
        yield* bolt(p, Math.min(6, p.returns), 1, '月影箭')
        break
      case 57:
        if (!can() || !p.exit.length) return false
        list = yield* select(p, '得墨忒耳 · 依次逆流，后选先出', p.exit, 2)
        if (list.length) once()
        yield* batch(
          p,
          list.map((y) => [y, 'top']),
        )
        break
      case 60:
        if (!defender()) return false
        petrify(q)
        break
      case 63:
        if (!can() || !p.bar.length) return false
        x = yield* target(p, label + ' · 吸收基础防御', p.bar, true)
        if (x) {
          once()
          permanent(p, own, 0, Math.floor(C[x.n].defense / 2))
        }
        break
      case 64:
        list = q.deck.slice(0, 2)
        if (!list.length) return false
        if (list.length === 2 && type(list[0]) !== type(list[1]) && !has(q, 52)) {
          x = yield* target(p, '斯芬克斯之谜 · 压入结界', list, true)
          if (x) {
            yield* stuff(p, x)
            break
          }
        } else yield* spy(p, 2, label, false)
        break
      case 65:
        if (!defender() || q.field.def <= 5) return false
        reduce(q, q.field.def - 5, label)
        break
      case 66:
        if (!mergeOptions(p).candidates.length) return false
        if (yield* yes(p, label, '合并2席')) yield* merge(p)
        break
      case 68:
        petrify(q)
        add(Math.min(3, q.slots))
        break
      case 69:
        if (p.deck.length < 2) return false
        if (
          yield* ask(
            p,
            'peek',
            '灶神侍女 · 牌顶与牌底',
            ['保留', '互换'],
            optionsFor([p.deck[0], p.deck.at(-1)]),
          )
        )
          yield* swapEnds(p)
        yield* inspected(p)
        break
      case 70:
        if (!p.deck.length) return false
        yield* move(p, yield* target(p, label + ' · 放入结界', top(3), true), 'bar')
        yield* inspected(p)
        break
      case 71:
        return yield* sinkOne(p, 3, own, 2)
      case 72: {
        if (!can()) return false
        const parity = yield* choose(p, label, '偶数', '奇数')
        if (roll(p) % 2 === parity) {
          once()
          relay(p, label, 0, 0, '双倍登场')
        } else add(2)
        break
      }
      case 73:
        add(Math.min(3, types(p)))
        break
      case 74: {
        if (!can() || !p.deck.length) return false
        list = top(3)
        const roles = list.filter((y) => y.n < 100)
        const choice = yield* ask(
          p,
          'peek',
          '彩虹女神 · 置顶并双倍登场',
          [...roles.map((y) => '第' + (list.indexOf(y) + 1) + '张 · ' + name(y.n)), '跳过'],
          optionsFor(list),
        )
        if (roles[choice]) {
          once()
          roles[choice].double = true
          p.deck.unshift(take(p.deck, roles[choice]))
        }
        yield* inspected(p)
        break
      }
      case 75:
        if (!trigger(p, card, 'wealth', 2)) return false
        money(p, 2)
        break
      case 77:
        if (!can() || f.imitating) return false
        f.imitating = true
        x = yield* copy(p, n)
        delete f.imitating
        if (!x) return false
        once()
        break
      case 79:
        yield* inspect(p, 3, label)
        if (present()) f.immune = f.characterImmune = !broken()
        break
      case 80:
        if (!can() || !p.bar.length) return false
        x = yield* target(
          p,
          '时空回卷 · 整席潜航',
          groups(p).map((g) => g.at(-1)),
          true,
        )
        if (x) {
          once()
          yield* batch(
            p,
            row(p, x).map((y) => [y, 'bottom', own, 2]),
          )
        }
        break
      case 82:
        if (!p.deck.length) return false
        yield* inspectFerry(p, '游荡亡魂 · 检视牌顶并摆渡 1 张')
        break
      case 83:
        add(p.exit.length, 0)
        break
      case 84:
        if (!p.bar.length) return false
        yield* clear(p, true, p.bar, 'exit', '卡戎 · 摆渡己方结界牌')
        break
      case 90:
        if (!can() || !p.exit.length) return false
        list = yield* select(p, '哈迪斯 · 洗回己方退场牌', p.exit, 5)
        if (list.length) {
          once()
          yield* batch(
            p,
            list.map((y) => [y, 'front']),
          )
          cut(p)
        }
        break
      case 95:
        if (!defender() || q.field.origin >= 100 || q.field.golden) return false
        silence(q)
        buff(q, own, -q.field.atk, 0)
        q.field.golden = true
        log(p, '点金之触 · 纯金雕像', 'mute')
        break
      case 96:
      case 97:
        return yield* copy(p, n)
      case 99: {
        const fix = p.gold && (yield* yes(p, '潘多拉魔盒', '1 金指定点数'))
        if (fix) spend(p, 1)
        const value = fix ? 1 + (yield* choose(p, '指定魔盒点数', '1', '2', '3', '4', '5', '6')) : roll(p)
        if (value <= 2) {
          // Both decks are selected before either side resolves return skills.
          const targets = (s) => s.deck.slice(0, 2).map((z) => [z, 'bar'])
          const incoming = targets(q),
            hooks = []
          yield* batch(p, targets(p), hooks)
          if (!has(q, 52)) {
            q.forced = true
            yield* batch(
              q,
              incoming.filter(([z]) => q.deck.includes(z)),
              hooks,
            )
            q.forced = false
          }
          for (const hook of hooks) yield* hook()
          if (present()) relay(p, label, 0, 0, '双倍登场')
        } else if (value <= 4) {
          if (defender()) {
            const a = f.atk,
              d = f.def
            assign(p, Math.min(12, q.field.atk), Math.min(12, q.field.def), own)
            assign(q, Math.min(12, a), Math.min(12, d), own)
          }
        } else {
          yield* recover(p, p.exit.filter(other))
          if (!present()) break
          yield* chargeAndReact(p, yield* target(p, '希望永存 · 充能', p.spent))
          if (once()) money(p, 2)
        }
        break
      }
      default:
        return false
    }
    return true
  }
  function* beforeFlip(p) {
    if (p.contract !== false && p.hero === 1 && ready(p, 'star', 2) && p.deck.length >= 2) {
      if (yield* yes(p, '星轨织命 · 翻牌前顶底对调', '触发潜航和逆流')) {
        use(p, 'star', 2)
        yield* swapEnds(p)
      }
    }
    if (p.contract !== false && p.hero === 2 && ready(p, 'doctor') && p.bar.length) {
      const x = yield* target(p, '冥河手术刀 · 摆渡结界牌', p.bar, true)
      if (x) {
        use(p, 'doctor')
        yield* move(p, x, 'exit')
      }
    }
    if (p.contract !== false && p.hero === 5 && ready(p, 'smith')) {
      const x = yield* target(p, '神匠回炉术 · 铸灵', p.spent, true)
      if (x) {
        use(p, 'smith')
        yield* forge(p, x)
      }
    }
    if (has(p, 29) && ready(p, 'altar', 2)) {
      const x = yield* target(p, '智慧圣坛 · 结界逆流', p.bar, true)
      if (x) {
        use(p, 'altar', 2)
        yield* move(p, x, 'top')
      }
    }
    if (has(p, 72) && ready(p, 'cut', 2) && p.deck.length) {
      if (
        yield* ask(p, 'peek', '剪断命线 · 牌库顶', ['保留', '摆渡并让下一棒双倍登场'], {
          ...optionsFor([p.deck[0]]),
        })
      ) {
        use(p, 'cut', 2)
        yield* move(p, p.deck[0], 'exit')
        relay(p, hex[72].name, 0, 0, '双倍登场')
      }
    }
    if (!p.deck.length) {
      const x = resident(p, 57).find((y) => usable(p, y, 'harvest'))
      if (x) {
        trigger(p, x, 'harvest')
        yield* move(p, x, 'exit')
        const list = yield* select(
          p,
          '丰收救场 · 回库洗切',
          p.exit.filter((y) => y !== x),
          3,
        )
        yield* batch(
          p,
          list.map((y) => [y, 'front']),
        )
        if (list.length) cut(p)
      }
    }
    if (!p.deck.length && has(p, 27) && p.size <= oracleLimits.loopSize && p.exit.length && use(p, 'loop')) {
      const list = yield* select(p, '极简环 · 按登场顺序回库', p.exit, 4, 1)
      yield* batch(
        p,
        list.reverse().map((y) => [y, 'front', oracle(27), 1]),
      )
    }
  }
  function defend(p) {
    const f = p.field
    f.role = '守'
    if (f.assault) buff(p, '转守 · 攻擂加成', -f.assault, 0)
    updateWall(p)
    f.heavy = 0
  }
  function bonuses(p) {
    const f = p.field,
      x = f.card,
      q = foe(p),
      n = f.n
    const pending = charges.get(x) || []
    if (x.nextEntryPierce) {
      f.pierce = true
      if (attack(p)) f.externalPierce = true
      delete x.nextEntryPierce
    }
    f.permanentDefense = f.base.def + pending.filter((c) => c.lasting).reduce((sum, c) => sum + c.def, 0)
    for (const c of pending.sort((a, b) => (a.def < 0) - (b.def < 0))) buff(p, c.source, c.atk, c.def)
    charges.set(
      x,
      pending.filter((c) => c.lasting),
    )
    if (n >= 100) {
      if (has(p, 21)) buff(p, oracle(21), 2)
      refreshAuras(p)
      return
    } else {
      for (const m of p.marks.splice(0)) {
        buff(p, '接力 · ' + m.source, Math.max(1 - f.atk, m.a), m.d)
        if (m.label === '穿透') f.pierce = f.externalPierce = true
        if (m.label === '免疫首次伤害') f.immune = f.externalImmune = !broken()
        if (m.label === '双倍登场') f.twice = true
      }
      if (x.pierce && attack(p)) {
        f.pierce = f.externalPierce = true
        x.pierce = false
      }
      if (x.immune) f.immune = f.externalImmune = !broken()
      if (x.double) f.twice = true
      x.immune = x.double = false
      tides(p)
      if (matches(p, f, '大地')) {
        if (has(p, 4) && use(p, 'earthFirst')) permanent(p, oracle(4), 0, 3)
        if (has(p, 37) && use(p, 'maze', 3)) permanent(p, oracle(37), 0, 2)
      }
      if (has(p, 6) && matches(p, f, '神明')) buff(p, oracle(6), 1)
      if (has(p, 59) && type(f) === '神明' && use(p, 'pantheon', 3)) f.twice = true
      if (has(p, 33) && [3, 7].includes(p.draws)) f.twice = true
      if (C[n].rarity === 'SSR') {
        if (has(p, 44) && trigger(p, x, 'herald')) buff(p, oracle(44), 1, 2)
        if (has(p, 70) && use(p, 'throne', 2)) f.twice = true
        if (has(p, 71) && use(p, 'blood', oracleLimits.bloodline))
          buff(p, oracle(71), Math.min(oracleLimits.bloodBonus, p.ssrs))
      }
      if (C[n].rarity === 'SP') {
        if (has(p, 74)) permanent(p, oracle(74), 2, 2)
      }
      refreshAuras(p)
      if (has(p, 62)) {
        const tier = Math.min(2, Math.floor(p.gold / 10))
        if (tier && use(p, 'treasury', 6)) buff(p, oracle(62), tier)
      }
      if (has(p, 63) && p.forged >= 2 && use(p, 'fleece', 8)) buff(p, oracle(63), 1)
      if (p.democracy && low(f)) {
        p.democracyBuffs = (p.democracyBuffs || 0) + 1
        buff(p, oracle(64), 3)
      }
      if (has(p, 18))
        for (const group of groups(p)) if (group.length >= 2 && shared(p, x, group)) buff(p, oracle(18), 2, 1)
      if (attack(p)) {
        const before = f.atk
        if (has(p, 15) && use(p, 'ares', 6)) buff(p, oracle(15), 1, 0)
        if ((has(p, 50) && q.slots >= 5) || has(p, 65)) f.pierce = f.externalPierce = true
        f.assault = f.atk - before
      } else defend(p)
    }
    if (matches(p, f, '大地') && layers(p, 58)) {
      permanent(p, aura(58), 0, layers(p, 58))
    }
  }
  function* reveal(p, isAttack, forced, flash) {
    const q = foe(p)
    if (!forced && !flash) yield* beforeFlip(p)
    const inverted = has(p, 54) && !flash
    if (!p.deck.length) {
      const purpose = b.overflow ? '抵御穿透' : isAttack ? '攻擂' : '守擂'
      yield* ask(p, 'flip', '需要翻牌' + purpose + ' · 牌库已空', ['确认无牌可翻'])
      if (q.burns) q.metrics[4] = Math.max(q.metrics[4], q.burns)
      lose(p, '牌库耗尽', '需要翻牌' + purpose + '时，牌库已无可用卡牌')
    }
    yield* ask(
      p,
      'flip',
      b.overflow ? '穿透来袭 · 翻牌防守' : (inverted ? '从牌底' : '') + (isAttack ? '翻牌攻擂' : '翻牌守擂'),
      ['翻开卡牌'],
    )
    let x = forced ? take(p.deck, forced) : inverted ? p.deck.pop() : p.deck.shift()
    if (flash) {
      p.metrics[3]++
      yield* move(p, flash, 'top')
    }
    if (x.n < 100 && p.bar.length && !forced) {
      const leon = p.freeSwap || (p.contract !== false && p.hero === 3 && ready(p, 'phalanx', 2))
      const heavy = x.n === 4 && isAttack && ready(p, 'switch', 2)
      const options = p.bar.filter((y) => !y.intruder && (leon || (heavy && matches(p, y, '凡人'))))
      const swap = yield* target(p, leon ? '方阵换防 · 选择代战角色' : '换防 · 选择凡人攻擂', options, true, { incoming: x })
      if (swap) {
        const soldier =
          heavy &&
          matches(p, swap, '凡人') &&
          (!leon || !(yield* choose(p, '选择换防方式', '重装兵换防', '方阵换防')))
        if (soldier) use(p, 'switch', 2)
        else {
          if (p.freeSwap) p.freeSwap--
          else use(p, 'phalanx', 2)
        }
        p.control++
        p.crossing = true
        // The newly flipped card is already resident when reverse triggers.
        // Reserve the outgoing seat until the simultaneous exchange finishes.
        yield* move(p, x, 'bar')
        yield* move(p, swap, 'top')
        take(p.deck, swap)
        p.crossing = false
        checkLimits(p)
        trade(p)
        x = swap
      }
    }
    const n = x.n
    const base = { atk: C[n].attack, def: C[n].defense }
    const f = (p.field = {
      n,
      origin: n,
      card: x,
      skill: n,
      base,
      atk: base.atk,
      def: base.def,
      max: base.def,
      role: isAttack ? '攻' : '守',
      buffs: [],
      defChanges: [],
      gear: [],
      items: [],
      wins: 0,
      kills: 0,
      sunA: 0,
      sunD: 0,
    })
    if (x.uid >= p.side * 1000 && x.uid < p.side * 1000 + p.size) p.appeared[x.uid] = true
    log(p, name(n) + ' · ' + f.role + '擂登场', 'enter', n)
    if (n < 100) {
      p.draws++
      if (has(q, 76) && ['SR', 'SSR', 'SP'].includes(C[n].rarity) && use(q, 'furies', 2)) silence(p)
      if (!f.silent && innatePierce(n)) f.pierce = f.printedPierce = true
    }
    bonuses(p)
    if (n < 100 && p.stoneNext) {
      petrify(p)
      p.stoneNext = false
    }
    if (f.twice || n === 97) log(p, '双倍登场', 'bond')
    if (has(p, 32) && [26, 27].includes(n)) yield* move(p, p.deck.find(is(53 - n)), 'top')
    if (p.field !== f || !active(p)) return
    if (n < 100 && !f.silent && p.ban !== p.draws) {
      yield* entries(p, n, f.twice && n !== 97 && n !== 96)
    } else if (n < 100 && p.ban === p.draws) {
      log(p, '神权禁令 · 登场技失效', 'mute')
    }
    if (!active(p) || f !== p.field) return
    f.innatePierce = f.pierce
    const cap = () => (n >= 100 ? 0 : 1 + Number(f.skill === 11) + Number(has(p, 67)))
    // 代达罗斯 passes the item to the next character. A spirit with
    // extra equipment slots still cannot consume a character's relay.
    while (n < 100 && p.legacy.length && f.gear.length < cap() && active(p) && f === p.field)
      yield* equip(p, p.legacy.shift())
    if (f !== p.field || !active(p)) return
    while (p.hand.length && f.gear.length < cap() && active(p) && p.field === f) {
      const y = yield* target(p, '选择神器装备', p.hand, true, { kind: 'equip' })
      if (!y) break
      yield* equip(p, y)
      if (isAttack) yield* settleHits(p)
    }
    if (f !== p.field || !active(p)) return
    checkLimits(p)
    p.metrics[5] = Math.max(p.metrics[5], f.atk + f.def)
  }
  function* replacement(p, x, flash) {
    yield* reveal(p, false, x, flash)
    while (!active(p)) {
      if (p.field) yield* leave(p, null, false, true)
      yield* reveal(p, false)
    }
    yield* ask(p, 'stand', b.overflow ? '抵御穿透伤害' : '守擂角色就位', ['确认守擂'])
  }
  const underworld = [43, 83, 84, 85, 88, 90]
  function* skeletonLastWord(p) {
    const bones = p.bar.filter(is(81))
    if (bones.length < 2 || !(yield* yes(p, '冥界骸骨兵 · 遗言', '摆渡 2 张骸骨兵'))) return
    const pair = bones.length === 2 ? bones : yield* select(p, '骸骨兵 · 摆渡', bones, 2, 2)
    yield* batch(
      p,
      pair.map((y) => [y, 'exit']),
    )
  }
  function* defeat(p, f, bySkill) {
    const q = foe(p),
      x = f.card,
      n = f.skill
    if (f.suicide && !bySkill) return 'remove'
    if (!bySkill) {
      if (n === 81 || n === 82) {
        if (n === 82 && x.n === 82) {
          x.n = 81
          log(p, '游荡亡魂 · 变为冥界骸骨兵', 'bond', x.n)
        }
        yield* skeletonLastWord(p)
      }
      if (n === 89) {
        const self = x.n === 89 ? x : null
        const y = yield* inspectFerry(p, '冥后遗言 · 摆渡牌顶三张之一或本卡', self)
        if (y === x) return 'exit'
      }
      if (n === 7) yield* stuff(p)
      if (n === 59 && q.field) q.field.mud = true
      if ([26, 27].includes(n) && usable(p, x, 'lastWord')) {
        const y = yield* target(p, name(n) + ' · 遗言', p.bar.filter(is(53 - n)), true)
        if (y) {
          trigger(p, x, 'lastWord')
          yield* move(p, y, n === 27 ? 'top' : 'bottom')
        }
      }
      if (n === 42 && usable(p, x, 'lastWord') && p.spent.length) {
        const y = yield* target(p, name(n) + ' · 遗言充能', p.spent, true)
        if (y) {
          trigger(p, x, 'lastWord')
          yield* chargeAndReact(p, y)
        }
      }
    }
    // Mimicry borrows skills but preserves the physical card's own exit rule.
    // In particular a copied Trojan Horse must not strand Proteus across the table.
    const mirrored = f.copied && has(p, 75) && trigger(p, x, 'mirrored')
    const water = x.n === 96 && trigger(p, x, 'water')
    if (mirrored) return 'bottom'
    if (!bySkill && x.n !== 96 && x.n !== 97) {
      if (n === 38 && f.everEquipped) {
        enhance(x, skill(38), 2, 0, true)
        return 'bottom'
      }
      if (
        n === 49 &&
        usable(p, x, 'centaur') &&
        (yield* clear(p, true, p.exit, 'remove', '半人马 · 移除退场牌'))
      ) {
        trigger(p, x, 'centaur')
        enhance(x, skill(49), 2, 1, true)
        return 'bottom'
      }
      if (n === 62 && !has(q, 52)) return 'send'
    }
    const helm = guard(p) && f.items.find((it) => it.n === 102)
    if (helm && trigger(p, helm.card, 'helmGuard')) return 'exit'
    if (f.gear.includes(113)) {
      enhance(x, equipment(113), 2, 2, true)
      return 'bottom'
    }
    if (x.n === 96) return water ? 'bottom' : 'grave'
    if (isTalos(x.n) || x.n === 97) return 'grave'
    if (!bySkill && underworld.includes(n)) return 'underworld'
    if (p.democracy && low(f) && use(p, 'demoFerry', 2)) return 'exit'
    if (has(p, 1) && matches(p, f, '海洋') && use(p, 'sea')) {
      return 'bottom'
    }
    if (has(p, 3) && matches(p, f, '自然') && use(p, 'forest')) return 'exit'
    if (has(p, 9) && ready(p, 'boat', 2) && (yield* yes(p, hex[9].name, '改为摆渡'))) {
      use(p, 'boat', 2)
      return 'exit'
    }
    return 'bar'
  }
  function* leave(p, forced, refund = false, bySkill = false) {
    const f = p.field
    if (!f || f.leaving) return
    f.leaving = true
    const q = foe(p),
      x = f.card,
      n = f.skill,
      lost = !forced
    if (lost && bySkill && x.n < 100 && (C[n]?.skill?.includes('【遗言】') || underworld.includes(n)))
      log(p, name(x.n) + ' · 技能击破，' + (underworld.includes(n) ? '未触发归冥' : '未触发遗言'), 'leave', x.n)
    if (lost && attack(p) && has(p, 17) && x.n < 100) relay(p, hex[17].name, 2, 0)
    let to = forced
    if (forced && !refund && f.copied && has(p, 75) && trigger(p, x, 'mirrored')) to = 'bottom'
    if (n === 98) {
      const list = yield* select(p, '阿特拉斯 · 选择潜航顺序', p.bar, 2)
      yield* batch(
        p,
        list.map((y) => [y, 'bottom']),
      )
      to = 'remove'
    } else if (!to && x.n < 100) to = yield* defeat(p, f, bySkill)
    yield* unequip(p, f, refund)
    p.field = null
    if (x.n >= 100 && ['bottom', 'base', 'top'].includes(to)) yield* move(p, x, to)
    else if (x.n >= 100) yield* spirit(p, x)
    else if (to !== 'flash') {
      if (to === 'bar' && !has(p, 52)) {
        const trap = has(q, 23) && use(q, 'trap')
        x.stone = !!(f.stone || f.golden || trap)
      }
      if (to === 'bar' && f.golden) x.goldStatue = true
      if (to === 'send') q.forced = true
      if (['top', 'bottom', 'base'].includes(to)) p.metrics[3]++
      yield* move(p, x, to)
      if (to === 'send') q.forced = false
      if (to === 'underworld' && has(p, 58) && p.exit.length >= 4 && use(p, 'flood', 4))
        yield* move(p, p.exit[0], 'bottom', oracle(58))
    }
    checkLimits(p)
  }
  function heavy(p) {
    const f = p.field,
      earthly = matches(p, f, '大地')
    if (earthly && has(p, 57)) return f.permanentDefense
    if (
      f.armored ||
      [63, 65, 66, 67, 68].includes(f.skill) ||
      f.gear.some((n) => [107, 124].includes(n)) ||
      (earthly && has(p, 37))
    )
      return Math.floor(f.permanentDefense / 2)
    return 0
  }
  function* damage(p, value, source, combat = false, reflected = false) {
    const f = p.field,
      q = foe(p)
    if (!active(p) || value <= 0) return -1
    let hit = value,
      cap = Infinity
    if (f.mud) hit += 2
    if (combat && f.stone) hit++
    if (combat && guard(p)) hit += Math.min(2, p.bar.filter((x) => x.intruder && x.n === 62).length)
    if (!broken() && !f.disarmed) {
      if (f.immune) {
        f.immune = f.externalImmune = f.characterImmune = false
        hit = 0
        log(p, '免疫首次伤害', 'block')
      } else {
        if (f.lock) cap = 5
      }
    }
    const uncapped = hit,
      remaining = f.def
    hit = Math.min(hit, cap)
    changeDefense(f, (b.overflow && combat ? '穿透 · ' : '受伤 · ') + source, -hit)
    log(p, hit ? '受到 ' + hit + ' 点伤害' : '抵挡全部伤害', 'hit', f.n, { hit, source, combat, reflected })
    // Nested burns can kill this defender and bring in a replacement.
    // Only this packet can grant a kill or carry its overflow forward.
    const lethal = f.def <= 0
    if (hit > 0) {
      if (f.def > 0) {
        if (f.skill === 20 && guard(p)) lightning(p, 2)
        if (f.skill === 61 && guard(p) && !reflected && attack(q)) yield* damage(q, 2, name(61), false, true)
        if (f.skill === 67 && guard(p) && p.bar.some(domain(p, '大地')) && trigger(p, f.card, 'antaeus', 2))
          heal(p, Infinity, name(67))
        if (f.gear.includes(118) && active(p) && p.field === f) heal(p, 2, name(118))
      }
    }
    if (!combat && f.def <= 0 && attack(p) && p.field === f) yield* leave(p, null, false, true)
    return lethal ? Math.max(0, uncapped - remaining) : -1
  }
  function* direct(p, value, source) {
    const q = foe(p)
    if (!active(q)) return
    log(p, source + ' · ' + value + ' 点直伤', 'skill')
    yield* damage(q, value, source)
    if (attack(p)) yield* settleHits(p)
    else if (guard(q) && !active(q) && !q.field.leaving) {
      yield* leave(q, null, false, true)
      yield* replacement(q)
    }
  }
  // Pre-combat packets can demand multiple defensive flips.
  function* bolt(p, count, power, source) {
    const q = foe(p)
    for (let i = 0; i < count && active(p) && guard(q); i++) {
      let remaining = power
      while (remaining > 0 && guard(q) && active(p)) {
        log(p, source + ' · ' + remaining + ' 点直伤', 'skill')
        remaining = yield* damage(q, remaining, source)
        if (remaining < 0) break
        yield* leave(q, null, false, true)
        b.overflow = remaining
        yield* replacement(q)
        b.overflow = 0
      }
    }
  }
  function* victory(p, wonAttack, over = 0) {
    const f = p.field,
      q = foe(p)
    if (!active(p)) return
    const n = f.skill
    if (has(p, 13) && use(p, 'purse', 2)) money(p, 1)
    if (has(p, 66) && f.origin < 100) permanent(p, oracle(66), 1)
    if (wonAttack) {
      if (n === 13 && !broken()) f.immune = f.characterImmune = true
      if (n === 18 && over > 0) {
        if (usable(p, f.card, 'pegasus') && (yield* recover(p, p.bar.filter(not(18)), 0, 0, true)))
          trigger(p, f.card, 'pegasus')
      }
      if (!active(p) || p.field !== f) return
      if (f.gear.includes(105)) yield* burn(p)
      if (!active(p) || p.field !== f) return
      if (f.gear.includes(108))
        yield* move(p, yield* target(p, '战桨 · 潜航 N/R', p.bar.filter(low), true), 'bottom', equipment(108))
      if (over > 0 && has(p, 31) && matches(p, f, '雷霆') && ready(p, 'lightningRun', 2)) {
        if (yield* recover(p, p.bar.filter(not(n)), 0, 0, true, '疾雷折返跑 · 逆流'))
          use(p, 'lightningRun', 2)
      }
    }
    if (!active(p) || p.field !== f) return
    refreshAuras(p)
  }
  function* kill(p, over) {
    const q = foe(p),
      f = p.field
    log(p, '击破 · ' + name(q.field.n), 'kill', q.field.n)
    f.kills++
    yield* leave(q)
  }
  function* settleHits(p) {
    const q = foe(p)
    while (attack(p) && guard(q) && q.field.def <= 0 && !q.field.leaving) {
      yield* leave(q, null, false, true)
      yield* replacement(q)
    }
  }
  function* tactics(p) {
    const q = foe(p)
    if (!active(p) || !active(q)) return
    if (
      has(p, 40) &&
      attack(p) &&
      ready(p, 'bribe', 2) &&
      p.gold &&
      q.field.def > 1 &&
      (yield* yes(p, '黄金雇佣军', '1 金 · 敌方防御 -4'))
    ) {
      use(p, 'bribe', 2)
      spend(p, 1)
      reduce(q, 4, hex[40].name)
    }
    if (active(p) && has(p, 38) && formation(p, sparta).filter(sparta).length >= 3)
      yield* direct(p, 2, '方阵投矛')
  }
  function* beforeCombat(p) {
    const q = foe(p)
    yield* settleHits(p)
    if (active(p) && attack(p) && p.field.skill === 35 && guard(q) && trigger(p, p.field.card, 'poseidonBounce', 2)) {
      yield* leave(q, 'base')
      if (active(p)) yield* replacement(q)
    }
    if (
      active(p) &&
      attack(p) &&
      p.field.skill === 40 &&
      usable(p, p.field.card, 'attack40') &&
      q.deck.length
    ) {
      trigger(p, p.field.card, 'attack40')
      yield* burn(p)
    }
    if (active(p) && attack(p) && p.field.skill === 85 && guard(q) && active(q)) {
      if (Math.min(q.field.atk, q.field.def) < p.exit.length && trigger(p, p.field.card, 'thanatos', 2)) {
        log(p, '塔纳托斯 · 摆渡守擂角色')
        yield* leave(q, 'exit')
        yield* replacement(q)
      }
    }
    if (active(p) && attack(p) && p.field.skill === 88) {
      const f = p.field
      const list = yield* select(p, '三头犬 · 焚毁至多 3 张，每张 +3 攻', all(p), 3)
      if (list.length) {
        log(p, '三头犬 · 焚毁 ' + list.length + ' 张', 'relay')
        p.burns += list.length
        yield* batch(
          p,
          list.map((y) => [y, 'remove', '三头犬 · 焚毁']),
        )
        for (const y of list) yield* flare(p)
        if (active(p) && p.field === f) buff(p, skill(88), 3 * list.length, 0)
      }
    }
    yield* tactics(p)
    yield* tactics(q)
    yield* settleHits(p)
    if (active(p)) {
      p.field.heavy = heavy(p)
    }
  }
  function* hold(p, wonAttack) {
    const f = p.field
    if (!active(p) || f.suicide) {
      if (f) yield* leave(p, f.suicide ? 'remove' : null, false, true)
      return yield* replacement(p)
    }
    let back = false
    if (wonAttack && p.deck.length && f.origin < 100 && f.skill !== 98) {
      if (f.skill === 22 && usable(p, f.card, 'eagleRetreat', 2) && (yield* yes(p, name(22), '疾闪回顶'))) {
        trigger(p, f.card, 'eagleRetreat', 2)
        back = true
        lightning(p, 1)
      }
      for (const item of f.items) {
        if (
          !back &&
          item.n === 112 &&
          f.firstKill &&
          usable(p, item.card, 'flash') &&
          (yield* choose(p, name(item.n), '驻守', '携神器疾闪'))
        ) {
          trigger(p, item.card, 'flash')
          back = true
        }
      }
    }
    if (back && p.deck.length && f.origin < 100) {
      yield* leave(p, 'flash', true)
      return yield* replacement(p, null, f.card)
    }
    if (wonAttack) defend(p)
  }
  b.removals = 0
  b.burns = 0
  b.sides = input.map((s, side) => {
    const card = (n, i) => cardAt(side, n, i)
    const deck = shuffle(s.deck.map(card), rand)
    if (has(s, 39))
      for (const x of deck) if (low(x) && deck.filter(is(x.n)).length >= 3) enhance(x, oracle(39), 2, 2, true)
    return {
      ...s,
      side,
      deck,
      size: deck.length,
      appeared: {},
      initialGold: s.gold,
      hand: s.hand.map((n, i) => card(n, i + deck.length)),
      democracy: has(s, 64) && !s.deck.some(high),
      ssrs: s.deck.filter((n) => C[n].rarity === 'SSR').length,
      bar: [],
      exit: [],
      spent: [],
      removed: [],
      legacy: [],
      field: null,
      marks: [],
      nextSeat: 0,
      draws: 0,
      used: {},
      metrics: [0, 0, 0, 0, 0, 0],
      control: 0,
      returns: 0,
      burns: 0,
      lightning: 0,
      tide: 0,
      discharged: 0,
      mimics: 0,
    }
  })
  for (const p of b.sides) measure(p)
  let first
  if (b.sides.every((p) => p.seedRank)) {
    first = b.sides[0].seedRank < b.sides[1].seedRank ? b.sides[0] : b.sides[1]
  } else {
    do {
      for (const p of b.sides) {
        yield* ask(p, 'roll', '掷骰决定先手', ['投掷骰子'])
        p.dice = roll(p)
      }
    } while (b.sides[0].dice === b.sides[1].dice)
    first = b.sides[Number(b.sides[1].dice > b.sides[0].dice)]
  }
  let keeper = (yield* ask(first, 'first', first.seedRank ? '高种子 · 选择先手' : '你赢得先手抉择权', [
    '先手守擂',
    '先手攻擂',
  ]))
    ? foe(first)
    : first
  b.guard = keeper.id
  if (first.seedRank && first.deck.length >= 2) {
    const arr = first.deck.slice(0, 3)
    const v = yield* ask(first, 'order', '高种子特权 · 整理牌顶 3 张', [], { ...optionsFor(arr), canSink: false })
    first.deck.splice(0, arr.length, ...v.order.map((i) => arr[i]))
    log(first, '高种子特权 · 已整理牌顶', 'skill')
  }
  for (const p of [keeper, foe(keeper)]) {
    if (has(p, 0)) lightning(p, 2)
    if (has(p, 7)) yield* move(p, p.deck.at(-1), 'exit')
    if (p.contract !== false && p.hero === 0) {
      yield* inspect(p, 3, '猫头鹰斥候', true)
      relay(p, '猫头鹰斥候', 1, 1)
    }
  }
  for (const p of [keeper, foe(keeper)]) {
    if (has(p, 22)) yield* spy(p, 2, hex[22].name, true, true)
    if (has(p, 51))
      foe(p).ban = [2, 4, 6][
        yield* choose(p, hex[51].name, '第 2 张禁登场技', '第 4 张禁登场技', '第 6 张禁登场技')
      ]
    if (has(p, 77)) {
      yield* burn(p, false)
      yield* burn(p, true)
    }
  }
  yield* replacement(keeper)
  const repeats = new Map()
  while (true) {
    b.turn++
    const p = foe(keeper),
      q = keeper
    if (b.turn > 20) {
      const key = JSON.stringify(
        b.sides.map((s) => [
          s.field?.n,
          s.deck.map((x) => x.n),
          s.bar.map((x) => x.n),
          s.exit.map((x) => x.n),
          s.hand.map((x) => x.n),
        ]),
      )
      const count = (repeats.get(key) || 0) + 1
      repeats.set(key, count)
      if (count % 4 === 0 || p.metrics[3] - (p.loopReset || 0) >= 3 * p.size) {
        if (yield* choose(p, '攻守局面多次循环', '继续攻擂', '主动认输')) lose(p, '主动认输')
        p.loopReset = p.metrics[3]
      }
    }
    yield* reveal(p, true)
    const f = p.field
    if (active(p)) yield* beforeCombat(p)
    let over = -1
    if (active(p) && guard(q)) {
      yield* ask(
        p,
        'attack',
        f.heavy ? '重装 +' + f.heavy + ' · 本次攻击 ' + (f.atk + f.heavy) : '确认本回合攻防',
        ['发动攻击'],
      )
      log(p, name(f.n) + ' · 发动攻击' + (f.heavy ? ' · 重装 +' + f.heavy : ''), 'attack')
      over = yield* damage(q, f.atk + f.heavy, name(f.n), true)
      f.firstKill = over >= 0
    } else if (!active(p)) log(p, '交战前已被击破', 'kill')
    const firstOver = over
    while (over >= 0 && q.field) {
      yield* kill(p, over)
      if (!f.pierce || over <= 0 || !active(p)) break
      b.overflow = over
      log(p, '穿透 · 溢出 ' + over + ' 点', 'pierce')
      yield* replacement(q)
      over = active(p) ? yield* damage(q, over, name(f.n), true) : -1
      b.overflow = 0
      if (over >= 0) p.metrics[4] = Math.max(p.metrics[4], f.kills + 1)
    }
    if (firstOver >= 0) yield* victory(p, true, firstOver)
    if (over < 0 && active(q)) {
      log(q, name(q.field.n) + ' · 守擂成功', 'block')
      yield* victory(q, false)
      if (p.field) yield* leave(p, null, false, !active(p))
      yield* hold(q, false)
    } else {
      if (q.field) yield* leave(q, null, false, true)
      keeper = p
      b.guard = p.id
      yield* hold(p, true)
    }
    for (const s of b.sides) checkLimits(s)
  }
}
function valid(prompt, v) {
  if (prompt.kind === 'order') {
    const len = prompt.cards.length
    return (
      Array.isArray(v?.order) &&
      v.order.length === len &&
      range(len).every((i) => v.order.includes(i)) &&
      (v.sink === -1 || (prompt.canSink && Number.isInteger(v.sink) && v.sink >= 0 && v.sink < len))
    )
  }
  return Number.isInteger(v) && v >= 0 && v < prompt.options.length
}
export function botChoice(prompt, b) {
  const { kind, cards, options, label } = prompt
  const p = b.sides.find((s) => s.id === prompt.actor),
    enemy = b.sides[1 - p.side]
  if (kind === 'order') {
    const order = range(cards.length).sort((i, j) => C[cards[j]].defense - C[cards[i]].defense)
    const dive = prompt.canSink && order.find((i) => [27, 30, 33, 34].includes(cards[i]))
    return { order, sink: Number.isInteger(dive) ? dive : -1 }
  }
  if (kind === 'first') return Number(has(p, 54))
  if (kind === 'equip') {
    const attacking = p.field.role === '攻'
    if (attacking && p.field.atk >= (enemy.field?.def ?? 0) && !p.field.pierce && p.deck.length > 2)
      return cards.length
    const value = (n) => C[n].equip[attacking ? 'attack' : 'defense']
    return cards.reduce((best, n, i) => (value(n) > value(cards[best]) ? i : best), 0)
  }
  if (kind === 'peek' && label.startsWith('剪断命线')) {
    // Only the offered top card is visible. Keep the last card and valuable threats.
    return Number(p.deck.length > 1 && (low({ n: cards[0] }) || [50, 81, 86, 87].includes(cards[0])))
  }
  if (kind === 'peek' && label.includes('彩虹女神')) {
    const roles = cards.filter((n) => n < 100)
    if (roles.length)
      return roles.reduce(
        (best, n, i) =>
          C[n].attack + C[n].defense > C[roles[best]].attack + C[roles[best]].defense ? i : best,
        0,
      )
  }
  if (kind === 'choose') {
    if (label.startsWith('星轨织命') && p.deck.length > 1) {
      // Star Weaving offers a blind exchange. Never compare hidden ends.
      return Number(!label.includes('翻牌前') || p.bar.some(is(25)) || has(p, 8))
    }
    if (label.startsWith('雷鹰') && options.includes('疾闪回顶')) return 1
    if (label.includes('波塞冬') && options.includes('潜航') && p.deck.some(is(33)))
      return options.indexOf('潜航')
    if (options.includes('主动认输')) return options.indexOf('主动认输')
    if (options.every((o) => /^\d 点$/.test(o))) return options.indexOf([...options].sort().at(-1))
    if (label.startsWith('天雷')) return options.length - 1
    if (/^(决死冲锋|冥界骸骨兵|大地母神|雷鸣祭司|贪金狮鹫)/.test(label)) return 1
    if (options.includes('充能') && options.includes('铸灵') && p.deck.length <= 3)
      return options.indexOf('铸灵')
  }
  if (kind === 'target') {
    const skip = options.length > cards.length
    const free = prompt.seats?.findIndex((s) => s?.frees) ?? -1
    if (label.startsWith('方阵换防')) {
      if (prompt.incoming == null) return cards.length
      const strength = (n) => C[n].attack + C[n].defense + (n === 32 ? 4 : 0)
      const candidates = range(cards.length).filter((i) => p.slots < p.limit || prompt.seats?.[i]?.frees)
      const best = candidates.sort((a, b) => strength(cards[b]) - strength(cards[a]))[0]
      return best != null && strength(cards[best]) > strength(prompt.incoming) + 1 ? best : cards.length
    }
    if (p.slots >= p.limit - 1 && free >= 0 && !label.includes('换防')) return free
    if (label.includes('冥河手术刀')) {
      if (cards.includes(81)) return cards.indexOf(81)
      return p.slots >= 6 && free >= 0 ? free : cards.length
    }
    if (skip && /换防|剥离|移除|潜航 · 第 2|疾雷折返跑/.test(label)) return cards.length
    if (skip && b.turn > 45 && !label.includes('回到牌顶')) return cards.length
    if (label.includes('潜航') && cards.includes(33)) return cards.indexOf(33)
    if (label.includes('潜航') && cards.includes(34)) return cards.indexOf(34)
    if (label.includes('逆流') && cards.includes(32)) return cards.indexOf(32)
    if (label.includes('波塞冬')) {
      for (const n of [33, 32, 34]) if (cards.includes(n)) return cards.indexOf(n)
    }
    if (/回到牌顶|选择技能来源|登场顺序|逆流|黑夜女神|洗回/.test(label)) {
      const value = (n) => C[n].attack + C[n].defense
      return cards.reduce((best, n, i) => (value(n) > value(cards[best]) ? i : best), 0)
    }
  }
  return 0
}
// A winner alone is not enough to score a table. Verify the terminal
// condition against the resolved position and the fixed barrier capacity.
export function battleFinished(b) {
  if (b.prompt || b.winner == null || !b.sides.some((s) => s.id === b.winner)) return false
  const loser = b.sides.find((s) => s.id !== b.winner)
  switch (b.reason) {
    case '牌库耗尽':
      return loser.deck.length === 0
    case '结界爆库':
      return loser.slots > loser.limit
    case '主动认输':
      return true
    default:
      return false
  }
}
export function replay(match, autoplay = false) {
  const b = { seq: 0, turn: 0, events: [], winner: null }
  const gen = fight(b, match.input, match.seed)
  try {
    let step = gen.next(),
      i = 0
    while (!step.done) {
      const prompt = step.value
      if (i === match.moves.length) {
        if (!autoplay) {
          b.prompt = prompt
          break
        }
        match.moves.push(botChoice(prompt, b))
      }
      const v = match.moves[i++]
      check(valid(prompt, v), '无效的战斗决策')
      step = gen.next(v)
    }
  } catch (e) {
    if (e !== end) throw e
  }
  match.state = b
  return b
}
export function makeMatch(players, auto = false) {
  const input = players.map((p) => ({
    id: p.id,
    hero: p.hero,
    contract: p.contract,
    quick: p.quick,
    capacity: barrierSlots,
    hex: p.hex.slice(),
    gold: p.gold,
    seedRank: p.seedRank,
    forged: p.forged,
    deck: p.deck.concat(p.gear.filter((g) => g.spirit).map((g) => g.n)),
    hand: p.gear.filter((g) => !g.spirit).map((g) => g.n),
  }))
  const match = { input, seed: Math.floor(Math.random() * 4294967296), moves: [] }
  replay(match, auto)
  return match
}
export function submit(match, id, step, v) {
  check(match.state.prompt?.actor === id && step === match.moves.length, '当前不是你的行动时机，请同步对局')
  check(valid(match.state.prompt, v), '请选择有效操作')
  match.moves.push(v)
  replay(match)
}
// Summaries are private. List cards by original roster position, never live deck order.
export function recap(m, id) {
  const side = m.input.findIndex((s) => s.id === id)
  const p = m.state.sides[side]
  if (!p?.appeared || m.state.winner == null) return
  const missed = m.input[side].deck.filter((n, i) => n < 100 && !p.appeared[side * 1000 + i])
  return {
    size: p.size,
    roles: m.input[side].deck.filter((n) => n < 100).length,
    gold: p.initialGold,
    democracy: p.democracy,
    democracyBuffs: p.democracyBuffs || 0,
    cut: p.used.cut || 0,
    loop: !!p.used.loop,
    remaining: p.deck.length,
    slots: p.slots,
    unplayed: missed.length,
    missed: missed.filter(high),
    inHand: p.hand.map((x) => x.n),
    lastClear: p.lastClear,
    lastSeat: p.lastSeat,
  }
}
export function battleView(m, id) {
  // Saved rooms from before source tracking can be inspected before the next move.
  const outdated =
    m.state.sides.some((s) => s.field && !s.field.buffs) || (m.state.prompt?.cards && !m.state.prompt.usage)
  const b = outdated ? replay({ ...m }) : m.state
  return {
    ...b,
    step: m.moves.length,
    recap: recap(m, id),
    prompt: b.prompt?.actor === id ? b.prompt : b.prompt ? { actor: b.prompt.actor, kind: 'wait' } : null,
    sides: b.sides.map((p) => ({
      id: p.id,
      powers: sideUsage(p),
      // Only the owner sees the original roster. Never enumerate the live pile.
      rosterUsage:
        p.id === id ? m.input[p.side].deck.map((n, i) => cardUsage(b, cardAt(p.side, n, i))) : undefined,
      field: publicField(b, p.field),
      top: p.id === id && has(p, 72) ? p.deck[0]?.n : undefined,
      topUsage: p.id === id && has(p, 72) && p.deck.length ? cardUsage(b, p.deck[0]) : undefined,
      inverted: has(p, 54),
      deck: p.deck.length,
      hand: p.id === id ? p.hand.map((x) => x.n) : p.hand.length,
      handUsage: p.id === id ? p.hand.map((x) => cardUsage(b, x)) : undefined,
      spent: p.spent.map((x) => x.n),
      spentUsage: p.spent.map((x) => cardUsage(b, x)),
      removed: p.removed.map((x) => x.n),
      bar: p.bar.map((x) => ({
        n: x.n,
        seat: x.seat,
        stone: x.stone,
        intruder: x.intruder,
        usage: cardUsage(b, x),
      })),
      exit: p.exit.map((x) => ({ n: x.n, usage: cardUsage(b, x) })),
      gold: p.gold,
      lightning: p.lightning,
      tide: p.tide,
      discharged: p.discharged,
      marks: p.marks,
      limit: p.limit,
      slots: p.slots,
      dice: p.dice,
    })),
  }
}

function publicField(b, f) {
  if (!f) return null
  const { items, card, ...publicData } = f
  return {
    ...publicData,
    usage: cardUsage(b, card, f.skill >= 0 ? f.skill : card.n),
    gearUsage: items.map(({ n, card }) => cardUsage(b, card, n)),
  }
}
