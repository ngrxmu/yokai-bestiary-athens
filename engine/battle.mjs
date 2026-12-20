import { cards as C, hex, high, has, shuffle, check, range, heaven, earth, isTalos, barrierSlots } from './catalog.mjs'
import { cardUsage, physical, sideUsage } from './limits.mjs'

// Replay the same private seed and validated decisions through all nested reactions.
const stats = (n) => [C[n].attack, C[n].defense]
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
const innatePierce = (n) => [18, 23, 46, 55, 88].includes(n)
// A stone statue or an enemy intruder cannot join a formation, even when
// another copy of the same character is already in a normal seat.
const formation = (p, member) =>
  groups(p).find((g) => g.some(member) && !g.some((x) => x.stone || x.intruder)) || []
const formations = [
  [null, 0, 4, 8],
  [null, 1, 5],
  [null, 2, 6],
  [null, 3, 7],
  [24, 23, 35, 90],
  [25, 57, 89],
  [26, 45, 55],
  [30, 60, 61, 68],
]
function shared(p, x, group) {
  if (group.some((y) => y.stone || y.intruder)) return false
  const other = group.filter(not(56))
  if (other.some(is(x.n))) return true
  if (formations.some(([h, ...ns]) => (h === null || has(p, h)) && ns.includes(x.n) && other.some(is(...ns))))
    return true
  if (new Set(other.map((y) => y.n)).size !== 1) return false
  return (
    (has(p, 61) && type(x) === type(other[0])) ||
    (has(p, 59) && C[x.n].rarity === 'SSR' && C[other[0].n].rarity === 'SSR' && type(x) !== type(other[0]))
  )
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
function buff(p, source, a, d = a) {
  const f = p.field
  if (!f) return
  if (f.skill === 78) {
    const extraA = Math.max(0, Math.min(6 - f.sunA, a)),
      extraD = Math.max(0, Math.min(6 - f.sunD, d))
    a += extraA
    d += extraD
    f.sunA += extraA
    f.sunD += extraD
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
  const matches = (p, x, t, forAura = false) => {
    if (!x) return false
    if (x.n >= 100 && !(forAura && has(p, 42))) return false
    if (t === '冥府') return dark(x)
    return (
      type(x) === t ||
      type(x) === '神明' ||
      (has(p, 59) && !dark(x)) ||
      (forAura && has(p, 26) && ['烈焰', '自然'].includes(type(x)) && ['烈焰', '自然'].includes(t))
    )
  }
  const domain = (p, t) => (x) => matches(p, x, t)
  const resident = (p, n) => p.bar.filter((x) => x.n === n && !x.intruder && !x.goldStatue)
  const layers = (p, n) => resident(p, n).length
  const types = (p) => new Set(p.bar.filter((x) => !x.intruder).map(type)).size
  const active = (p) => p.field && !p.field.leaving && p.field.def > 0
  const usable = (p, x, key, max) => ready(p, physical(x, key), max)
  const trigger = (p, x, key, max) => use(p, physical(x, key), max)
  const liveBonuses = new WeakMap()
  const wall = new WeakMap()
  function updateWall(p) {
    const f = p.field
    if (!guard(p) || f.origin >= 100 || !has(p, 16)) return
    const amount = f.permanentDefense >= 6 ? 3 : 2
    const previous = wall.get(f) || 0
    if (amount !== previous) buff(p, oracle(16), 0, amount - previous)
    wall.set(f, amount)
  }
  function refreshAuras(p) {
    if (!active(p)) return
    const f = p.field
    let granted = liveBonuses.get(f)
    if (!granted) liveBonuses.set(f, (granted = new Map()))
    function maintain(source, a, d) {
      const prev = granted.get(source)
      if (prev?.a === a && prev.d === d) return
      if (prev) {
        buff(p, source, -prev.attack, -prev.defense)
        granted.delete(source)
      }
      if (!a && !d) return
      const { atk, max } = f
      buff(p, source, a, d)
      granted.set(source, { a, d, attack: f.atk - atk, defense: f.max - max })
    }
    const kindlingBoost = layers(p, 36) && (f.origin >= 100 || f.gear.length) ? layers(p, 36) : 0
    maintain(aura(36), kindlingBoost, 0)
    // Domain auras also reach spirits when 器灵化形 grants them barrier
    // auras. The ordinary role path uses the same checks below.
    const apolloBoost = layers(p, 45) && matches(p, f, '烈焰', true) ? layers(p, 45) * 2 : 0
    maintain(aura(45) + ' · 烈焰', apolloBoost, apolloBoost)
    const amphitriteBoost = layers(p, 29) && matches(p, f, '海洋', true) ? layers(p, 29) : 0
    maintain(aura(29), amphitriteBoost, amphitriteBoost)
    if (f.origin >= 100) return
    if (has(p, 45)) {
      const boost = all(p).some((y) => !y.intruder && C[y.n].rarity === 'SSR')
        ? C[f.n].rarity === 'SSR'
          ? 2
          : 1
        : 0
      maintain(oracle(45), boost, boost)
    }
    maintain('冥响 · ' + name(90), f.base.atk >= 6 && p.exit.some(is(90)) ? f.base.atk : 0, 0)
    if (f.skill === 78 && types(p) >= 3) f.pierce = true
  }
  function permanent(p, source, a, d = a) {
    if (!active(p)) return
    enhance(p.field.card, source, a, d, true)
    p.field.permanentDefense += d
    buff(p, source, a, d)
    if (d) updateWall(p)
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
      permanent(p, oracle(53), k, 0)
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
  const weaponPierce = (p) =>
    p.field.gear.some((n) => [101, 108, 111].includes(n) || (n === 125 && p.field.scalePierce))
  function silence(p) {
    if (!active(p) || p.field.origin >= 100) return
    const f = p.field
    f.silent = true
    f.skill = -1
    f.combo = false
    f.armored = false
    f.pierce = !!(f.externalPierce || weaponPierce(p))
    f.innatePierce = !!f.externalPierce
    if (!f.externalImmune && !f.gear.some(isShield)) f.immune = false
    log(p, '沉默 · 角色技能失效', 'mute')
    checkLimits(p)
  }
  function petrify(p) {
    if (!active(p) || has(p, 52) || p.field.origin >= 100) return
    const f = p.field,
      q = foe(p)
    if (!f.stone && f.atk > 1) buff(p, '状态 · 石化', Math.max(1, Math.floor(f.atk / 2)) - f.atk, 0)
    f.stone = true
    if (has(q, 30) && active(q) && use(q, 'gallery', 3)) permanent(q, oracle(30), 0, 2)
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
  // A choice of two effects can become both under 雅典民主制.
  function* modes(p, label, a, b, choice = true) {
    if (choice && p.democracy && a && b) return [0, 1]
    if (!a) return b ? [1] : []
    if (!b) return [0]
    return [yield* choose(p, label, a, b)]
  }
  // Preserve the exact option indices, including identical cards in a seat.
  const optionsFor = (arr) => ({
    cards: arr.map((x) => x.n),
    // Equipped items wrap the physical card and may have a promoted skill.
    usage: arr.map((x) => cardUsage(b, x.card ?? x, x.n)),
  })
  function* target(p, label, arr, optional = false, kind = 'target') {
    if (!arr.length) return null
    if (arr.length === 1 && !optional) return arr[0]
    const tags = arr.map((x) => {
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
    const i = yield* ask(
      p,
      kind,
      label,
      arr.map((x) => name(x.n)).concat(optional ? [kind === 'equip' ? '暂不装备' : '跳过'] : []),
      { ...optionsFor(arr), tags },
    )
    return arr[i] ?? null
  }
  function* select(p, label, arr, num, min = 0) {
    const chosen = []
    while (arr.length && chosen.length < num) {
      const x = yield* target(p, label + ' · 第 ' + (chosen.length + 1) + ' 张', arr, chosen.length >= min)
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
    if (p.contract !== false && p.hero === 4 && use(p, 'auction') && active(p))
      buff(p, '契约 · 暗盘点金竞拍', 1)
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
  function* rearrange(p, list, label = '整理剩余牌序') {
    const sorted = yield* order(
      p,
      label,
      list.filter((x) => p.deck.includes(x)),
    )
    for (const x of sorted) take(p.deck, x)
    p.deck.unshift(...sorted)
  }
  // 'top', 'bottom' and 'exit' denote 逆流, 潜航 and 摆渡. Plain
  // placements (front/base/grave) never fire these three named effects.
  function* batch(p, steps, pending) {
    const hooks = pending ?? []
    for (const [x, to, source, a, d] of steps)
      if (x && (p.deck.includes(x) || all(p).includes(x))) yield* move(p, x, to, source, a, d, hooks)
    if (!pending) for (const hook of hooks) yield* hook()
  }
  function* move(p, x, to, source = '轮转 · 回库', a = 0, d = a, hooks = null) {
    if (!x) return
    const fromBar = p.bar.includes(x),
      fromExit = p.exit.includes(x)
    const group = fromBar ? row(p, x) : []
    const intruder = x.intruder
    for (const zone of [p.deck, p.bar, p.exit]) take(zone, x)
    if (fromBar) {
      delete x.stone
      delete x.seat
      delete x.intruder
      delete x.goldStatue
      measure(p)
    }
    const owner = p
    if (intruder) {
      p = foe(p)
      if (x.n === 62) permanent(p, skill(62), 0, 2)
    }
    const q = foe(p)
    const returned = ['top', 'front', 'bottom', 'base', 'second'].includes(to)
    let echoes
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
      echoes = p.exit.slice()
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
          for (let i = 0; i < 2; i++) if (!(yield* clearSeat(p, '世界树 · 摆渡整席', true))) break
          relay(p, hex[56].name, 0, 0, '双倍登场')
        }
      }
      if (to === 'remove') {
        if (has(p, 9) && use(p, 'springRemove')) permanent(p, oracle(9), 1)
        if (source.includes('焚毁')) yield* phoenix(p)
        yield* embers(p)
        yield* flare(p)
      } else if (to === 'top' || to === 'bottom') {
        const reverse = to === 'top'
        p.metrics[2]++
        log(p, (reverse ? '逆流' : '潜航') + ' · ' + name(x.n), 'relay', x.n)
        for (const y of p.bar.filter((y) => !y.intruder && !y.goldStatue)) {
          if (y.n === 25) tides(p, 1)
          if (y.n === 35) enhance(x, aura(35), reverse ? 2 : 1, reverse ? 0 : 1, true)
        }
        if (reverse) yield* onReverse(p, x)
        else yield* onDive(p, x)
      } else if (echoes) {
        yield* buried(p, x, to === 'exit', echoes)
      }
      if (fromBar) {
        for (const y of group) {
          if (y === x || y.n !== 56 || !owner.bar.includes(y)) continue
          if (to === 'exit' && usable(owner, y, 'love')) {
            const z = yield* recover(owner, owner.exit.filter(not(56)), 1, 1, true, '爱神 · 逆流 +1/+1')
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
      if (q.deck.length && !has(q, 52)) {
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
    if (has(p, 8) && use(p, 'monsoon', 3)) {
      enhance(x, oracle(8), 1)
      if (p.used.monsoon === 1) {
        lightning(p, 1)
        tides(p, 1)
      }
    }
    if (has(p, 24) && ready(p, 'triad', 3)) {
      const y = yield* target(p, '三界神权 · 退场牌潜航', p.exit, true)
      if (y) {
        use(p, 'triad', 3)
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
        yield* move(foe(p), y, 'remove', '许德拉 · 焚毁')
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
  function* buried(p, x, ferry, echoes) {
    const q = foe(p)
    const first = echoes.find((y) => y.n === 82 && p.exit.includes(y))
    for (const y of echoes) {
      if (y === x || !p.exit.includes(y)) continue
      if (y === first && x.n !== 82) {
        y.n = 81
        yield* move(p, y, 'top')
      }
      if (ferry && y.n === 89) enhance(x, skill(89), 1, 1, true)
    }
    if (x.n === 76 && p.exit.includes(x) && trigger(p, x, 'hebe', 2)) yield* move(p, x, 'top', skill(76), 1)
    if (
      x.n === 94 &&
      p.exit.includes(x) &&
      usable(p, x, 'restart') &&
      p.gold &&
      (yield* yes(p, '神血栓 · 满状态重启', '1 金 · 装填至牌库第 2 张'))
    ) {
      trigger(p, x, 'restart')
      spend(p, 1)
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
    if (x.n === 86) silence(q)
    if (x.n === 87 && usable(p, x, 'minos')) {
      if (yield* recover(p, p.exit, 0, 0, true, '米诺斯 · 逆流')) trigger(p, x, 'minos')
    }
    if (x.n === 89 && p.exit.includes(x) && p.deck.length && (yield* yes(p, '冥后 · 移除自身并检索逆流'))) {
      yield* move(p, x, 'remove')
      yield* move(p, yield* search(p, name(89)), 'top')
    }
    if (x.n === 90 && active(q) && trigger(p, x, 'underworld')) {
      const wasGuard = guard(q)
      yield* leave(q, 'grave')
      if (wasGuard) yield* replacement(q)
      if (p.exit.includes(x)) yield* move(p, x, 'bottom')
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
      yield* direct(p, 2, '太阳神·阿波罗')
    }
  }
  function* flare(p) {
    if (has(p, 55) && active(foe(p)) && use(p, 'flare' + b.turn, 2)) yield* direct(p, 2, hex[55].name)
  }
  function* embers(p) {
    if (has(p, 49) && foe(p).deck.length && use(p, 'ember', 3)) yield* burn(p)
  }
  function* burn(p, bottom = false) {
    const q = foe(p),
      x = q.deck.at(bottom ? -1 : 0)
    if (!x) return
    p.burns++
    log(p, '焚毁 · ' + name(x.n), 'burn', x.n)
    yield* move(q, x, 'remove', '焚毁')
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
  function* clearSeat(p, label, opt = false) {
    const x = yield* target(
      p,
      label,
      groups(p).map((g) => g.at(-1)),
      opt,
    )
    if (!x) return false
    yield* batch(
      p,
      row(p, x)
        .reverse()
        .map((y) => [y, 'exit']),
    )
    return true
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
    if (!group && !p.crossing && has(p, 60) && seats.length >= 4 && use(p, 'conveyor', 5)) {
      yield* batch(
        p,
        seats[0].map((y) => [y, 'exit']),
      )
      yield* batch(
        p,
        shuffle(p.exit, rand)
          .slice(0, 2)
          .map((y) => [y, 'bottom']),
      )
    }
    x.seat = group?.[0].seat ?? ++p.nextSeat
    p.bar.push(x)
    log(p, name(x.n) + ' · ' + (x.stone ? '独占新席' : group ? '叠席' : '进入结界'), 'leave', x.n)
    checkLimits(p)
    if (!p.crossing) trade(p)
  }
  function trade(p) {
    if (has(p, 10) && types(p) >= 3 && use(p, 'trade')) {
      if (active(p)) buff(p, oracle(10), 2)
      money(p, 1)
    }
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
    if (heaven.includes(x.n) && has(p, 68) && trigger(p, x, 'armory')) yield* chargeAndReact(p, x)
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
        case 101:
          yield* inspect(p, 3, label)
          if (n === 100) lightning(p, 1)
          else {
            relay(p, label, 0, 0, '穿透')
            relay(p, label, 1, 1)
          }
          break
        case 102:
        case 122:
          yield* clear(p, false, p.bar.concat(p.deck.slice(0, 1)))
          if (n === 122 || p.exit.length >= 4) relay(p, label, 2, 1)
          break
        case 103:
        case 108:
        case 125:
          if (n === 103) lightning(p, 1)
          if (n === 108) {
            yield* move(p, yield* target(p, label + ' · 潜航', p.deck.slice(0, 2), true), 'bottom')
            yield* inspected(p)
          }
          if (trigger(p, x, 'coin', 2)) money(p, 1)
          if (n === 125) relay(p, label, 1, 1)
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
        case 116: {
          const list = p.deck.slice(0, 3)
          const y = yield* target(p, label + ' · 摆渡', list, true)
          if (y) yield* move(p, y, 'exit')
          if (list.length) yield* inspected(p)
          break
        }
        case 107:
        case 124:
          if (n === 124) p.freeSwap = (p.freeSwap || 0) + 1
          relay(p, label, 0, 3)
          break
        case 109:
          yield* inspect(p, 2, label)
          relay(p, label, 1, 1)
          break
        case 110: {
          yield* move(p, p.deck.at(-1), 'exit')
          const y = yield* target(p, label + ' · 回库洗切', p.exit, true)
          if (y) {
            yield* move(p, y, 'front')
            cut(p)
          }
          break
        }
        case 111:
        case 112:
          lightning(p, 1)
          if (n === 111) relay(p, label, 0, 0, '穿透')
          else relay(p, label, 3, 0)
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
          const y = yield* target(p, label + ' · 召回器灵', p.deck.filter((z) => z.n >= 100), true)
          if (y) yield* move(p, y, 'bar')
          break
        }
        case 120:
          yield* direct(p, 2, label)
          break
        case 117:
          yield* recover(p)
          break
        case 118:
          if (trigger(p, x, 'coin')) money(p, 2)
          yield* recover(p, p.exit.filter(not(n)))
          break
        case 119:
          if (active(q) && q.field.origin < 100) petrify(q)
          else q.stoneNext = true
          break
        case 121:
          relay(p, label, 0, 0, trigger(p, x, 'aegis') ? '双倍登场' : '免疫首次伤害')
          break
      }
    }
  }
  function* fetchSpirits(p, horn) {
    const f = p.field
    const arr = p.deck.slice(0, 3)
    if (!arr.length) return
    if (horn) {
      const list = yield* select(p, '丰饶之角 · 摆渡或器灵归手', arr, 3)
      yield* batch(
        p,
        list.map((x) => [x, 'exit']),
      )
      if (p.field !== f || !active(p)) return
      buff(p, equipment(117), list.length * 2)
    } else {
      const spirits = arr.filter((x) => x.n >= 100)
      if (!spirits.length) yield* clear(p, true, arr)
      else {
        // Recall the entire selection before e.g. 冥河渡币 can ferry the bottom card.
        yield* batch(
          p,
          spirits.map((x) => [x, 'bar']),
        )
        if (p.field !== f || !active(p)) return
        buff(p, skill(42), 2 * spirits.length, spirits.length)
      }
      if (p.field !== f || !active(p)) return
      yield* rearrange(p, arr)
    }
    yield* inspected(p)
  }
  function* strip(p, q) {
    const f = q.field
    const item = yield* target(p, '选择使其失灵的神器', f.items)
    const i = f.items.indexOf(item)
    f.items.splice(i, 1)
    f.gear.splice(i, 1)
    buff(q, '熔断 · ' + name(item.n), -item.atk, -item.def)
    if (isShield(item.n) && !f.externalImmune && !f.characterImmune && !f.gear.some(isShield))
      f.immune = false
    if (item.n === 114) f.lock = false
    if (!weaponPierce(q) && (f.skill !== 11 || f.gear.length < 2)) f.pierce = f.innatePierce
    yield* spent(q, item.card)
    refreshAuras(q)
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
    const before = [f.atk, f.max]
    const blocked = has(q, 77) && f.origin < 100 && use(q, 'vortex')
    if (!blocked) {
      buff(p, source, a, d)
      if (f.skill === 9) buff(p, skill(9), a, d)
    }
    f.items.push({ n, card: x, atk: f.atk - before[0], def: f.max - before[1] })
    f.gear.push(n)
    f.everEquipped = true
    log(p, '装备 · ' + name(n), 'equip', n)
    if (f.gear.length === 1 && f.origin < 100) {
      if (has(p, 48) && !isTalos(f.origin)) buff(p, oracle(48), 1)
    }
    refreshAuras(p)
    if (f.skill === 11 && f.gear.length >= 2) f.pierce = true
    if (blocked) {
      yield* damage(p, 3, hex[77].name)
      if (!active(p)) return
    }
    switch (n) {
      case 100:
        yield* spy(p, 2, name(n))
        buff(p, source, 2, 1)
        break
      case 101:
      case 108:
        f.pierce = true
        break
      case 103:
        lightning(p, 1)
        if (guard(q)) yield* direct(p, 2, name(n))
        break
      case 104:
        f.immune = !broken()
        tides(p, 1)
        break
      case 105:
        if ((yield* clear(p, true, p.exit, 'remove')) && p.field === f && active(p)) buff(p, source, 1)
        break
      case 106:
        yield* recover(p, p.exit.filter(low), 1, 1, true)
        break
      case 107:
        permanent(p, source, 0, 1)
        break
      case 109:
        yield* inspect(p, 2, name(n))
        if (types(p) >= 2) buff(p, source, 2)
        break
      case 110:
        yield* clear(p, true, p.bar.concat(p.deck.slice(0, 1)))
        if (p.exit.length >= 4) buff(p, source, 2, 0)
        break
      case 111:
        lightning(p, 2)
        f.pierce = true
        break
      case 112:
        yield* reverse(p)
        lightning(p, 1)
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
          yield* move(p, y, 'remove', '焚毁')
          buff(p, source, ...stats(y.n))
        }
        break
      }
      case 117:
        yield* fetchSpirits(p, true)
        break
      case 119:
        petrify(q)
        buff(p, source, Math.floor(q.slots / 2))
        break
      case 120:
        permanent(p, source, 1, 2)
        f.immune = !broken()
        break
      case 121:
        yield* copy(p, n)
        break
      case 122: {
        yield* clear(p)
        if (usable(p, x, 'ruby')) {
          const list = yield* select(p, '红石榴 · 先逆流，后潜航', p.exit, 2)
          if (list.length) {
            trigger(p, x, 'ruby')
            yield* batch(
              p,
              list.map((y, i) => [y, i ? 'bottom' : 'top', source, 1]),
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
        permanent(p, source, 0, 2)
        break
      case 125:
        if (guard(q)) {
          const v = Math.max(1, Math.min(q.field.atk, q.field.def))
          assign(q, v, v, source)
        }
        if (p.gold >= 5) f.pierce = f.scalePierce = true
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
    const dual =
      !refund && f.origin < 100 && has(p, 67) && f.items.length
        ? yield* target(p, '千手百兵王 · 选择充能的神器', f.items)
        : null
    let recast
    const bounce =
      f.items.length && f.skill >= 92 && f.skill <= 94 && (f.skill === 94 || trigger(p, f.card, 'bounce'))
    for (const item of f.items) {
      const x = item.card
      if (item === dual) yield* chargeAndReact(p, x)
      else if (refund || bounce) p.hand.push(x)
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
    if (has(p, 75)) buff(p, oracle(75), 2)
  }
  function* copy(p, mode) {
    const f = p.field,
      q = foe(p)
    const pool = all(p)
      .concat(mode === 96 ? p.deck.slice(-1) : mode === 121 ? [] : q.bar)
      .filter((x) => x.n < 100 && C[x.n].rarity !== 'SP' && (mode !== 77 || x.n !== 77))
    const label = mode === 121 ? '重塑' : mode === 77 ? '效仿' : '拟态'
    const x = yield* target(p, label + ' · 选择技能来源', pool)
    if (!x) {
      if (mode !== 77) permanent(p, '神力溢流 · ' + name(mode), 2)
      return false
    }
    if (mode === 96) p.mimics++
    if (mode !== 77) {
      f.n = f.skill = x.n
      if (innatePierce(x.n)) f.pierce = f.printedPierce = true
    }
    if (mode === 121) {
      const a = C[x.n].attack + 2 * Number(has(p, 66)),
        d = C[x.n].defense + 2 * Number(has(p, 66))
      if (f.origin < 100) f.card.n = x.n
      f.atk += a - f.base.atk
      f.max += d - f.base.def
      f.def += d - f.base.def
      f.permanentDefense += d - f.base.def
      f.base = { atk: a, def: d }
      updateWall(p)
      if (f.atk < 0 || f.def < 1) assign(p, Math.max(0, f.atk), Math.max(1, f.def), '重塑 · ' + name(x.n))
    }
    refreshAuras(p)
    mirror(p)
    log(p, label + ' · ' + name(x.n), 'bond', x.n)
    yield* entries(p, x.n, mode === 97 || (mode === 96 && f.twice), true)
    if (
      mode === 77 &&
      p.field === f &&
      active(p) &&
      all(p).includes(x) &&
      (yield* yes(p, '效仿 · ' + name(x.n), '潜航回牌库底'))
    )
      yield* move(p, x, 'bottom')
    return true
  }
  function* terrain(p, n) {
    const arr = p.deck.slice(0, n === 69 ? 2 : 3)
    if (!arr.length) return
    if (n === 69) {
      const bottom = p.deck.at(-1),
        unique = [...new Set([...arr, bottom])]
      const sorted = yield* order(p, '灶神侍女 · 最后一张放回牌底', unique)
      for (const x of unique) take(p.deck, x)
      const sink = sorted.pop()
      p.deck.unshift(...sorted)
      if (sink === bottom) p.deck.push(sink)
      else yield* move(p, sink, 'bottom')
    } else {
      let x
      if (n === 74) {
        if (new Set(arr.filter((y) => y.n < 100).map(type)).size >= 2 && usable(p, p.field.card, 'rainbow')) {
          x = yield* target(
            p,
            '彩虹女神 · 置顶并双倍登场',
            arr.filter((y) => y.n < 100),
            true,
          )
          if (x) {
            trigger(p, p.field.card, 'rainbow')
            x.double = true
          }
        }
      } else {
        x = yield* target(p, n === 70 ? '白昼女神 · 空投结界' : '黑夜女神 · 潜航 +2/2', arr, n === 70)
        if (x) yield* move(p, x, n === 70 ? 'bar' : 'bottom', skill(n), n === 71 ? 2 : 0)
      }
      yield* rearrange(
        p,
        arr.filter((y) => y !== x),
      )
      if (n === 74 && x && p.deck.includes(x)) p.deck.unshift(take(p.deck, x))
    }
    yield* inspected(p)
  }
  function* entries(p, n, twice = false, copied = false) {
    const f = p.field
    for (let i = 0; i < (twice ? 2 : 1) && p.field === f && active(p) && !f.execution && !f.silent; i++) {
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
      case 5:
        const reversed = n === 5 && (yield* reverse(p, 1, own))
        if (present() && attack(p) && q.gold && q.gold >= p.gold && use(p, 'pirate' + n, n === 1 ? 2 : 1)) {
          money(q, -1)
          money(p, 1)
        } else if (!reversed) return false
        break
      case 2:
        if (!p.deck.length) return false
        yield* inspect(p, 3, label, true)
        break
      case 3:
        if (yield* yes(p, '决死冲锋 · 交战后移除', '冲锋 +3/2')) {
          f.suicide = true
          add(3, 2)
        }
        break
      case 6:
        if (!can() || !p.deck.length) return false
        list = top(3)
        once()
        x = yield* clear(p, true, list)
        if (x && present()) yield* recover(p, all(p).filter(other))
        if (!present()) break
        yield* rearrange(
          p,
          list.filter((y) => y !== x),
        )
        yield* inspected(p)
        break
      case 8:
        num = formation(p, sparta).filter(sparta).length
        if (!num) return false
        if (num) {
          add(num, 2 * num)
          f.pierce = true
        }
        break
      case 12:
        if (!has(q, 52)) {
          q.forced = true
          yield* move(
            p,
            yield* target(
              p,
              '伪装 · 塞入对手结界',
              targetBar().filter((y) => !y.intruder),
              true,
            ),
            'send',
          )
          q.forced = false
        }
        num = Math.min(3, q.slots - p.slots)
        if (num > 0) {
          add(2 * num, num)
          f.pierce = true
        }
        break
      case 13:
        if (!p.spent.length) return false
        yield* chargeAndReact(p, yield* target(p, '阿喀琉斯 · 充能', p.spent))
        break
      case 15:
        lightning(p, 1)
        if (defender()) yield* direct(p, 1, label)
        break
      case 16:
        if (!can()) return false
        if (p.lightning) x = yield* target(p, '风神信使 · 1 雷荷逆流并赋予穿透', targetBar(), true)
        if (x) {
          once()
          yield* discharge(p, 1)
          if (present() && p.bar.includes(x)) {
            x.pierce = true
            yield* move(p, x, 'top')
          }
        } else lightning(p, 1)
        break
      case 17:
        for (const k of yield* modes(
          p,
          label,
          '电弧直伤并获得 1 雷荷',
          (p.lightning || p.democracy) && '消耗雷荷强化',
        )) {
          if (!k) {
            if (active(q)) yield* direct(p, 1, label)
            if (!present()) break
            lightning(p, 1)
          } else if (present()) {
            num = yield* choose(
              p,
              label,
              '不消耗',
              ...range(Math.min(2, p.lightning)).map((j) => j + 1 + ' 雷荷'),
            )
            yield* discharge(p, num)
            if (present()) {
              add(2 * num, 0)
              if (num === 2) f.pierce = true
            }
          }
        }
        break
      case 19:
        add(Math.min(6, p.discharged), 0)
        if (p.discharged >= 3) f.pierce = true
        break
      case 21:
        if (!p.lightning) return false
        if (yield* yes(p, label, '1 雷荷 · 破障、直伤并接力穿透')) {
          yield* discharge(p, 1)
          if (!present()) break
          if (active(q)) {
            q.field.disarmed = true
            q.field.immune = q.field.lock = false
            if (defender()) yield* direct(p, 2, label)
          }
          if (present()) p.nextPierce = true
        }
        break
      case 22:
        if (!can() || !targetBar().length) return false
        x = yield* recover(p, targetBar(), 0, 0, true, '雷鹰 · 逆流并借攻')
        if (x) {
          once()
          add(C[x.n].attack, 0)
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
        if (p.lightning >= 2 && defender() && (yield* yes(p, label, '2 雷荷 · 天雷与穿透'))) {
          yield* discharge(p, 2)
          if (present()) {
            yield* bolt(p, 1, 3, '天雷')
            f.pierce = true
          }
        }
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
      case 39:
        if (!p.deck.length) return false
        list = top(3)
        const spirits = list.filter((y) => y.n >= 100)
        if (spirits.length) {
          x = yield* target(p, label + ' · 召回器灵', spirits, true)
          if (x) yield* move(p, x, 'bar')
        }
        yield* inspected(p)
        break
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
        list = yield* select(p, '提丰 · 焚毁神器', p.hand.concat(p.spent).filter((y) => y.n >= 100), 2)
        for (const y of list) {
          take(p.hand, y)
          take(p.spent, y)
          p.burns++
          yield* move(p, y, 'remove', '焚毁')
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
        x = yield* recover(p, p.exit, 0, 0, true)
        if (x) {
          once()
          if (present() && (yield* clear(p, true, p.exit, 'remove', '金鹿 · 额外移除以赋予免疫')))
            x.immune = true
        }
        break
      case 53:
        if (!p.exit.length && (!can() || !p.bar.length)) return false
        for (const k of yield* modes(
          p,
          label,
          p.exit.length && '移除退场牌并永久成长',
          can() && p.bar.length && '摆渡后逆流',
        )) {
          if (!k) {
            list = yield* select(p, '酒神祭司 · 移除退场牌', p.exit, 2)
            yield* batch(
              p,
              list.map((y) => [y, 'remove']),
            )
            if (!present()) break
            permanent(p, own, 2 * list.length)
            if (list.length === 2) f.pierce = true
          } else if (yield* clear(p, false)) {
            once()
            if (present()) yield* recover(p)
          }
        }
        break
      case 55:
        if (!defender() || !p.returns) return false
        yield* bolt(p, Math.min(8, p.returns), 1, '月影箭')
        break
      case 56:
        if (!defender()) return false
        assign(q, Math.max(1, Math.floor(q.field.atk / 2)), Math.max(1, Math.floor(q.field.def / 2)), own)
        break
      case 57: {
        if (!can() || !all(p).length) return false
        const first = yield* select(p, '得墨忒耳 · 摆渡', p.bar, 2)
        yield* batch(
          p,
          first.map((y) => [y, 'exit']),
        )
        if (!present()) break
        list = yield* select(p, '按逆流顺序选择，后选的先登场', p.exit, 2)
        if (first.length || list.length) once()
        yield* batch(
          p,
          list.map((y) => [y, 'top', own, Number(list.some(dark))]),
        )
        break
      }
      case 60:
        if (!defender()) return false
        petrify(q)
        break
      case 61:
        add(0, p.slots)
        break
      case 63:
        if (!can() || !p.bar.length) return false
        x = yield* target(p, label + ' · 吸收基础防御', p.bar, true)
        if (x) {
          once()
          permanent(p, own, 0, Math.floor(C[x.n].defense / 2))
          if (matches(p, x, '大地')) f.pierce = true
        }
        break
      case 64:
        list = q.deck.slice(0, 2)
        if (list.length === 2 && type(list[0]) !== type(list[1]) && !has(q, 52)) {
          x = yield* target(p, '斯芬克斯之谜 · 压入结界', list, true)
          if (x) {
            yield* stuff(p, x)
            break
          }
        } else yield* spy(p, 2, label, false)
        permanent(p, own, 0, 2)
        f.armored = true
        break
      case 65:
        if (!defender() || q.field.def <= 5) return false
        reduce(q, q.field.def - 5, label)
        permanent(p, own, 0, 2)
        break
      case 66:
        list = p.bar.filter((y) => C[y.n].rarity !== 'SP')
        if (!mergeOptions(p).candidates.length && (!can() || !list.length)) return false
        for (const k of yield* modes(
          p,
          label,
          mergeOptions(p).candidates.length && '造山合席',
          can() && list.length && '泥土重塑',
        )) {
          if (k) {
            once()
            p.reshape = (yield* target(p, '泥土重塑 · 下一张 N/R 变身', list)).n
          } else if (yield* merge(p)) permanent(p, own, 0, p.slots)
        }
        break
      case 67:
        if (!defender() || !p.bar.some(domain(p, '大地'))) return false
        if ((yield* clear(p, true, p.bar.filter(domain(p, '大地')), 'exit', '角力抱摔 · 摆渡')) && present())
          yield* direct(p, Math.floor(f.permanentDefense / 2), label)
        break
      case 68:
        petrify(q)
        add(Math.min(5, q.slots))
        break
      case 69:
      case 70:
      case 71:
      case 74:
        if (!p.deck.length) return false
        yield* terrain(p, n)
        break
      case 72: {
        const parity = yield* choose(p, label, '偶数', '奇数')
        if (roll(p) % 2 === parity) {
          if (!can()) return false
          if (once()) {
            money(p, 2)
            relay(p, label, 0, 0, '双倍登场')
          }
        } else {
          add(2)
          relay(p, label, 1, 1)
        }
        break
      }
      case 73:
        add(Math.min(3, types(p)))
        break
      case 75:
        for (const k of yield* modes(
          p,
          label,
          usable(p, card, 'wealth', 2) ? '获得 2 金' : '获得 +2/+2',
          can() && (p.gold || p.democracy) && all(p).some(other) && '黄金赎魂',
        )) {
          if (!k) {
            if (trigger(p, card, 'wealth', 2)) money(p, 2)
            else add(2)
          } else {
            list = yield* select(p, '赎魂 · 每张 1 金，依次逆流', all(p).filter(other), Math.min(2, p.gold))
            if (list.length) {
              once()
              spend(p, list.length)
              yield* batch(
                p,
                list.map((y) => [y, 'top']),
              )
            }
          }
        }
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
        if (!present()) break
        list = p.bar.filter((y) => !high(y.n))
        if (!p.bar.length) return false
        for (const k of yield* modes(
          p,
          label,
          can() && list.length && '军略回响',
          p.bar.length && '圣盾净场',
        )) {
          if (!present()) break
          if (k) {
            if (yield* clear(p, false)) f.immune = f.characterImmune = !broken()
          } else {
            once()
            x = yield* target(p, '军略回响 · 发动登场技', list)
            mirror(p)
            yield* entries(p, x.n, false, true)
          }
        }
        break
      case 80:
        if (!can()) return false
        once()
        for (const k of yield* modes(p, label, p.bar.length && '时空回卷', '未来坍缩')) {
          if (k) {
            for (let j = 0; j < 2 && present(); j++) yield* reverse(p, 2, own)
            if (present()) relay(p, label, 0, 0, '双倍登场')
          } else {
            x = yield* target(
              p,
              '时空回卷 · 整席潜航',
              groups(p).map((g) => g.at(-1)),
            )
            list = yield* order(p, '指定潜航顺序', row(p, x))
            yield* batch(
              p,
              list.map((y) => [y, 'bottom', own, 2]),
            )
            if (present()) yield* recover(p, p.bar)
          }
        }
        break
      case 82:
        if (!p.deck.length) return false
        yield* move(p, p.deck[0], 'exit')
        break
      case 83:
        add(p.exit.length, 0)
        break
      case 84:
        if (!p.bar.length && (!can() || !p.exit.length)) return false
        for (const k of yield* modes(
          p,
          label,
          p.bar.length && '摆渡结界牌',
          can() && (p.exit.length || p.democracy) && '退场回库洗切',
        )) {
          if (!present()) break
          if (!k) yield* clear(p, false)
          else {
            list = yield* select(p, '卡戎 · 移回牌库', p.exit, 2)
            if (list.length) {
              once()
              yield* batch(
                p,
                list.map((y) => [y, 'front']),
              )
              cut(p)
            }
          }
        }
        break
      case 85:
        if (!defender()) return false
        if (q.field.def < p.exit.length && can()) {
          once()
          f.execution = true
          log(p, '死神斩杀', 'kill')
          yield* kill(p, 0)
        } else yield* move(p, p.deck[0], 'exit')
        break
      case 87:
        if (p.exit.length >= 6) {
          add(4)
          f.pierce = true
        } else {
          if (!p.deck.length) return false
          num = yield* choose(
            p,
            label,
            '跳过',
            '摆渡牌底 1 张',
            ...(p.deck.length > 1 ? ['摆渡牌底 2 张'] : []),
          )
          if (num)
            yield* batch(
              p,
              p.deck
                .slice(-num)
                .reverse()
                .map((y) => [y, 'exit']),
            )
        }
        break
      case 89:
        if (!p.deck.length || !can()) return false
        once()
        yield* move(p, yield* search(p, label + ' · 逆流'), 'top')
        break
      case 90: {
        if (!can() || (!p.exit.length && !q.exit.length)) return false
        const side =
          p.exit.length && q.exit.length
            ? [p, q][yield* choose(p, label, '己方退场区', '敌方退场区')]
            : p.exit.length
              ? p
              : q
        list = yield* select(p, '哈迪斯 · 移回牌库', side.exit, 5)
        if (list.length) {
          once()
          yield* batch(
            side,
            list.map((y) => [y, 'front']),
          )
          cut(p)
          cut(q)
        }
        break
      }
      case 95: {
        if (once()) money(p, 2)
        const cost = has(p, 47) ? 1 : 2
        if (
          defender() &&
          q.field.origin < 100 &&
          p.gold >= cost &&
          (yield* yes(p, '点金之触', '耗 ' + cost + ' 金 · 纯金雕像'))
        ) {
          spend(p, cost)
          silence(q)
          buff(q, own, -q.field.atk, 0)
          q.field.golden = true
          q.field.goldSource = card
        }
        break
      }
      case 96:
      case 97:
        return yield* copy(p, n)
      case 99: {
        const free = has(p, 47)
        const fix = (p.gold || free) && (yield* yes(p, '潘多拉魔盒', free ? '指定点数' : '1 金指定点数'))
        if (fix && !free) spend(p, 1)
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
  function* beforeFlip(p, isAttack) {
    const q = foe(p)
    while (
      isAttack &&
      guard(q) &&
      p.exit.filter(is(81)).length >= 3 &&
      (yield* yes(p, '冥响 · 骸骨兵', '移除三张 · 6 点穿透骨炮'))
    ) {
      yield* batch(
        p,
        p.exit
          .filter(is(81))
          .slice(0, 3)
          .map((y) => [y, 'remove']),
      )
      yield* bolt(p, 1, 6, '冥界骨炮', true)
    }
    if (p.contract !== false && p.hero === 2 && ready(p, 'doctor', 2) && p.bar.length) {
      const x = yield* target(p, '冥河手术刀 · 摆渡结界牌', p.bar, true)
      if (x) {
        const prior = p.exit.slice()
        use(p, 'doctor', 2)
        yield* move(p, x, 'exit')
        const y = yield* target(
          p,
          '移植 · 选择原有退场角色',
          prior.filter((z) => p.exit.includes(z)),
          true,
        )
        if (y) {
          const revive = p.gold && (yield* choose(p, '冥河手术刀', '移入结界', '1 金 · 逆流'))
          if (revive) spend(p, 1)
          yield* move(p, y, revive ? 'top' : 'bar')
        }
      }
    }
    if (p.contract !== false && p.hero === 5 && !p.used.smith) {
      const x = yield* target(p, '神匠回炉术 · 铸灵 +1/+1', p.spent, true)
      if (x) {
        use(p, 'smith')
        yield* forge(p, x, 1)
      }
    }
    if (has(p, 29) && p.gold && ready(p, 'altar', 2)) {
      const x = yield* target(p, '智慧圣坛 · 1 金逆流 +1/+1', p.bar, true)
      if (x) {
        use(p, 'altar', 2)
        spend(p, 1)
        enhance(x, oracle(29), 1)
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
        p.cutBonus = true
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
          list.map((y) => [y, 'front', skill(57), 1]),
        )
        if (list.length) cut(p)
      }
    }
    if (!p.deck.length && has(p, 27) && p.size === 12 && p.exit.length && use(p, 'loop')) {
      const list = yield* select(p, '极简环 · 按登场顺序回库', p.exit, 4, 4)
      yield* batch(
        p,
        list.reverse().map((y) => [y, 'front']),
      )
    }
  }
  // A defender can remain on the table while the opponent draws down
  // to five cards or recycles cards back into the deck.
  const furnace = new WeakMap()
  function updateFurnace(p) {
    if (!has(p, 55) || !active(p)) return
    const f = p.field
    const on = foe(p).deck.length <= 5 && matches(p, f, '烈焰')
    if (on === furnace.has(f)) return
    if (on) {
      const previous = f.atk
      buff(p, oracle(55), previous, 0)
      furnace.set(f, f.atk - previous)
    } else {
      buff(p, oracle(55), -furnace.get(f), 0)
      furnace.delete(f)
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
      if (has(p, 21)) {
        buff(p, oracle(21), 2)
        if (use(p, 'spiritImmune')) f.immune = !broken()
      }
      if (has(p, 69)) buff(p, oracle(69), 2)
      refreshAuras(p)
      if (!has(p, 42)) return
    } else {
      for (const m of p.marks.splice(0)) {
        buff(p, '接力 · ' + m.source, Math.max(1 - f.atk, m.a), m.d)
        if (m.label === '穿透') f.pierce = f.externalPierce = true
        if (m.label === '免疫首次伤害') f.immune = f.externalImmune = !broken()
        if (m.label === '双倍登场') f.twice = true
      }
      if (p.cutBonus && C[n].rarity === 'SSR') buff(p, oracle(72), 2)
      p.cutBonus = false
      if (x.pierce && attack(p)) {
        f.pierce = f.externalPierce = true
        x.pierce = false
      }
      if (x.immune) f.immune = f.externalImmune = !broken()
      if (x.double) f.twice = true
      x.immune = x.double = false
      f.combo = x.combo && !f.silent
      tides(p)
      if (matches(p, f, '大地')) {
        if (has(p, 4) && use(p, 'earthFirst')) permanent(p, oracle(4), 0, 3)
        if (has(p, 37) && trigger(p, x, 'maze')) permanent(p, oracle(37), 0, 2)
      }
      if (has(p, 6) && types(p) >= 2 && matches(p, f, '神明')) buff(p, oracle(6), 1)
      if (has(p, 33) && [3, 7].includes(p.draws)) f.twice = true
      if (C[n].rarity === 'SSR') {
        if (has(p, 44) && trigger(p, x, 'herald')) buff(p, oracle(44), 1, 2)
        if (has(p, 70) && use(p, 'throne', 2)) f.twice = true
        if (has(p, 71)) buff(p, oracle(71), Math.min(8, 2 * p.ssrs))
      }
      if (C[n].rarity === 'SP') {
        if (has(p, 46)) buff(p, oracle(46), 1, 2)
        if (has(p, 74) && trigger(p, x, 'titan')) permanent(p, oracle(74), 2, 3)
      }
      refreshAuras(p)
      if (has(p, 48) && isTalos(n)) buff(p, oracle(48), 1)
      if (has(p, 61)) buff(p, oracle(61), Math.min(5, p.slots))
      if (has(p, 62)) buff(p, oracle(62), Math.min(5, Math.floor(p.gold / 5)))
      if (has(p, 63)) buff(p, oracle(63), Math.min(3, p.forged || 0))
      if (p.democracy && low(f)) buff(p, oracle(64), 3)
      if (has(p, 18))
        for (const group of groups(p)) if (group.length >= 2 && shared(p, x, group)) buff(p, oracle(18), 2, 1)
      if (attack(p)) {
        const before = f.atk
        if (has(p, 15)) buff(p, oracle(15), 2, 0)
        if (has(p, 50) && q.slots >= 5) {
          buff(p, oracle(50), 2, 0)
          f.pierce = f.externalPierce = true
        }
        if (has(p, 65)) {
          buff(p, oracle(65), 2, 0)
          f.pierce = f.externalPierce = true
        }
        f.assault = f.atk - before
        if (p.nextPierce) {
          p.nextPierce = false
          f.pierce = f.externalPierce = true
        }
      } else defend(p)
    }
    if (matches(p, f, '大地', true) && layers(p, 58)) {
      permanent(p, aura(58), 0, layers(p, 58))
      if (formation(p, is(58)).length >= 3) buff(p, aura(58), 1, 0)
    }
    if (matches(p, f, '凡人', true) && layers(p, 0)) {
      const squad = formation(p, sparta).filter(sparta)
      buff(p, aura(0), Number(squad.length >= 3), layers(p, 0))
    }
  }
  function* reveal(p, isAttack, forced, flash) {
    const q = foe(p)
    if (!forced && !flash) yield* beforeFlip(p, isAttack)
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
      const swap = yield* target(p, leon ? '方阵换防 · 选择代战角色' : '换防 · 选择凡人攻擂', options, true)
      if (swap) {
        const soldier =
          heavy &&
          matches(p, swap, '凡人') &&
          (!leon || !(yield* choose(p, '选择换防方式', '重装兵换防', '方阵换防')))
        if (soldier) use(p, 'switch', 2)
        else {
          if (p.freeSwap) p.freeSwap--
          else use(p, 'phalanx', 2)
          enhance(swap, '契约 · 方阵换防', 1, 2, true)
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
    const reshaped = p.reshape != null && low(x)
    if (reshaped) {
      x.n = p.reshape
      delete p.reshape
    }
    const n = x.n
    const extra = n < 100 && has(p, 66) ? 2 : 0
    const base = { atk: C[n].attack + extra, def: C[n].defense + extra }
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
    log(p, name(n) + ' · ' + f.role + '擂登场', 'enter', n)
    if (n < 100) {
      p.draws++
      if (has(q, 76) && [1, 5].includes(p.draws)) silence(p)
      if (!f.silent && innatePierce(n)) f.pierce = f.printedPierce = true
    }
    bonuses(p)
    if (reshaped) mirror(p)
    if (n < 100 && p.stoneNext) {
      petrify(p)
      p.stoneNext = false
    }
    if (f.twice || n === 97) log(p, '双倍登场', 'bond')
    if (has(p, 32) && [26, 27].includes(n)) yield* move(p, p.deck.find(is(53 - n)), 'top')
    if (p.field !== f || !active(p)) return
    if (n < 100 && !f.silent && p.ban !== p.draws) {
      yield* entries(p, n, f.twice && n !== 97 && n !== 96, reshaped)
    } else if (n < 100 && p.ban === p.draws) {
      buff(p, oracle(51), -Math.min(2, Math.max(0, f.atk - 1)), 0)
      log(p, '神权禁令 · 登场技失效', 'mute')
    }
    if (!active(p) || f !== p.field || f.execution) return
    f.innatePierce = f.pierce
    const cap = () =>
      n >= 100 ? Number(has(p, 69)) : 1 + Number(f.skill === 11) + Number(has(p, 67))
    // 代达罗斯 passes the item to the next character. A spirit with
    // extra equipment slots still cannot consume a character's relay.
    while (n < 100 && p.legacy.length && f.gear.length < cap() && active(p) && f === p.field && !f.execution)
      yield* equip(p, p.legacy.shift())
    if (f !== p.field || !active(p) || f.execution) return
    while (p.hand.length && f.gear.length < cap() && active(p) && p.field === f && !f.execution) {
      const y = yield* target(p, '选择神器装备', p.hand, true, 'equip')
      if (!y) break
      yield* equip(p, y)
      if (isAttack) yield* settleHits(p)
    }
    if (f !== p.field || !active(p) || f.execution) return
    if (f.skill === 10 && !f.gear.length) f.immune = f.characterImmune = !broken()
    updateFurnace(p)
    updateFurnace(q)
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
  const underworld = [43, 81, 82, 83, 84, 85, 88, 89, 90]
  function* defeat(p, f, bySkill) {
    const q = foe(p),
      x = f.card,
      n = f.skill
    if (f.suicide && !bySkill) return 'remove'
    if (!bySkill && guard(p) && q.field?.skill === 86) return 'grave'
    if (!bySkill) {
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
    if (has(p, 73) && C[x.n].rarity === 'SP' && use(p, 'summoned')) return 'top'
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
    if (f.gear.includes(102)) return 'exit'
    if (f.gear.includes(113)) {
      enhance(x, equipment(113), 2, 2, true)
      return 'bottom'
    }
    if (x.n === 96) return water ? 'bottom' : 'grave'
    if (isTalos(x.n) || x.n === 97) return 'grave'
    if (!bySkill && underworld.includes(n)) return 'underworld'
    if (has(p, 1) && matches(p, f, '海洋') && use(p, 'sea')) {
      enhance(x, oracle(1), 2, 2, true)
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
    if (lost && attack(p) && has(p, 17) && x.n < 100)
      relay(p, hex[17].name, Math.min(3, Math.ceil(f.base.atk / 2)), 0)
    let to = forced
    if (forced && !refund && f.copied && has(p, 75) && trigger(p, x, 'mirrored')) to = 'bottom'
    if (n === 98) {
      const list = yield* select(p, '阿特拉斯 · 选择潜航顺序', p.bar, 2)
      yield* batch(
        p,
        list.map((y) => [y, 'bottom']),
      )
      to = has(p, 74) && trigger(p, x, 'atlas') ? 'grave' : 'remove'
      if (lost && has(p, 73) && use(p, 'summoned')) to = 'top'
    } else if (!to && x.n < 100) to = yield* defeat(p, f, bySkill)
    yield* unequip(p, f, refund)
    p.field = null
    if (x.n >= 100 && ['bottom', 'base', 'top'].includes(to)) yield* move(p, x, to)
    else if (x.n >= 100) yield* spirit(p, x)
    else if (to !== 'flash') {
      if (to === 'bar' && !has(p, 52)) {
        const trap = has(q, 23) && use(q, 'trap')
        if (trap) relay(p, hex[23].name, -1, 0)
        const maze =
          !bySkill && has(q, 37) && f.role === '攻' && matches(q, q.field, '大地') && use(q, 'earthTrap')
        x.stone = !!(f.stone || f.golden || trap || maze)
      }
      if (to === 'bar' && f.golden) x.goldStatue = true
      if (to === 'send') q.forced = true
      if (['top', 'bottom', 'base'].includes(to)) p.metrics[3]++
      yield* move(p, x, to)
      if (to === 'send') q.forced = false
      if (to === 'bar' && f.golden && trigger(q, f.goldSource, 'golden', 2)) money(q, 2)
      if (to === 'underworld' && has(p, 58) && p.exit.length >= 6 && use(p, 'flood', 6))
        yield* move(p, p.exit[0], 'bottom', oracle(58), 2)
      if (lost && to === 'exit' && f.gear.includes(102))
        yield* recover(
          p,
          p.exit.filter((y) => y !== x),
          0,
          0,
          true,
          '隐身盔 · 逆流',
        )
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
        if (guard(p) && f.gear.includes(124)) hit = Math.max(1, hit - 1)
        if (f.gear.includes(102) && !f.helm) {
          f.helm = true
          hit = Math.max(0, hit - 2)
        }
        if (f.lock) cap = 5
      }
    }
    const uncapped = hit,
      remaining = f.def
    hit = Math.min(hit, cap)
    if (combat && guard(p) && hit >= f.def && !broken() && !f.disarmed) {
      const leader = resident(p, 8).find((y) => usable(p, y, 'lastStand'))
      if (leader) {
        trigger(p, leader, 'lastStand')
        hit = f.def - 1
      }
    }
    changeDefense(f, (b.overflow && combat ? '穿透 · ' : '受伤 · ') + source, -hit)
    log(p, hit ? '受到 ' + hit + ' 点伤害' : '抵挡全部伤害', 'hit', f.n, { hit, source, combat, reflected })
    // Nested burns can kill this defender and bring in a replacement.
    // Only this packet can grant a kill or carry its overflow forward.
    const lethal = f.def <= 0
    if (hit > 0) {
      if ((!combat || b.overflow) && layers(q, 14) && use(q, 'eagle' + b.turn)) lightning(q, 1)
      if (f.def > 0) {
        if (f.skill === 20 && guard(p)) {
          lightning(p, 2)
          relay(q, name(20), -2, 0)
        }
        if (f.skill === 61 && guard(p) && !reflected && attack(q))
          yield* damage(q, p.slots >= 4 ? 3 : 2, name(61), false, true)
        if (f.skill === 67 && guard(p) && p.bar.some(domain(p, '大地')) && trigger(p, f.card, 'antaeus', 2)) {
          heal(p, Infinity, name(67))
          permanent(p, skill(67), 0, 1)
        }
        if ([93, 94].includes(f.skill) && !reflected) {
          yield* burn(p)
          if (active(p) && p.field === f) yield* damage(q, 2, name(f.skill), false, true)
        }
        const fleece = f.items.find((item) => item.n === 118)?.card
        if (fleece && active(p) && p.field === f) {
          heal(p, 2, name(118))
          permanent(p, equipment(118), 0, 1)
          if (
            usable(p, fleece, 'fleece', 2) &&
            (yield* recover(p, p.exit.filter(not(f.n)), 0, 0, true, '金羊毛 · 逆流'))
          )
            trigger(p, fleece, 'fleece', 2)
        }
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
  // Pre-combat packets can demand multiple defensive flips. Only the bone
  // cannon treats a lethal packet as a lost defense for departure triggers.
  function* bolt(p, count, power, source, bones = false) {
    const q = foe(p)
    for (let i = 0; i < count && (bones || active(p)) && guard(q); i++) {
      let remaining = power
      while (remaining > 0 && guard(q) && (bones || active(p))) {
        log(p, source + ' · ' + remaining + ' 点直伤', 'skill')
        remaining = yield* damage(q, remaining, source)
        if (remaining < 0) break
        yield* leave(q, null, false, !bones)
        b.overflow = remaining
        yield* replacement(q)
        b.overflow = 0
      }
    }
  }
  function scout(p) {
    if (p.contract !== false && p.hero === 0 && use(p, 'scout')) {
      lightning(p, 1)
      relay(p, '猫头鹰斥候', 1, 1)
    }
  }
  function* victory(p, wonAttack, over = 0) {
    const f = p.field,
      q = foe(p)
    if (!active(p)) return
    const n = f.skill
    if (has(p, 13) && use(p, wonAttack ? 'purseA' : 'purseD')) money(p, 1)
    if (has(p, 66) && f.origin < 100) permanent(p, oracle(66), 2)
    if (wonAttack) {
      if (n === 13 && !broken()) f.immune = f.characterImmune = true
      if (n === 18 && over > 0) {
        lightning(p, 1)
        if (usable(p, f.card, 'pegasus') && (yield* recover(p, p.bar.filter(not(18)), 0, 0, true)))
          trigger(p, f.card, 'pegasus')
      }
      if (n === 88) {
        for (const k of yield* modes(
          p,
          name(n),
          p.exit.length && '退场回库洗切',
          p.deck.length && '摆渡牌底',
        )) {
          if (!k) {
            const y = yield* target(p, '三头犬 · 回库', p.exit, true)
            if (y) {
              yield* move(p, y, 'front')
              cut(p)
            }
          } else yield* move(p, p.deck.at(-1), 'exit')
        }
      }
      if (!active(p) || p.field !== f) return
      if (f.gear.includes(105)) yield* burn(p)
      if (!active(p) || p.field !== f) return
      if (f.gear.includes(108))
        yield* move(
          p,
          yield* target(p, '战桨 · 潜航 N/R', p.bar.filter(low), true),
          'bottom',
          equipment(108),
          1,
        )
      if (over > 0 && has(p, 31) && matches(p, f, '雷霆') && use(p, 'lightningRun', 2)) {
        lightning(p, 1)
        yield* recover(p, p.bar.filter(not(n)), 0, 0, true, '疾雷折返跑 · 逆流')
      }
    } else {
      f.wins++
      if (
        n === 13 &&
        f.wins >= 2 &&
        p.deck.length &&
        usable(p, f.card, 'heel') &&
        (yield* yes(p, '阿喀琉斯之踵', '携装备疾闪'))
      ) {
        trigger(p, f.card, 'heel')
        f.retreatAll = true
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
    if (q.field.origin < 100) {
      if (f.pierce && f.origin < 100 && !f.execution) scout(p)
      if (has(p, 71) && C[f.n].rarity === 'SSR') relay(p, hex[71].name, 2, 2)
      for (const item of f.items)
        if (item.n === 111) {
          lightning(p, 1)
          if (trigger(p, item.card, 'spear', 2)) money(p, 1)
        }
    }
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
    if (has(p, 40) && ready(p, 'bribe', 2) && p.gold) {
      const k = yield* choose(
        p,
        '黄金雇佣军 · 消耗 1 金',
        '跳过',
        '回复 2 防',
        ...(guard(q) ? ['敌方 -2 防'] : []),
      )
      if (k) {
        use(p, 'bribe', 2)
        spend(p, 1)
        if (k === 1) heal(p, 2, hex[40].name)
        else reduce(q, 2, hex[40].name)
      }
    }
    if (active(p) && has(p, 38) && formation(p, sparta).filter(sparta).length >= 3)
      yield* direct(p, 2, '方阵投矛')
  }
  function* beforeCombat(p) {
    const q = foe(p)
    yield* settleHits(p)
    if (active(p) && attack(p) && p.field.skill === 35 && guard(q)) {
      yield* leave(q, 'base')
      if (active(p)) yield* replacement(q)
    }
    if (active(p) && attack(p) && p.field.skill === 40 && usable(p, p.field.card, 'attack40') && q.deck.length) {
      trigger(p, p.field.card, 'attack40')
      yield* burn(p)
    }
    yield* tactics(p)
    yield* tactics(q)
    yield* settleHits(p)
    if (active(p)) {
      p.field.heavy = heavy(p)
    }
  }
  function afterCombat(p) {
    if (p.field?.skill === 91 && trigger(p, p.field.card, 'talosCoin', 2)) money(p, 1)
  }
  function* hold(p, wonAttack) {
    const f = p.field
    if (!active(p) || f.suicide) {
      if (f) yield* leave(p, f.suicide ? 'remove' : null, false, true)
      return yield* replacement(p)
    }
    let back = f.retreatAll
    if (wonAttack && p.deck.length && f.origin < 100 && f.skill !== 98) {
      if (f.skill === 22 && usable(p, f.card, 'eagleRetreat', 2) && (yield* yes(p, name(22), '疾闪回顶'))) {
        trigger(p, f.card, 'eagleRetreat', 2)
        back = true
        lightning(p, 1)
      }
      for (const item of f.items) {
        if (
          !back &&
          (item.n === 101 || (item.n === 112 && f.firstKill)) &&
          usable(p, item.card, 'flash') &&
          (yield* choose(p, name(item.n), '驻守', '携神器疾闪'))
        ) {
          trigger(p, item.card, 'flash')
          back = true
        }
      }
    }
    if (back && p.deck.length && f.origin < 100) {
      scout(p)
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
  for (const p of [keeper, foe(keeper)]) {
    lightning(p, 2 * (Number(has(p, 0)) + Number(has(p, 53))))
    if (has(p, 7)) yield* move(p, p.deck.at(-1), 'exit')
    if (p.contract !== false && p.hero === 0) {
      yield* spy(p, 1, '猫头鹰斥候 · 窥视敌方牌顶', false)
      yield* inspect(p, 3, '猫头鹰斥候', true)
    }
  }
  for (const p of [keeper, foe(keeper)]) {
    if (has(p, 22)) yield* spy(p, 2, hex[22].name, true, true)
    if (has(p, 51))
      foe(p).ban = [2, 4, 6][
        yield* choose(p, hex[51].name, '第 2 张禁登场技', '第 4 张禁登场技', '第 6 张禁登场技')
      ]
    if (has(p, 77)) {
      yield* burn(p, true)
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
    if (f?.execution) {
      yield* victory(p, true)
      keeper = p
      b.guard = p.id
      yield* hold(p, true)
      continue
    }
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
      const hit = () => damage(q, f.atk + f.heavy, name(f.n), true)
      over = yield* hit()
      f.firstKill = over >= 0
      if (over < 0 && f.combo && active(p) && active(q)) {
        log(p, name(f.n) + ' · 双连击', 'attack')
        over = yield* hit()
      }
      afterCombat(p)
      afterCombat(q)
    } else if (!active(p)) log(p, '交战前已被击破', 'kill')
    const firstOver = over
    while (over >= 0 && q.field) {
      yield* kill(p, over)
      if (!f.pierce || over <= 0 || !active(p)) break
      b.overflow = over
      log(p, '穿透 · 溢出 ' + over + ' 点', 'pierce')
      yield* replacement(q)
      over = active(p) ? yield* damage(q, over, name(f.n), true) : -1
      if (active(p)) afterCombat(q)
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
  if (kind === 'order')
    return { order: range(cards.length).sort((i, j) => C[cards[j]].defense - C[cards[i]].defense), sink: -1 }
  if (kind === 'first') return Number(has(p, 54))
  if (kind === 'equip') {
    const attacking = p.field.role === '攻'
    if (attacking && p.field.atk >= (enemy.field?.def ?? 0) && !p.field.pierce && p.deck.length > 2)
      return cards.length
    const value = (n) => C[n].equip[attacking ? 'attack' : 'defense']
    return cards.reduce((best, n, i) => (value(n) > value(cards[best]) ? i : best), 0)
  }
  if (kind === 'choose') {
    if (options.includes('主动认输')) return options.indexOf('主动认输')
    if (options.every((o) => /^\d 点$/.test(o))) return options.indexOf([...options].sort().at(-1))
    if (label.startsWith('天雷')) return options.length - 1
    if (/^(决死冲锋|点金之触|冥响|临阵易位|雷鸣祭司|神血栓)/.test(label)) return 1
    if (options.includes('充能') && options.includes('铸灵') && p.deck.length <= 3)
      return options.indexOf('铸灵')
  }
  if (kind === 'target') {
    const skip = options.length > cards.length
    if (skip && /冥河手术刀|换防|剥离|移除|潜航 · 第 2|疾雷折返跑/.test(label)) return cards.length
    if (skip && b.turn > 45 && !label.includes('回到牌顶')) return cards.length
    if (/回到牌顶|选择技能来源|登场顺序/.test(label)) {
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
export function battleView(m, id) {
  // Saved rooms from before source tracking can be inspected before the next move.
  const outdated =
    m.state.sides.some((s) => s.field && !s.field.buffs) || (m.state.prompt?.cards && !m.state.prompt.usage)
  const b = outdated ? replay({ ...m }) : m.state
  return {
    ...b,
    step: m.moves.length,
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
  const { items, card, goldSource, ...publicData } = f
  return {
    ...publicData,
    usage: cardUsage(b, card, f.skill >= 0 ? f.skill : card.n),
    gearUsage: items.map(({ n, card }) => cardUsage(b, card, n)),
  }
}
