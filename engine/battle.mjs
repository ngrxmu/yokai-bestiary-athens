import { cards as C, hex, high, has, shuffle, check, range, heaven, earth, isTalos } from './catalog.mjs'

// Replay the same private seed and validated decisions through all nested reactions.
const stats = (n) => [C[n].attack, C[n].defense]
const name = (n) => C[n].name
const skill = (n) => '技能 · ' + name(n)
const equipment = (n) => '装备 · ' + name(n)
const aura = (n) => '结界 · ' + name(n)
const oracle = (i) => '神谕 · ' + hex[i].name

const type = (x) => C[x.n].category
const low = (x) => ['N', 'R'].includes(C[x.n].rarity)
const dark = (x) => type(x) === '冥府'
const grave = (p) => p.exit.filter(dark).length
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
const gorgon = is(60, 61, 68)
const innatePierce = (n) => [18, 23, 55, 88].includes(n)
// A stone statue or an enemy intruder cannot join a formation, even when
// another copy of the same character is already in a normal seat.
const formation = (p, member) =>
  groups(p).find((g) => g.some(member) && !g.some((x) => x.stone || x.intruder)) || []
const triad = is(23, 35, 90)
const pairs = [
  [0, 4, 8],
  [1, 5],
  [2, 6],
  [3, 7],
  [10, 18],
  [12, 13],
  [23, 35],
  [26, 27],
  [45, 55],
  [57, 89],
  [60, 61, 68],
]
function shared(p, x, group) {
  if (group.some((y) => y.stone || y.intruder)) return false
  const other = group.filter(not(56))
  if (other.some(is(x.n))) return true
  if (pairs.some((pair) => pair.includes(x.n) && other.some(is(...pair)))) return true
  if (has(p, 35) && triad(x) && other.some(triad)) return true
  if (has(p, 53) && new Set(other.map((y) => y.n)).size === 1 && other.some((y) => type(y) === type(x)))
    return true
  if (
    has(p, 56) &&
    C[x.n].rarity === 'SSR' &&
    other.some((y) => type(y) !== type(x) && C[y.n].rarity === 'SSR')
  )
    return true
  return false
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
    if (a > 0) a *= 2
    if (d > 0) d *= 2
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
  const die = () => 1 + Math.floor(rand() * 6)
  const foe = (p) => b.sides[1 - p.side]
  const log = (p, text, fx = 'skill', n = p.field?.n) => {
    b.events.push({ id: ++b.seq, actor: p.id, text, fx, n })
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
  const broken = () => b.sides.some((p) => has(p, 58))
  const matches = (p, x, t, forAura = false) => {
    if (!x) return false
    if (x.n >= 100 && !(forAura && has(p, 42))) return false
    if (t === '冥府') return dark(x)
    return (
      type(x) === t ||
      type(x) === '神明' ||
      (has(p, 56) && !dark(x)) ||
      (forAura && has(p, 51) && ['烈焰', '自然'].includes(type(x)) && ['烈焰', '自然'].includes(t))
    )
  }
  const domain = (p, t) => (x) => matches(p, x, t)
  const resident = (p, n) => {
    const suppressed = has(foe(p), 39) && formation(foe(p), gorgon).filter(gorgon).length >= 2
    return p.bar.filter((x) => x.n === n && !x.intruder && (!suppressed || row(p, x).length > 1))
  }
  const layers = (p, n) => resident(p, n).length
  const active = (p, n) => layers(p, n) || p.exit.some(is(n))
  const types = (p) => {
    const domains = new Set(p.bar.filter((x) => !x.intruder).map(type))
    return domains.size
  }
  const heal = (p, amount, source) => {
    const f = p.field
    if (!f || f.def <= 0 || f.def === f.max) return
    changeDefense(f, '回复 · ' + source, amount)
    log(p, source + ' · 回复防御至 ' + f.def, 'relay')
  }
  function reduce(p, value, source, min = 1) {
    const f = p.field
    if (f?.def > min) changeDefense(f, '削防 · ' + source, -Math.min(value, f.def - min))
  }
  function silence(p, stone = false, temporary = false) {
    if (!p.field) return
    if (temporary && !p.field.silent) p.field.suppressed = p.field.skill
    if (!temporary) delete p.field.suppressed
    p.field.silent = true
    p.field.skill = -1
    if (stone && !has(p, 45)) p.field.stone = true
    log(p, stone ? '石化 · 禁止叠席' : '沉默 · 角色技能失效', 'mute')
  }
  function measure(p) {
    const seats = groups(p)
    p.slots = seats.length
    p.dark = grave(p)
    const hades = active(p, 90) && all(p).some((x) => !dark(x) && C[x.n].rarity === 'SSR')
    p.darkLimit = (has(p, 55) ? 13 : has(p, 36) ? 12 : 10) + Number(has(p, 16)) + (hades ? 2 : 0)
    p.limit =
      p.field?.skill === 98
        ? '∞'
        : has(p, 57)
          ? 5
          : Math.max(2, p.capacity + Math.min(2, layers(p, 73)) - Math.floor(p.dark / 2))
    p.metrics[0] = Math.max(p.metrics[0], ...seats.map((g) => g.length))
  }
  function checkLimits(p) {
    measure(p)
    if (p.dark > p.darkLimit) lose(p, '冥府爆库', `退场区有 ${p.dark} 张冥府牌，超过上限 ${p.darkLimit} 张`)
    if (!p.crossing && p.slots > p.limit) {
      if (p.forced) foe(p).metrics[4]++
      lose(p, '结界爆库', `结界占用 ${p.slots} 席，超过上限 ${p.limit} 席`)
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
      { cards: arr.map((x) => x.n), tags },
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
    const v = yield* ask(p, 'order', label, [], { cards: arr.map((x) => x.n) })
    return v.order.map((i) => arr[i])
  }
  function relay(p, source, a = 0, d = 0, mark = '') {
    const label = mark || [a, d].map((v) => (v < 0 ? String(v) : '+' + v)).join('/')
    if (mark && p.marks.some((m) => m.label === mark)) return
    p.marks.push({ source, a, d, label })
    log(p, '神谕接力 · ' + label, 'relay')
  }
  function money(p, g = 0, grace = 0) {
    p.gold += g
    p.grace += grace
    if (g) {
      p.changes++
      if (p.field)
        for (const x of resident(p, 14)) if (use(p, 'eagle' + x.uid + ':' + b.turn)) buff(p, aura(14), 1, 0)
    }
    if (g || grace)
      log(
        p,
        [g && '金币 ' + (g > 0 ? '+' : '') + g, grace && '神恩 ' + (grace > 0 ? '+' : '') + grace]
          .filter(Boolean)
          .join(' · '),
      )
  }
  function spend(p, amount) {
    if (!amount) return
    check(p.gold >= amount, '技能所需金币不足')
    money(p, -amount)
    if (has(p, 11) && use(p, 'totem')) money(p, 1)
  }
  function* roll(p) {
    let n = die()
    if (has(p, 21) && (yield* yes(p, '命运重掷 · ' + n + ' 点', '重投'))) {
      const m = die()
      n = [n, m][yield* choose(p, '选择骰子', n + ' 点', m + ' 点')]
    }
    if (has(p, 48) && ready(p, 'dial', 3)) {
      const opts = [n, (n % 6) + 1, ((n + 4) % 6) + 1]
      const i = yield* choose(p, hex[48].name, ...opts.map((k) => k + ' 点'))
      if (i) use(p, 'dial', 3)
      n = opts[i]
    }
    log(p, '掷出 ' + n + ' 点', 'dice')
    return n
  }
  // A submerged run lives at the end of the deck. Insert new dives before
  // the run, keeping the first diver at the physical bottom for reverse.
  function tide(p) {
    p.metrics[2]++
    if (!p.field) return
    for (const x of resident(p, 25)) if (use(p, 'conch' + x.uid + ':' + b.turn)) buff(p, aura(25), 1)
  }
  function* dive(p, x, source, a = 0, d = a, exact = false) {
    if (!x) return
    let i = p.deck.length
    if (!exact && !has(p, 66)) while (i > 0 && p.deck[i - 1].deep) i--
    p.deck.splice(i, 0, x)
    x.deep = true
    x.dived = true
    enhance(x, source, a, d)
    tide(p)
    log(p, '潜航 · 置入牌库底', 'relay')
    const q = foe(p)
    if (x.n === 28 && q.field) buff(q, '潜航 · ' + name(28), q.field.atk > 1 ? -1 : 0, q.field.def > 1 ? -1 : 0)
    if (x.n === 33) {
      enhance(x, skill(33), 3)
      yield* stuff(p)
    }
  }
  function* reverse(p, a = 0, source = '逆流 · 破浪') {
    const x = p.deck.at(-1)
    if (!x) return
    take(p.deck, x)
    x.deep = false
    x.reversed = true
    enhance(x, source, a)
    p.deck.unshift(x)
    tide(p)
    log(p, '逆流 · 抽至待翻端', 'relay')
    yield* afterReverse(p, x)
  }
  function* afterReverse(p, x) {
    if (has(p, 35)) yield* move(p, yield* target(p, '三界神权 · 退场卡潜航', p.exit, true), 'bottom')
    if (
      has(p, 30) &&
      guard(p) &&
      !p.field.leaving &&
      p.field.def > 0 &&
      ready(p, 'jump', 2) &&
      p.deck.includes(x) &&
      (yield* yes(p, hex[30].name + ' · ' + name(x.n), '换位跃出'))
    ) {
      use(p, 'jump', 2)
      p.jump = x
    }
  }
  function* swapEnds(p) {
    if (p.deck.length < 2) return
    const top = p.deck.shift(),
      bot = p.deck.pop()
    bot.deep = false
    bot.reversed = true
    p.deck.unshift(bot)
    tide(p)
    yield* dive(p, top, '潜航 · 顶底对调', 0, 0, true)
    log(p, '顶底对调 · 逆流', 'relay')
    yield* afterReverse(p, bot)
  }
  function* inspected(p) {
    p.control++
    if (p.deck.length < 2) return
    if (p.hero === 1 && ready(p, 'star', 2) && p.deck.length >= 2) {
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
      cards: arr.map((x) => x.n),
      canSink: sink,
    })
    const sorted = v.order.map((i) => arr[i])
    p.deck.splice(0, arr.length, ...sorted.filter((x) => x !== arr[v.sink]))
    if (v.sink >= 0) yield* dive(p, arr[v.sink], label)
    log(p, label + ' · 已整理牌序')
    yield* inspected(p)
  }
  function* spy(p, num, label, sink = true) {
    const q = foe(p),
      arr = q.deck.slice(0, num)
    if (!arr.length) return
    if (sink) yield* move(q, yield* target(p, label + ' · 可将一张潜航', arr, true), 'bottom')
    else yield* ask(p, 'peek', label, ['确认检视'], { cards: arr.map((x) => x.n) })
    yield* inspected(p)
  }
  // Single entry point for movements across the five zones. Movement hooks
  // follow the physical card, including copies sharing the same seat.
  function* move(p, x, to, source = '轮转 · 回库', a = 0, d = a) {
    if (!x) return
    const fromBar = p.bar.includes(x),
      fromExit = p.exit.includes(x)
    take(p.deck, x)
    take(p.exit, x)
    x.deep = false
    if (fromBar) {
      const group = row(p, x)
      take(p.bar, x)
      if (x.n === 36 && !x.intruder && !x.reignited) {
        x.reignited = true
        to = 'bottom'
      }
      delete x.stone
      delete x.intruder
      delete x.seat
      for (const y of group)
        if (y.n === 56 && y !== x && p.bar.includes(y) && row(p, y).every(is(56))) yield* move(p, y, 'exit')
    }
    if (to === 'remove') {
      p.removed.push(x)
      log(p, name(x.n) + ' · 本战移除', 'leave', x.n)
      yield* phoenix(p)
      yield* embers(p)
    } else if (to === 'bar' || to === 'exit') {
      if (x.n >= 100) yield* spirit(p, x)
      else if (to === 'bar' && !isTalos(x.n) && x.n !== 97) yield* barrier(p, x)
      else yield* bury(p, x)
    } else if (to === 'send') {
      x.intruder = true
      x.stone = true
      yield* barrier(foe(p), x)
    } else {
      if (fromBar || fromExit) p.metrics[3]++
      if (fromExit) {
        p.returns++
        p.metrics[2]++
        x.revived = true
        for (const oak of resident(p, 47)) enhance(x, aura(47), 1)
        log(p, '回春 · ' + name(x.n) + ' 返回牌库', 'relay', x.n)
      }
      if (to === 'bottom') yield* dive(p, x, source, a, d)
      else {
        enhance(x, source, a, d)
        const i = to === 'second' ? 1 : to === 'shuffle' ? Math.floor(rand() * (p.deck.length + 1)) : 0
        p.deck.splice(i, 0, x)
      }
      if (fromExit) yield* returning(p)
    }
    checkLimits(p)
  }
  function* returning(p) {
    const q = foe(p),
      count = p.returns
    if (has(p, 32) && guard(q) && q.field.def > 1 && p.field && p.field.def > 0 && use(p, 'spring', 4)) {
      reduce(q, 1, hex[32].name)
      buff(p, oracle(32), 0, 1)
    }
    if (has(p, 70) && count % 3 === 0 && use(p, 'tree', 2)) {
      for (let i = 0; i < 2; i++) if (!(yield* clearSeat(p, '世界树盛放 · 移入退场区', true))) break
      relay(p, hex[70].name, 0, 0, '双倍登场')
    }
  }
  // Attribute a return to the effect that caused it, even if the fighter
  // belongs to another domain or the card came from a barrier seat.
  function* sunForge(p, count = 1) {
    if (!has(p, 51)) return
    while (count-- > 0 && p.spent.length && use(p, 'sunForge', 2))
      yield* forge(p, yield* target(p, hex[51].name, p.spent), true)
  }
  function* phoenix(p) {
    for (const x of p.exit.filter(is(43))) {
      if (p.exit.includes(x) && use(p, 'phoenix' + x.uid, 2)) {
        enhance(x, skill(43), 1, 1, true)
        yield* move(p, x, 'top')
      }
    }
  }
  function* embers(p) {
    if (has(p, 31) && use(p, 'ember', 3)) {
      yield* burn(p)
    }
  }
  function* burn(p) {
    const q = foe(p),
      x = q.deck[0]
    if (!x) return
    p.burns++
    log(p, '焚毁 · ' + name(x.n), 'hit', x.n)
    yield* move(q, x, 'remove')
    if (has(p, 68) && guard(q)) yield* direct(p, 2, hex[68].name)
    return x
  }
  function* stuff(p, x = foe(p).deck[0]) {
    const q = foe(p)
    if (!x || has(q, 45)) return
    q.forced = true
    yield* move(q, x, 'bar')
    q.forced = false
  }
  function* recover(p, arr = p.exit, a = 0, d = a, opt = false, label = '选择回到牌顶的卡牌') {
    const x = yield* target(p, label, arr, opt)
    yield* move(p, x, 'top', '回春 · ' + (p.field ? name(p.field.n) : '复苏'), a, d)
    return x
  }
  function* sequence(p, arr, num, a = 0, d = a, min = 0) {
    const list = yield* select(p, '按登场顺序回到牌顶', arr, num, min)
    for (const x of [...list].reverse())
      if (all(p).includes(x)) yield* move(p, x, 'top', '回春 · ' + (p.field ? name(p.field.n) : '复苏'), a, d)
    return list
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
    for (const y of row(p, x).reverse()) if (p.bar.includes(y)) yield* move(p, y, 'exit')
    return true
  }
  function* merge(p) {
    const valid = groups(p).filter((g) => g.every((x) => !x.intruder))
    // Two statues of the same character still have the same name.
    const partners = (group) => valid.filter((other) => other !== group && other[0].n !== group[0].n)
    const candidates = valid.filter((group) => partners(group).length)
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
  function* bury(p, x) {
    p.exit.push(x)
    log(p, name(x.n) + ' · 入墓', 'leave', x.n)
    measure(p)
    if (p.dark > p.darkLimit && active(p, 89) && use(p, 'rescue')) {
      for (const y of p.exit.filter(dark).slice(0, 2)) yield* move(p, y, 'remove')
    }
    if (x.n === 50) {
      const returned = yield* recover(
        p,
        p.exit.filter((y) => y !== x && low(y)),
      )
      if (returned) yield* sunForge(p)
    }
    if (x.n === 76 && p.exit.includes(x) && use(p, 'hebe' + x.uid, 2)) {
      enhance(x, skill(76), 1, 1, true)
      yield* move(p, x, 'top')
    }
    if (isTalos(x.n) && p.exit.includes(x)) {
      if (
        x.n === 94 &&
        ready(p, 'restart') &&
        p.gold &&
        (yield* yes(p, '神血栓 · 满状态重启', '1 金 · 装填至牌库第 2 张'))
      ) {
        use(p, 'restart')
        spend(p, 1)
        yield* move(p, x, 'second')
      }
      if (p.exit.includes(x) && has(p, 67) && p.gold && (yield* yes(p, hex[67].name, '1 金潜航'))) {
        spend(p, 1)
        yield* move(p, x, 'bottom')
      }
    }
    checkLimits(p)
  }
  function* barrier(p, x) {
    const seats = groups(p)
    let group = x.stone ? null : seats.find((g) => shared(p, x, g))
    if (x.n === 56 && !x.stone) {
      const host = yield* target(
        p,
        '爱神 · 选择寄生席位',
        seats.filter((g) => !g.some((y) => y.stone)).map((g) => g[0]),
      )
      if (!host) return yield* bury(p, x)
      group = row(p, host)
    }
    if (!group && has(p, 57) && p.slots >= 4) {
      const oldest = seats[0]
      for (const y of oldest) if (p.bar.includes(y)) yield* move(p, y, 'exit')
      for (const y of shuffle(p.exit, rand).slice(0, 2)) {
        if (!p.exit.includes(y)) continue
        p.recycled++
        yield* move(p, y, 'bottom')
      }
    }
    x.seat = group?.[0].seat ?? ++p.nextSeat
    p.bar.push(x)
    log(p, name(x.n) + ' · ' + (x.stone ? '独占新席' : group ? '叠席' : '进入结界'), 'leave', x.n)
    measure(p)
    if (dark(x) && p.bar.filter(dark).length >= 2) {
      const pair = p.bar.filter(dark).slice(0, 2)
      log(p, '冥河双渡', 'bond')
      p.crossing = true
      for (const y of pair) {
        if (!p.bar.includes(y)) continue
        yield* move(p, y, 'exit')
      }
      if (active(p, 90)) yield* move(p, p.exit[0], 'bottom')
      if (has(p, 36))
        yield* move(
          p,
          p.exit.find((y) => type(y) === '自然'),
          'top',
        )
      p.crossing = false
    }
    if (has(p, 8) && p.slots >= 7 && use(p, 'rear')) {
      for (const y of p.bar.filter(low).slice(0, 2)) if (p.bar.includes(y)) yield* move(p, y, 'exit')
    }
    checkLimits(p)
    if (has(p, 9) && types(p) >= 3 && use(p, 'trade')) money(p, 2)
    if (layers(p, 26) && layers(p, 27)) {
      const twins = yield* order(p, '双生海卫 · 选择潜航顺序', [resident(p, 26)[0], resident(p, 27)[0]])
      for (const y of twins) yield* move(p, y, 'bottom', '共席 · 双生海卫', 2)
      relay(p, '双生海卫', 0, 0, '免疫首次伤害')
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
  function* forge(p, x, bottom = false, a = 0) {
    if (!x) return
    take(p.spent, x)
    take(p.hand, x)
    log(p, '铸灵 · ' + name(x.n) + (bottom ? ' 置底' : ' 置顶'), 'relay', x.n)
    p.metrics[1]++
    yield* move(p, x, bottom ? 'bottom' : 'top', '铸灵 · ' + name(x.n), a)
    return x
  }
  function* spent(p, x) {
    p.spent.push(x)
    log(p, '失去灵力 · ' + name(x.n), 'leave', x.n)
    if (earth.includes(x.n) && has(p, 13) && use(p, 'fireTotem')) yield* forge(p, x, true)
    else if (resident(p, 56).some((y) => row(p, y).some(is(44))) && use(p, 'lovers')) charge(p, x)
    else if (heaven.includes(x.n) && has(p, 59) && !x.armory) {
      x.armory = true
      charge(p, x)
    }
    yield* embers(p)
  }
  function* spirit(p, x) {
    p.hand.push(x)
    const n = x.n,
      q = foe(p)
    const first = use(p, 'spirit')
    yield* phoenix(p)
    const times = has(p, 60) || (first && has(p, 42)) ? 2 : 1
    for (let i = 0; i < times; i++) {
      p.metrics[1]++
      log(p, '器灵归手 · ' + name(n), 'relay', n)
      switch (n) {
        case 100:
        case 101:
          yield* inspect(p, 3, name(n))
          if (n === 101) relay(p, name(n), 0, 0, '穿透')
          break
        case 102:
        case 111:
        case 112:
          yield* clear(p, false)
          break
        case 103:
        case 120:
          money(p, 1)
          break
        case 104:
          relay(p, name(n), 0, 0, '穿透')
          break
        case 105:
          relay(p, name(n), 3, 0)
          break
        case 106:
        case 118:
          yield* reverse(p)
          break
        case 107:
          yield* reverse(p, 2, equipment(n))
          break
        case 108:
          yield* move(p, p.deck[0], 'bottom', equipment(n), 2)
          break
        case 109:
          yield* burn(p)
          break
        case 110:
        case 121:
          charge(p, yield* target(p, name(n) + ' · 充能', p.spent))
          break
        case 113:
          yield* recover(p)
          break
        case 114:
          money(p, 1, 1)
          break
        case 115:
          relay(p, name(n), 0, 3)
          break
        case 116:
          if (q.field && q.field.origin < 100 && !q.field.leaving && q.field.def > 0) silence(q)
          else q.silence = true
          break
        case 117:
          relay(p, name(n), 0, 0, '免疫首次伤害')
          break
        case 119:
          p.freeSwap = (p.freeSwap || 0) + 1
          break
      }
    }
  }
  function* fetchSpirits(p, horn) {
    const arr = p.deck.slice(0, 3)
    if (!arr.length) return
    if (horn) {
      for (const x of yield* select(p, '丰饶之角 · 入墓或器灵归手', arr, 3)) {
        if (!p.deck.includes(x)) continue
        yield* move(p, x, 'exit')
        buff(p, equipment(113), 2)
      }
    } else {
      for (const x of arr)
        if (x.n >= 100 && p.deck.includes(x)) {
          yield* move(p, x, 'exit')
          buff(p, skill(42), 2, 1)
        }
      const rest = arr.filter((x) => p.deck.includes(x))
      const sorted = yield* order(p, '火焰妖姬 · 剩余牌排序', rest)
      for (const x of sorted) take(p.deck, x)
      p.deck.unshift(...sorted)
    }
    yield* inspected(p)
  }
  function* strip(p, q) {
    const f = q.field
    if (!f?.items.length) return
    const item = yield* target(p, '选择使其失灵的神器', f.items)
    const i = f.items.indexOf(item)
    f.items.splice(i, 1)
    f.gear.splice(i, 1)
    buff(q, '熔断 · ' + name(item.n), -item.atk, -item.def)
    if (item.n === 106) f.immune = false
    if (item.n === 108) f.lock = !broken() && f.gear.includes(108)
    if ([101, 104].includes(item.n) && !f.gear.some((n) => [101, 104].includes(n))) f.pierce = f.innatePierce
    yield* spent(q, item.card)
  }
  function* equip(p, x) {
    if (!x) return
    take(p.hand, x)
    take(p.spent, x)
    const f = p.field,
      q = foe(p)
    let n = x.n
    if (f.skill === 10 && earth.includes(n)) {
      const opts = heaven.filter((k) => C[k].domain === type(x))
      n = opts[yield* choose(p, '借神兵 · 升格本件神器', ...opts.map(name))]
    }
    const source = equipment(n)
    let { attack: a, defense: d } = C[n].equip
    if (n === 111) d = Math.max(0, d - (x.fatigue || 0))
    const before = [f.atk, f.max]
    buff(p, source, a, d)
    if (f.skill === 9) buff(p, skill(9), a, d)
    for (const y of resident(p, 56)) if (row(p, y).some((z) => type(z) === type(x))) buff(p, aura(56), 1)
    const item = {
      n,
      card: x,
      atk: f.atk - before[0],
      def: f.max - before[1],
    }
    f.items.push(item)
    f.gear.push(n)
    f.everEquipped = true
    log(p, '装备 · ' + name(n), 'equip', n)
    if (f.gear.length === 1 && f.origin < 100) for (const y of resident(p, 36)) buff(p, aura(36), 1, 0)
    if (f.skill === 11) {
      buff(p, skill(11), 2, 1)
      if (f.gear.length >= 2) f.pierce = true
    }
    switch (n) {
      case 100:
        yield* spy(p, 2, name(n))
        buff(p, source, 2, 1)
        break
      case 101:
        f.pierce = true
        break
      case 103:
        if (attack(p)) yield* direct(p, 2, name(n))
        break
      case 104:
        f.pierce = true
        break
      case 106:
        f.immune = !broken()
        break
      case 108:
        f.lock = !broken()
        break
      case 110: {
        const y = yield* clear(p, false, p.bar, 'remove')
        if (y) {
          buff(p, source, ...stats(y.n).map((v) => Math.ceil(v / 2)))
          if (p.spent.length) yield* forge(p, yield* target(p, '锻炉 · 铸灵', p.spent))
        }
        break
      }
      case 112:
        yield* recover(p, p.exit.filter(low))
        break
      case 113:
        yield* fetchSpirits(p, true)
        break
      case 116:
        silence(q, false, true)
        break
      case 117:
        yield* copy(p, 117)
        break
      case 118: {
        const arr = p.deck.slice(0, 3)
        const first = yield* target(p, '三线分织 · 驻入结界', arr)
        yield* move(p, first, 'bar')
        const second = yield* target(
          p,
          '三线分织 · 潜航 +2/2',
          arr.filter((y) => p.deck.includes(y)),
        )
        yield* move(p, second, 'bottom', source, 2)
        yield* inspected(p)
        break
      }
      case 120:
        if (guard(q)) {
          const avg = Math.floor((q.field.atk + q.field.def) / 2)
          assign(q, avg, avg, source)
        }
        break
      case 121:
        if (p.spent.length && use(p, 'hammer')) {
          const y = charge(p, yield* target(p, '神锤 · 充能并装备', p.spent))
          yield* equip(p, y)
        }
        break
    }
  }
  function* unequip(p, f, refund = false) {
    const recast = has(p, 43) && f.items.length && use(p, 'recast', 2)
    const dual = has(p, 54) && f.items.length ? yield* target(p, '千手百兵王 · 选择充能的神器', f.items) : null
    for (const item of f.items) {
      const { card: x } = item
      if (
        refund ||
        item.flash ||
        item === dual ||
        (f.skill >= 92 && f.skill <= 94 && f.returnGear) ||
        (f.origin >= 100 && f.spiritGear)
      ) {
        charge(p, x)
      } else if (f.skill === 9 && !x.passed) {
        x.passed = true
        p.legacy.push(x)
      } else if (recast) yield* forge(p, x, true)
      else yield* spent(p, x)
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
  function dispel(p, source) {
    const f = p.field
    if (!f) return
    const relevant = f.buffs.filter((r) => !r.source.startsWith('装备 · '))
    const positive = (k) => relevant.reduce((sum, r) => sum + Math.max(0, r[k]), 0)
    buff(p, source, -positive('atk'), -Math.min(positive('def'), Math.max(0, f.def - 1)))
    charges.delete(f.card)
    silence(p)
  }
  function* exchange(p, x, y) {
    if (!x || !y) return
    const dest = p.bar.includes(x) ? 'bar' : 'exit'
    take(p.deck, y)
    yield* move(p, x, 'top')
    yield* move(p, y, dest)
    p.control++
  }
  function* copy(p, mode) {
    const f = p.field,
      q = foe(p)
    const pool = all(p)
      .concat(mode === 96 ? p.deck.slice(-1) : mode === 117 ? [] : q.bar)
      .filter((x) => x.n < 100 && C[x.n].rarity !== 'SP' && (mode !== 77 || x.n !== 77))
    const label = mode === 117 ? '重塑' : mode === 77 ? '效仿' : '拟态'
    const x = yield* target(p, label + ' · 选择技能来源', pool)
    if (!x) return false
    f.copied = true
    f.skill = x.n
    if (mode === 96 || mode === 97 || mode === 117) f.n = x.n
    if (mode === 117) {
      const [a, d] = stats(x.n)
      f.card.n = x.n
      // 重塑 changes the printed base. Keep equipment, buffs and damage
      // separate so effects consulting base defense see the new character.
      f.atk += a - f.base.atk
      f.max += d - f.base.def
      f.def += d - f.base.def
      f.base = { atk: a, def: d }
      if (f.atk < 0 || f.def < 1) assign(p, Math.max(0, f.atk), Math.max(1, f.def), '重塑 · ' + name(x.n))
    }
    log(p, label + ' · ' + name(x.n), 'bond', x.n)
    if (mode === 77 && all(p).includes(x) && (yield* yes(p, '效仿 · ' + name(x.n), '送回牌库底')))
      yield* move(p, x, 'bottom')
    if (x.n === 77) return yield* copy(p, 77)
    if (!f.silent && innatePierce(x.n)) f.pierce = true
    const times = f.twice ? 2 : 1
    for (let i = 0; i < times && !f.silent; i++) yield* entry(p, x.n)
    return true
  }
  function* apollo(p) {
    yield* burn(p)
    if (guard(foe(p))) yield* direct(p, 2, name(45))
    if (active(p, 55)) yield* recover(p)
  }
  function* queen(p) {
    yield* move(p, yield* target(p, '海后 · 潜航 +2/2', p.bar), 'bottom', skill(29), 2)
  }
  function* terrain(p, n) {
    const arr = p.deck.slice(0, n === 69 ? 2 : 3)
    if (!arr.length) return
    if (n === 69) {
      const bottom = p.deck.at(-1)
      const unique = [...new Set([...arr, bottom])]
      const sorted = yield* order(p, '灶神侍女 · 最后一张放回牌底', unique)
      for (const x of unique) take(p.deck, x)
      const sink = sorted.pop()
      for (const x of sorted) x.deep = false
      p.deck.unshift(...sorted)
      if (sink === bottom) p.deck.push(sink)
      else {
        bottom.reversed = true
        yield* dive(p, sink, skill(n), 0, 0, true)
        tide(p)
        yield* afterReverse(p, bottom)
      }
    } else if (n === 74) {
      if (new Set(arr.filter((x) => x.n < 100).map(type)).size >= 2 && use(p, 'rainbow')) {
        const top = yield* target(
          p,
          '彩虹女神 · 置顶并双倍登场',
          arr.filter((x) => x.n < 100),
        )
        top.double = true
        yield* move(p, top, 'top')
      } else yield* ask(p, 'peek', name(n) + ' · 检视牌顶', ['确认检视'], { cards: arr.map((x) => x.n) })
    } else {
      const x = yield* target(p, n === 70 ? '白昼女神 · 空投结界' : '黑夜女神 · 潜航 +2/2', arr, n === 70)
      if (x) yield* move(p, x, n === 70 ? 'bar' : 'bottom', skill(n), n === 71 ? 2 : 0)
      const rest = yield* order(
        p,
        '整理剩余牌序',
        arr.filter((y) => y !== x && p.deck.includes(y)),
      )
      for (const y of rest) take(p.deck, y)
      p.deck.unshift(...rest)
    }
    yield* inspected(p)
  }
  // Resolving a remote entry (Athena) dispatches only the selected entry
  // effect. Persistent and departure effects still belong to the fighter.
  function* entry(p, n) {
    const f = p.field,
      q = foe(p),
      own = skill(n),
      label = name(n)
    const add = (a, d = a) => buff(p, own, a, d)
    const top = (k) => p.deck.slice(0, k)
    const defender = () => guard(q) && q.field.def > 0
    const boost = () => {
      f.pierce = true
    }
    let x, list, num
    switch (n) {
      case 2:
        yield* inspect(p, 3, label, true)
        break
      case 3:
        if (yield* yes(p, '决死冲锋 · 交战后移除', '冲锋 +3/2')) {
          f.suicide = true
          add(3, 2)
        }
        break
      case 5:
        yield* reverse(p, 1, own)
        break
      case 6:
        if (all(p).length) {
          x = yield* target(p, '改命 · 选择交换的牌顶卡', top(3), true)
          if (x) yield* exchange(p, yield* target(p, '改命 · 选择回顶卡', all(p)), x)
        }
        yield* inspect(p, 3, label)
        break
      case 8:
        num = formation(p, sparta).length
        if (num) {
          add(num, 2 * num)
          boost()
        }
        break
      case 11:
        if (p.hand.length < 2 && ready(p, 'lift')) {
          x = yield* target(p, '赫拉克勒斯 · 重举神器', p.spent, true)
          if (x) {
            use(p, 'lift')
            yield* equip(p, x)
          }
        }
        break
      case 12:
        if (!has(q, 45) && p.bar.length) {
          q.forced = true
          yield* move(p, yield* target(p, '伪装 · 塞入对手结界', p.bar, true), 'send')
          q.forced = false
        }
        num = q.slots - p.slots
        if (num > 0) {
          add(2 * num, num)
          boost()
        }
        break
      case 13:
        charge(p, yield* target(p, '阿喀琉斯 · 充能', p.spent))
        break
      case 15:
        if (p.gold < q.gold) {
          money(p, 1)
          f.applePaid = true
        }
        break
      case 16:
        if (p.deck.length && p.gold) {
          x = yield* target(p, '风神信使 · 1 金换位', p.bar, true)
          if (x) {
            spend(p, 1)
            x.pierce = true
            yield* exchange(p, x, p.deck[0])
          }
        }
        break
      case 17:
        for (const k of yield* modes(p, label, '偷取 1 金', (p.gold || p.democracy) && '1 金 · +3/0 与穿透')) {
          if (k) {
            spend(p, 1)
            add(3, 0)
            boost()
          } else {
            if (q.gold) money(q, -1)
            money(p, 1)
          }
        }
        break
      case 19:
        add(Math.min(4, p.changes), 0)
        break
      case 21:
        if (p.gold && (yield* yes(p, label, '1 金 · 获得神恩、破障并接力穿透'))) {
          spend(p, 1)
          money(p, 0, 1)
          if (defender()) {
            q.field.disarmed = true
            q.field.immune = false
          }
          relay(p, label, 0, 0, '穿透')
        }
        break
      case 22:
        x = yield* recover(p, p.bar, 0, 0, true, '雷鹰 · 回顶并借攻')
        if (x) add(C[x.n].attack, 0)
        break
      case 23: {
        if (!attack(p) || !p.gold) break
        const options = range(Math.min(3, p.gold)).map((k) => k + 1 + ' 金')
        const count = yield* choose(p, '天雷 · 每金 3 点直伤', '跳过', ...options)
        spend(p, count)
        for (let i = 0; i < count; i++) {
          yield* settleHits(p)
          yield* direct(p, 3, '天雷')
        }
        yield* settleHits(p)
        break
      }
      case 24: {
        const limit = Math.min(3, groups(p).filter((g) => g.length >= 2).length)
        for (let k = 0; k < limit; k++) {
          money(p, 1)
          x = q.deck[0]
          if (!x) continue
          log(p, '拉冬揭示 · ' + name(x.n), 'skill', x.n)
          if (C[x.n].defense <= 5) yield* stuff(p, x)
          else yield* move(q, x, 'bottom')
        }
        break
      }
      case 26:
      case 27:
        if (n === 27) yield* swapEnds(p)
        if (has(p, 40)) yield* move(p, p.deck.find(is(53 - n)), 'top')
        break
      case 28:
        yield* move(p, p.deck[0], 'bottom', own, 1)
        break
      case 29:
        yield* queen(p)
        break
      case 30: {
        const mode = yield* modes(p, label, p.deck.length && '卷入牌顶', p.bar.length && '卷入整席', false)
        for (const k of mode) {
          if (k) {
            x = yield* target(
              p,
              '选择整席潜航',
              groups(p).map((g) => g.at(-1)),
            )
            list = x ? yield* order(p, '先选的牌先逆流', row(p, x)) : []
          } else list = yield* select(p, '选择潜航顺序', p.deck.slice(0, 2), 2)
          for (const y of list) if (p.deck.includes(y) || p.bar.includes(y)) yield* move(p, y, 'bottom')
          for (let i = 0; i < Math.min(2, list.length); i++) yield* reverse(p)
        }
        break
      }
      case 32:
        if (f.card.dived || f.rev) f.combo = true
        break
      case 33:
        if (f.card.dived) {
          if (defender()) reduce(q, Math.max(0, q.field.def - 4), label)
          boost()
        }
        break
      case 35:
        for (const k of yield* modes(p, label, defender() && '海啸掀台', '深渊齐射')) {
          if (k) {
            yield* reverse(p, 2, own)
            yield* reverse(p, 2, own)
          } else {
            yield* leave(q, 'bottom')
            yield* replacement(q)
          }
        }
        break
      case 37:
        if (yield* clear(p, false)) {
          x = yield* target(
            p,
            '猎犬 · 充能',
            p.spent.filter((y) => !heaven.includes(y.n)),
          )
          if (x) charge(p, x)
        }
        break
      case 39:
        if (p.deck[0]?.n >= 100) {
          yield* move(p, p.deck[0], 'bar')
        }
        break
      case 40:
        if (defender() && q.field.items.length) yield* strip(p, q)
        else yield* burn(p)
        break
      case 41:
        yield* forge(p, yield* target(p, '独眼巨人 · 铸灵置顶 +2/2', p.hand.concat(p.spent)), false, 2)
        break
      case 42:
        yield* fetchSpirits(p, false)
        break
      case 44:
        for (let i = 0; i < 2; i++) {
          x = yield* target(p, '火神 · 选择失灵神器', p.spent, true)
          if (!x) break
          if (yield* choose(p, label, '充能', '铸灵')) yield* forge(p, x)
          else charge(p, x)
        }
        break
      case 45:
        yield* apollo(p)
        break
      case 46:
        for (let i = 0; i < 3; i++) {
          if (!(yield* clear(p, true, p.bar, 'remove'))) break
          add(2, 1)
          if (i === 1) {
            boost()
            yield* burn(p)
            yield* burn(p)
          }
        }
        break
      case 48:
        yield* clear(p)
        if (yield* recover(p, p.exit.filter(not(48)))) yield* sunForge(p)
        break
      case 51:
        for (let i = 0; i < 2; i++) {
          if (!(yield* clear(p))) break
          add(1)
        }
        break
      case 52:
        x = yield* recover(p, all(p))
        if (x) {
          x.immune = true
          yield* sunForge(p)
        }
        break
      case 53:
        list = yield* sequence(p, p.exit, 2)
        yield* sunForge(p, list.length)
        if (list.length === 2 && (type(list[0]) !== type(list[1]) || list[0].n === list[1].n)) boost()
        break
      case 54:
        if (f.rev || f.card.revived || f.fromBottom) {
          add(2, 1)
          enhance(f.card, own, 2, 1, true)
          if (attack(p)) boost()
        }
        break
      case 55:
        num = Math.min(active(p, 45) ? 9 : 6, all(p).filter(low).length)
        if (defender())
          for (let i = 0; i < num; i++) {
            yield* damage(q, 1, '月影箭')
            if (!defender()) {
              assault(p, own, num - i - 1)
              break
            }
          }
        break
      case 56:
        if (defender()) {
          const t = q.field
          const a = Math.max(1, Math.floor(t.atk / 2)),
            d = Math.max(1, Math.floor(t.def / 2))
          assign(q, a, d, own)
        }
        break
      case 57:
        for (let i = 0; i < 2; i++) if (!(yield* clear(p))) break
        list = yield* sequence(p, p.exit, 3, 1)
        if (list.some(dark)) money(p, 0, 1)
        yield* sunForge(p, list.length)
        break
      case 61:
      case 68:
        num = formation(p, gorgon).filter((x) => gorgon(x) && (n !== 68 || x.n !== 68)).length
        add(num, num * 2)
        if (n === 61 && num) f.rebound = true
        break
      case 64:
        list = q.deck.slice(0, 2)
        if (list.length === 2) {
          if (type(list[0]) === type(list[1])) {
            yield* spy(p, 2, label, false)
            add(2, 3)
          } else {
            yield* stuff(p, yield* target(p, '斯芬克斯之谜 · 压入结界', list))
            yield* inspected(p)
          }
        } else if (list.length) yield* spy(p, 2, label, false)
        break
      case 65:
        if (defender() && q.field.def > 5) reduce(q, q.field.def - 3, label)
        break
      case 66:
        for (const k of yield* modes(p, label, '造山合席', p.bar.length && '泥土重塑')) {
          if (k) p.reshape = (yield* target(p, '泥土重塑 · 下一张 N/R 变身', p.bar))?.n
          else {
            yield* merge(p)
            add(p.slots)
          }
        }
        break
      case 67:
        if (
          defender() &&
          (yield* clear(p, true, p.bar.filter(domain(p, '大地')), 'exit', '角力抱摔 · 移入退场区'))
        ) {
          const value = q.field.base.atk
          yield* damage(q, f.base.atk, label)
          yield* damage(p, value, label)
          if (q.field.def <= 0) changeDefense(f, '回复 · ' + label, f.max - f.def)
        }
        break
      case 69:
      case 70:
      case 71:
      case 74:
        yield* terrain(p, n)
        break
      case 72: {
        const parity = yield* choose(p, label, '偶数', '奇数')
        if ((yield* roll(p)) % 2 === parity) {
          money(p, 1, 1)
          if (use(p, 'luck')) relay(p, label, 0, 0, '双倍登场')
        }
        break
      }
      case 73:
        add(types(p))
        break
      case 75:
        for (const k of yield* modes(
          p,
          label,
          '获得 2 金',
          (p.gold || p.democracy) && all(p).length && '黄金赎魂',
        )) {
          if (!k) {
            money(p, 2)
          } else {
            list = yield* select(p, '赎魂 · 每张 1 金，按登场顺序选择', all(p), Math.min(2, p.gold), 1)
            spend(p, list.length)
            for (const x of list.reverse()) if (all(p).includes(x)) yield* move(p, x, 'top')
          }
        }
        break
      case 78:
        if (types(p) >= 3) boost()
        break
      case 79:
        yield* inspect(p, 3, label)
        list = p.bar.filter((x) => !high(x.n))
        for (const k of yield* modes(p, label, list.length && '军略回响', p.bar.length && '圣盾净场')) {
          if (k) {
            if (yield* clear(p, false)) f.immune = true
          } else yield* entry(p, (yield* target(p, '军略回响 · 发动登场技', list)).n)
        }
        break
      case 80:
        for (const k of yield* modes(p, label, p.bar.length && '时空回卷', '未来坍缩')) {
          if (k) {
            yield* reverse(p, 2, own)
            yield* reverse(p, 2, own)
            if (use(p, 'future')) relay(p, label, 0, 0, '双倍登场')
          } else {
            x = yield* target(
              p,
              '时空回卷 · 整席潜航',
              groups(p).map((g) => g.at(-1)),
            )
            for (const z of yield* order(p, '指定潜航顺序', row(p, x)))
              if (p.bar.includes(z)) yield* move(p, z, 'bottom', own, 2)
            yield* recover(p, p.bar)
          }
        }
        break
      case 82:
        list = top(2)
        if (list.length) yield* ask(p, 'peek', label, ['确认检视'], { cards: list.map((x) => x.n) })
        if (yield* clear(p, true, list.filter(dark))) add(2, 0)
        yield* inspected(p)
        break
      case 83:
        add(Math.min(4, Math.floor(grave(p) / 2)))
        break
      case 84:
        list = p.exit
        for (const k of yield* modes(
          p,
          label,
          list.length && '返阳渡',
          p.bar.length && p.deck.length && '入冥渡',
        )) {
          if (k) {
            x = p.deck[0]
            yield* clear(p, false)
            if (p.deck.includes(x)) yield* move(p, x, 'exit')
          } else yield* sequence(p, list, 2)
        }
        break
      case 85:
        if (defender() && q.field.def <= Math.min(8, grave(p))) {
          changeDefense(q.field, '斩决 · ' + label, -q.field.def)
          log(p, '死神斩决', 'kill')
        }
        break
      case 86:
        if (defender()) dispel(q, own)
        for (const z of yield* select(p, '潜航 +1/1', p.exit, 2))
          if (p.exit.includes(z)) yield* move(p, z, 'bottom', own, 1)
        break
      case 87:
        if (grave(p) >= 6) {
          add(3, 2)
          boost()
          if (grave(p) >= 9 && grave(p) <= 10) yield* sequence(p, p.exit.filter(dark), 3, 0, 0, 3)
        }
        break
      case 89:
        for (const k of yield* modes(p, label, p.exit.length && '冥冬食籽', p.exit.length && '春回大地')) {
          if (k) yield* sequence(p, p.exit, 2)
          else
            for (let i = 0; i < 2; i++) {
              if (!(yield* clear(p, true, p.exit, 'remove'))) break
              money(p, 0, 1)
              add(2)
            }
        }
        break
      case 90:
        num = Math.min(4, Math.floor(p.exit.length / 2))
        if (defender() && num) {
          const a = Math.min(q.field.atk, num),
            d = Math.min(q.field.def - 1, num)
          buff(q, own, -a, -d)
          add(a, d)
        }
        break
      case 95:
        money(p, 2)
        if (defender() && p.gold >= 2 && (yield* yes(p, '点金之触', '耗 2 金 · 纯金雕像'))) {
          spend(p, 2)
          if (defender()) {
            silence(q, true)
            buff(q, own, -q.field.atk, 0)
            q.field.golden = true
            q.field.card.goldStatue = true
          }
        }
        break
      case 99: {
        const free = has(p, 65)
        const fix = (p.grace || free) && (yield* yes(p, '潘多拉魔盒', free ? '指定点数' : '1 神恩指定点数'))
        if (fix && !free) money(p, 0, -1)
        const value = fix
          ? 1 + (yield* choose(p, '指定魔盒点数', '1', '2', '3', '4', '5', '6'))
          : yield* roll(p)
        if (value <= 2) {
          for (const s of [p, q])
            for (let i = 0; i < 2; i++) {
              if (s === p) yield* move(p, p.deck[0], 'bar')
              else yield* stuff(p)
            }
          relay(p, label, 0, 0, '双倍登场')
        } else if (value <= 4) {
          if (defender()) {
            const a = f.atk,
              d = f.def
            assign(p, Math.min(12, q.field.atk), Math.min(12, q.field.def), own)
            assign(q, Math.min(12, a), Math.min(12, d), own)
          }
        } else {
          yield* recover(p)
          charge(p, yield* target(p, '希望永存 · 充能', p.spent))
          money(p, 2)
        }
        break
      }
    }
  }
  function* beforeFlip(p, isAttack) {
    const bones = p.exit.filter(is(81))
    if (bones.length >= 3 && (yield* yes(p, '冥响 · 骸骨兵', '合体为 7/3 穿透骨魔'))) {
      for (const x of bones.slice(0, 2)) yield* move(p, x, 'remove')
      bones[2].demon = true
      yield* move(p, bones[2], 'top')
    }
    if (p.hero === 2 && ready(p, 'doctor', 2) && p.bar.length) {
      const x = yield* target(
        p,
        p.exit.length ? '冥河手术刀 · 选择结界角色与退场区互换' : '冥河手术刀 · 选择结界角色入墓',
        p.bar,
        true,
      )
      if (x) {
        const y = yield* target(p, '移植 · 选择退场角色', p.exit)
        use(p, 'doctor', 2)
        take(p.exit, y)
        yield* move(p, x, 'exit')
        yield* move(p, y, 'bar')
      }
    }
    if (p.hero === 5 && !p.used.smith) {
      const x = yield* target(p, '神匠回炉术 · 铸灵置顶', p.spent, true)
      if (x) {
        use(p, 'smith')
        yield* forge(p, x)
      }
    }
    if (has(p, 62) && ready(p, 'cut', 2) && p.deck.length) {
      const i = yield* ask(p, 'peek', '剪断命线 · 牌库顶', ['保留', '入墓并让下一棒双倍登场'], {
        cards: [p.deck[0].n],
      })
      if (i) {
        use(p, 'cut', 2)
        yield* move(p, p.deck[0], 'exit')
        relay(p, hex[62].name, 0, 0, '双倍登场')
      }
    }
    if (!p.deck.length && layers(p, 57) && use(p, 'harvest')) {
      const x = resident(p, 57)[0]
      yield* move(p, x, 'exit')
      const arr = shuffle(
        p.exit.filter((y) => y !== x),
        rand,
      ).slice(0, 4)
      for (const y of arr)
        if (p.exit.includes(y)) {
          yield* move(p, y, 'shuffle')
          yield* sunForge(p)
        }
    }
    if (!p.deck.length && has(p, 25) && p.size === p.minimum && use(p, 'loop')) {
      yield* sequence(p, p.exit, 4, 0, 0, 4)
    }
    if (
      isAttack &&
      has(p, 7) &&
      p.deck.length >= 2 &&
      ready(p, 'tactic', 2) &&
      (yield* yes(p, hex[7].name, '翻两张选一张'))
    ) {
      use(p, 'tactic', 2)
      return true
    }
    return false
  }
  function assault(p, source, amount) {
    const f = p.field,
      before = f.atk
    buff(p, source, amount, 0)
    f.assault = (f.assault || 0) + f.atk - before
  }
  function defend(p) {
    const f = p.field
    f.role = '守'
    if (f.assault) buff(p, '转守 · 攻擂加成', -f.assault, 0)
    if (has(p, 10)) buff(p, oracle(10), 0, f.base.def >= 6 ? 3 : 2)
  }
  function bonuses(p) {
    const f = p.field,
      x = f.card,
      q = foe(p),
      n = f.n
    const pending = charges.get(x) || []
    for (const c of pending.sort((a, b) => (a.def < 0) - (b.def < 0))) buff(p, c.source, c.atk, c.def)
    charges.set(
      x,
      pending.filter((c) => c.lasting),
    )
    // A spirit fights independently. Relay marks wait for a character.
    if (n < 100)
      for (const m of p.marks.splice(0)) {
        buff(p, '接力 · ' + m.source, m.a, m.d)
        if (m.label === '穿透') f.pierce = true
        if (m.label === '免疫首次伤害') f.immune = true
        if (m.label === '双倍登场') f.twice = true
      }
    if (x.demon || x.pierce) f.pierce = true
    if (x.immune) f.immune = true
    if (x.double) f.twice = true
    x.pierce = x.immune = x.double = false
    if (f.origin >= 100) {
      if (has(p, 18)) buff(p, oracle(18), 2)
      if (has(p, 60)) buff(p, oracle(60), 2)
      for (const y of resident(p, 36)) buff(p, aura(36), 1, 0)
    }
    if (matches(p, f, '大地', true)) for (const y of resident(p, 58)) buff(p, aura(58), 1)
    if (matches(p, f, '凡人', true)) {
      const squad = formation(p, sparta).filter(sparta)
      if (layers(p, 0) && squad.length) buff(p, aura(0), Number(squad.length >= 3), squad.length)
    }
    if (dark(f) && active(p, 90)) buff(p, aura(90), 1)
    for (const y of resident(p, 56))
      if (row(p, y).some((z) => y !== z && matches(p, f, type(z), true))) buff(p, aura(56), 1)
    if (has(p, 6)) for (const g of groups(p)) if (g.length >= 2 && g.some(is(n))) buff(p, oracle(6), 2, 1)
    if (n < 100 && has(p, 41) && [3, 7].includes(p.draws)) f.twice = true
    if (has(p, 52) && C[n].rarity === 'SSR' && use(p, 'throne')) f.twice = true
    if (has(p, 63)) buff(p, oracle(63), Math.min(4, Math.floor(p.gold / 6)))
    if (p.democracy && low(f)) buff(p, oracle(64), 3)
    if (attack(p)) {
      const before = f.atk
      if (has(p, 23)) buff(p, oracle(23), 2, 0)
      if (has(p, 37) && q.slots >= 6) buff(p, oracle(37), 2, 0)
      f.assault = f.atk - before
      if (has(p, 58) || (has(p, 37) && q.slots >= 6)) f.pierce = true
    } else defend(p)
  }
  function* reveal(p, isAttack, forced) {
    const q = foe(p)
    const two = forced ? false : yield* beforeFlip(p, isAttack)
    const inverted = has(p, 66)
    // An empty deck still belongs to the player about to draw. Complete
    // all recovery choices and wait for that player's draw before ending.
    if (!p.deck.length) {
      const purpose = b.overflow ? '抵御穿透' : isAttack ? '攻擂' : '守擂'
      yield* ask(p, 'flip', `需要翻牌${purpose} · 牌库已空`, ['确认无牌可翻'])
      if (q.burns) q.metrics[4] += q.burns
      lose(p, '牌库耗尽', `需要翻牌${purpose}时，牌库已无可用卡牌`)
    }
    yield* ask(
      p,
      'flip',
      b.overflow ? '穿透来袭 · 翻牌防守' : (inverted ? '从牌底' : '') + (isAttack ? '翻牌攻擂' : '翻牌守擂'),
      ['翻开卡牌'],
    )
    let x
    if (forced) x = take(p.deck, forced)
    else if (two) {
      const arr = inverted ? p.deck.splice(-2).reverse() : p.deck.splice(0, 2)
      x = yield* target(p, '临阵易位 · 选择出战卡', arr)
      yield* dive(
        p,
        arr.find((y) => y !== x),
      )
    } else x = inverted ? p.deck.pop() : p.deck.shift()
    let fromBottom = x.deep
    x.deep = false
    let switched = false
    if (x.n < 100 && p.bar.length && !forced) {
      const leon = p.freeSwap || (p.hero === 3 && ready(p, 'phalanx', 2))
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
          switched = true
        }
        p.control++
        yield* move(p, swap, 'top')
        take(p.deck, swap)
        yield* move(p, x, 'bar')
        x = swap
        fromBottom = false
      }
    }
    const reshaped = p.reshape != null && low(x)
    if (reshaped) {
      x.n = p.reshape
      delete p.reshape
    }
    const n = x.n,
      [a, d] = x.demon ? [7, 3] : stats(n)
    const elite = p.elites.includes(n)
    const base = { atk: a + 2 * Number(elite), def: d + 2 * Number(elite) }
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
      hits: 0,
      fromBottom,
      rev: x.reversed,
      copied: reshaped,
    })
    x.reversed = false
    if (n < 100) p.draws++
    log(p, name(n) + ' · ' + f.role + '擂登场', 'enter', n)
    if (n < 100 && (p.silence || x.goldStatue || q.field?.skill === 68 || q.field?.gear.includes(116))) {
      silence(p, false, !p.silence && !x.goldStatue)
      p.silence = false
    }
    if (f.skill === 68) silence(q, false, true)
    if (switched) buff(p, '契约 · 方阵换防', 1)
    bonuses(p)
    if (n === 97) f.twice = true
    if (f.twice) log(p, '双倍登场', 'bond')
    if (!f.silent && innatePierce(n)) f.pierce = true
    if (n < 100 && !f.silent && p.ban !== p.draws) {
      const mimic = [77, 96, 97].includes(n)
      if (mimic) yield* copy(p, n)
      else {
        const times = f.twice ? 2 : 1
        for (let i = 0; i < times && !f.silent; i++) yield* entry(p, n)
      }
      if (isAttack) yield* settleHits(p)
    } else if (n < 100 && p.ban === p.draws) log(p, '神权禁令 · 登场技失效', 'mute')
    x.revived = false
    f.innatePierce = f.pierce
    if (n < 100) for (const y of p.legacy.splice(0)) yield* equip(p, y)
    const canLend = layers(p, 44) && ready(p, 'spiritGear')
    const cap = n >= 100 ? Number(!!canLend || has(p, 60)) : 1 + Number(f.skill === 11) + Number(has(p, 54))
    while (p.hand.length && f.gear.length < cap && f.def > 0) {
      const y = yield* target(p, '选择神器装备', p.hand, true, 'equip')
      if (!y) break
      yield* equip(p, y)
      if (isAttack) yield* settleHits(p)
    }
    if (n >= 100 && f.gear.length && canLend) f.spiritGear = use(p, 'spiritGear')
    if (f.skill === 10 && !f.gear.length) f.immune = true
    if (x.goldStatue) buff(p, skill(95), -f.atk, 0)
    if (has(p, 68) && q.deck.length <= 5 && matches(p, f, '烈焰')) buff(p, oracle(68), f.atk, 0)
    if (broken()) f.immune = false
    if (p.jump && guard(p)) yield* jump(p)
    checkLimits(p)
    p.metrics[5] = Math.max(p.metrics[5], f.atk + f.def)
  }
  function* replacement(p, x) {
    yield* reveal(p, false, x)
    yield* ask(p, 'stand', b.overflow ? '抵御穿透伤害' : '守擂角色就位', ['确认守擂'])
  }
  function* jump(p) {
    const x = p.jump
    delete p.jump
    if (!p.deck.includes(x) || !guard(p) || p.field.def <= 0) return
    yield* leave(p, 'bottom')
    if (p.deck.includes(x)) yield* reveal(p, false, x)
    else yield* reveal(p, false)
  }
  function* defeat(p, f) {
    const q = foe(p),
      x = f.card,
      n = f.skill
    if (f.suicide || n === 98) return 'remove'
    if (isTalos(x.n) || x.n === 97 || n === 43 || f.gear.includes(102)) return 'exit'
    if (x.n === 96) return use(p, 'water' + x.uid) ? 'bottom' : 'exit'
    if (n === 62 && !has(q, 45)) return 'send'
    if (x.n === 99 && has(p, 65) && use(p, 'box', 2)) return 'bottom'
    if (f.gear.includes(107)) {
      enhance(x, equipment(107), 3)
      p.tridentReturns++
      return 'bottom'
    }
    if (n === 38 && f.everEquipped && use(p, 'fire' + x.uid)) {
      enhance(x, skill(38), 2, 0, true)
      return 'top'
    }
    if (n === 31 && p.deck.length && use(p, 'horse' + x.uid)) {
      f.countercurrent = true
      return 'bottom'
    }
    if (n === 34 && x.grown && use(p, 'hydra', 2)) return 'bottom'
    if (n === 49 && p.bar.some(is(49))) {
      yield* move(p, p.bar.find(is(49)), 'exit')
      enhance(x, skill(n), 1)
      f.natureReturn = true
      return 'bottom'
    }
    if (n === 88 && ready(p, 'gate') && p.exit.some(dark) && (yield* yes(p, '冥门洞开', '移除并召回'))) {
      use(p, 'gate')
      f.gate = true
      return 'remove'
    }
    if (has(p, 55) && dark(x) && grave(p) >= 8) {
      yield* move(p, p.exit.find(dark), 'bottom')
      return 'exit'
    }
    if (has(p, 12) && matches(p, f, '海洋') && use(p, 'sea')) {
      enhance(x, oracle(12), 2)
      return 'bottom'
    }
    if (has(p, 14) && matches(p, f, '自然') && use(p, 'forest')) return 'exit'
    if (has(p, 19) && ready(p, 'boat', 2) && (yield* yes(p, hex[19].name, '改道入墓'))) {
      use(p, 'boat', 2)
      return 'exit'
    }
    return 'bar'
  }
  function* leave(p, forced, refund = false) {
    const f = p.field
    if (!f || f.leaving) return
    f.leaving = true
    const q = foe(p),
      x = f.card,
      n = f.skill
    const lost = !forced
    if (lost) {
      if (n === 7) yield* stuff(p)
      if (n === 59 && q.field) {
        q.field.mud = true
      }
      if (n === 60 && attack(p) && q.field?.def > 0 && !has(q, 45)) silence(q)
      if (attack(p) && has(p, 5)) relay(p, hex[5].name, Math.min(3, Math.ceil(f.base.atk / 2)), 0)
      if (
        q.field?.skill === 68 ||
        q.field?.gear.includes(116) ||
        (q.field &&
          matches(q, q.field, '大地') &&
          ((has(q, 15) && use(q, 'earthTotem')) || (attack(p) && has(q, 33) && use(q, 'maze'))))
      )
        f.stone = true
    }
    if (n === 98) {
      for (const y of yield* select(p, '阿特拉斯 · 选择潜航顺序', p.bar, 2)) {
        if (p.bar.includes(y)) yield* move(p, y, 'bottom')
      }
    }
    const mirrorReturn = f.copied && has(p, 71) && use(p, 'copy' + x.uid)
    const to = mirrorReturn ? 'bottom' : forced || (x.n >= 100 ? 'hand' : yield* defeat(p, f))
    if (f.items.length && f.skill >= 92 && f.skill <= 94)
      f.returnGear = f.skill === 94 || use(p, 'machine' + x.uid)
    yield* unequip(p, f, refund)
    p.field = null
    if (x.n >= 100) yield* spirit(p, x)
    else {
      if (to === 'bar') {
        x.stone = !!f.stone && !has(p, 45)
      }
      if (to === 'send') q.forced = true
      if (to === 'top' || to === 'bottom') p.metrics[3]++
      yield* move(p, x, to)
      if (f.natureReturn) yield* sunForge(p)
      if (to === 'send') q.forced = false
      if (to === 'bar' && f.golden) money(q, 2)
      if (f.countercurrent) yield* reverse(p)
      if (f.gate) yield* sequence(p, p.exit.filter(dark), 4)
      if (lost && f.gear.includes(102))
        yield* recover(
          p,
          p.exit.filter((y) => y !== x),
        )
    }
    checkLimits(p)
  }
  function heavy(p) {
    const f = p.field
    let extra = 0
    if (f.skill === 63) extra += Math.ceil(f.base.def / 2)
    if (f.gear.includes(115)) extra += Math.floor(f.base.def / 2)
    if (f.gear.includes(119)) extra += 2
    if (matches(p, f, '大地')) {
      if (has(p, 33)) extra += 2
      if (has(p, 69)) extra = f.def
    }
    return extra
  }
  // Resolve each packet separately, including piercing overflow.
  function* damage(p, value, source, combat = false, reflected = false) {
    const f = p.field,
      q = foe(p)
    if (!f || f.def <= 0 || value <= 0) return -1
    let hit = value,
      cap = Infinity
    if (!broken()) {
      if (f.immune && !f.disarmed) {
        f.immune = false
        hit = 0
        log(p, '免疫首次伤害', 'block')
      } else {
        if (!f.disarmed && guard(p) && f.gear.includes(119)) hit = Math.max(1, hit - 1)
        if (f.lock) cap = 4
      }
    }
    if (hit) {
      if (f.mud) hit += 2
      if (guard(p)) hit += p.bar.filter((x) => x.intruder && x.n === 62).length
    }
    // FAQ 4.3 Q3 caps defense loss, but preserves the original piercing overflow.
    const uncapped = hit
    hit = Math.min(hit, cap)
    if (hit >= f.def && !broken() && layers(p, 8) && matches(p, f, '凡人', true) && use(p, 'lastStand')) {
      hit = f.def - 1
    }
    const remaining = f.def
    if (hit > 0) f.hits++
    changeDefense(f, (b.overflow && combat ? '穿透 · ' : '受伤 · ') + source, -hit)
    log(p, hit ? '受到 ' + hit + ' 点伤害' : '抵挡全部伤害', 'hit')
    if (hit > 0) {
      if (f.skill === 61 && f.rebound && !reflected) yield* damage(q, 1, name(61), false, true)
      if (f.def > 0) {
        if (f.skill === 20 && guard(p)) {
          money(p, 1)
          relay(q, name(20), -2, 0)
        }
        if (f.skill === 34) {
          buff(p, skill(34), 2, 0)
          enhance(f.card, skill(34), 2, 0, true)
          f.card.grown = true
        }
        if ([93, 94].includes(f.skill) && !reflected) {
          yield* burn(p)
          yield* damage(q, 2, name(f.skill), false, true)
        }
        if (f.gear.includes(114)) {
          heal(p, 2, name(114))
          if (use(p, 'fleece', 3)) money(p, 1)
        }
      }
    }
    return f.def > 0 ? -1 : Math.max(0, uncapped - remaining)
  }
  function* direct(p, value, source) {
    const q = foe(p)
    if (q.field && q.field.def > 0) {
      log(p, source + ' · ' + value + ' 点直伤', 'skill')
      yield* damage(q, value, source)
    }
  }
  function* victory(p, wonAttack, over) {
    const f = p.field,
      q = foe(p),
      n = f.skill
    if (!f) return
    if (has(p, 2) && use(p, wonAttack ? 'purseA' : 'purseD')) money(p, 1)
    if (wonAttack) {
      if (n === 13 && !broken()) f.immune = true
      if (n === 15 && !f.applePaid) money(p, 1)
      if (n === 18 && over > 0) {
        money(p, 1)
        yield* recover(p, p.bar.filter(not(18)), 0, 0, true)
      }
      if (n === 45) yield* apollo(p)
      if (f.gear.includes(109)) yield* burn(p)
      if (over > 0 && has(p, 29) && matches(p, f, '雷霆') && ready(p, 'lightning', 2)) {
        f.replace = yield* target(
          p,
          '疾雷折返跑 · 选择替守角色',
          p.bar.filter((x) => !x.intruder),
          true,
        )
        if (f.replace) use(p, 'lightning', 2)
      }
    } else {
      f.wins++
      if (n === 13 && f.wins === 2) {
        if (!p.used.heel && (yield* yes(p, '阿喀琉斯之踵', '携装备回顶'))) {
          use(p, 'heel')
          f.retreatAll = true
        }
      }
      if (n === 29) yield* queen(p)
      if (n === 63 && q.field) q.field.stone = true
      if (n === 67 && p.bar.some(domain(p, '大地'))) heal(p, Infinity, name(67))
    }
    for (const item of f.items.slice()) {
      if (item.n === 111 && (item.card.fatigue || 0) < C[111].equip.defense) {
        const i = f.items.indexOf(item)
        f.items.splice(i, 1)
        f.gear.splice(i, 1)
        item.card.fatigue = (item.card.fatigue || 0) + 1
        p.hand.push(item.card)
        log(p, '日神战车 · 脱钩归手', 'relay', 111)
      }
    }
  }
  function* kill(p, over, follow = false) {
    const q = foe(p),
      f = p.field
    log(p, '击破 · ' + name(q.field.n), 'kill', q.field.n)
    f.kills++
    if (!follow) yield* victory(p, true, over)
    if (f.skill === 88) yield* move(p, p.exit.find(dark), 'bottom')
    if (f.gear.includes(104) && f.kills <= 3) money(p, 0, 1)
    yield* leave(q)
  }
  function* settleHits(p) {
    const q = foe(p)
    while (attack(p) && guard(q) && q.field.def <= 0 && !q.field.leaving) {
      yield* kill(p, 0)
      yield* replacement(q)
    }
  }
  function* tactics(p) {
    const q = foe(p),
      f = p.field
    if (!f || f.def <= 0) return
    if (has(p, 27) && ready(p, 'bribe', 2) && p.gold) {
      const k = yield* choose(p, '买通 · 消耗 1 金', '跳过', '回复 2 防', ...(guard(q) ? ['敌方 -2 防'] : []))
      if (k) {
        use(p, 'bribe', 2)
        spend(p, 1)
        if (k === 1) heal(p, 2, hex[27].name)
        else reduce(q, 2, hex[27].name)
      }
    }
    if (has(p, 28) && p.grace && ready(p, 'altar', 2)) {
      const x = yield* target(p, '神恩圣坛 · 1 神恩回顶', p.bar, true)
      if (x) {
        use(p, 'altar', 2)
        money(p, 0, -1)
        yield* move(p, x, 'top')
      }
    }
    if (has(p, 38) && formation(p, sparta).filter(sparta).length >= 3) yield* direct(p, 2, '方阵投矛')
  }
  function* beforeCombat(p) {
    const f = p.field,
      q = foe(p)
    if (f.skill === 1 && q.gold && q.gold >= p.gold && use(p, 'pirate', 2)) {
      money(q, -1)
      money(p, 1)
    }
    yield* settleHits(p)
    yield* tactics(p)
    yield* settleHits(p)
    yield* tactics(q)
    for (const s of [p, q]) if (s.jump) yield* jump(s)
    yield* settleHits(p)
    f.heavy = heavy(p)
    if (f.def <= 0) f.heavy = 0
  }
  function afterCombat(p) {
    if (p.field.skill === 91) money(p, 1)
  }
  function* hold(p, wonAttack, over) {
    const f = p.field
    if (!f) return
    if (f.def <= 0 || f.suicide) {
      yield* leave(p)
      return yield* replacement(p)
    }
    if (f.replace && p.bar.includes(f.replace)) {
      yield* move(p, f.replace, 'top')
      yield* leave(p, 'bar')
      return yield* replacement(p, p.deck.includes(f.replace) ? f.replace : null)
    }
    let back = f.retreatAll
    if (wonAttack) {
      if (f.skill === 22 && ready(p, 'eagleRetreat', 2) && (yield* yes(p, name(22), '疾闪回顶'))) {
        use(p, 'eagleRetreat', 2)
        back = true
      }
      for (const item of f.items) {
        if (item.n === 101 || (item.n === 105 && f.firstKill)) {
          if (!back && ready(p, 'flash' + item.n) && (yield* choose(p, name(item.n), '驻守', '携神器疾闪'))) {
            use(p, 'flash' + item.n)
            item.flash = back = true
          }
        }
      }
    }
    if (back) {
      const next = p.deck[0]
      yield* leave(p, 'top', f.retreatAll)
      return yield* replacement(p, p.deck.includes(next) ? next : null)
    }
    if (f.suppressed != null) {
      f.skill = f.suppressed
      delete f.suppressed
      f.silent = f.stone = false
    }
    if (wonAttack) defend(p)
    f.heavy = 0
    if (p.jump) yield* jump(p)
  }
  b.sides = input.map((s, side) => {
    const card = (n, i) => ({ n, uid: side * 1000 + i })
    const deck = shuffle(s.deck, rand).map(card)
    return {
      ...s,
      side,
      deck,
      size: deck.length,
      hand: s.hand.map((n, i) => card(n, i + deck.length)),
      democracy: has(s, 64) && !s.deck.some(high),
      elites: has(s, 34) ? s.deck.filter((n) => low({ n }) && s.deck.filter((k) => k === n).length >= 3) : [],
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
      changes: 0,
      returns: 0,
      recycled: 0,
      tridentReturns: 0,
      burns: 0,
    }
  })
  for (const p of b.sides) measure(p)
  // Resolve initiative first so scouting follows defender then attacker.
  do {
    for (const p of b.sides) {
      yield* ask(p, 'roll', '掷骰决定先手', ['投掷骰子'])
      p.dice = yield* roll(p)
    }
  } while (b.sides[0].dice === b.sides[1].dice)
  const first = b.sides[Number(b.sides[1].dice > b.sides[0].dice)]
  let keeper = (yield* ask(first, 'first', '你赢得先手抉择权', ['先手守擂', '先手攻擂'])) ? foe(first) : first
  b.guard = keeper.id
  for (const p of [keeper, foe(keeper)]) {
    if (p.hero === 0) {
      yield* spy(p, 1, '猫头鹰斥候 · 窥视敌方牌顶', false)
      yield* inspect(p, 3, '猫头鹰斥候')
    }
    if (has(p, 20)) {
      const list = yield* select(p, '潮汐潜望镜 · 潜航 +1/1', p.deck.slice(0, 3), 2, 1)
      for (const x of list) if (p.deck.includes(x)) yield* move(p, x, 'bottom', oracle(20), 1)
      yield* inspected(p)
    }
  }
  for (const p of [keeper, foe(keeper)])
    if (has(p, 46)) {
      foe(p).ban = [2, 4][yield* choose(p, hex[46].name, '第 2 张禁登场技', '第 4 张禁登场技')]
    }
  yield* replacement(keeper)
  // A loop such as the twins against Antaeus can repeat indefinitely.
  // Repeated formations allow voluntary concession.
  const repeats = new Map()
  const position = (p) => [
    p.field && [p.field.n, p.field.atk, p.field.def, p.field.max, p.field.gear, p.field.immune],
    p.deck.map((x) => [x.n, x.deep, charges.get(x)?.map((c) => [c.atk, c.def])]),
    groups(p).map((g) => g.map((x) => x.n)),
    p.exit.map((x) => x.n),
    p.hand.map((x) => x.n),
    p.spent.map((x) => x.n),
    p.marks,
    p.limit,
  ]
  while (true) {
    b.turn++
    const p = foe(keeper),
      q = keeper
    if (b.turn > 20 && p.deck.length) {
      const key = JSON.stringify(b.sides.map(position))
      const count = (repeats.get(key) || 0) + 1
      repeats.set(key, count)
      // Both the conveyor and a repeatedly recharged trident can loop
      // without an exact repeat (changed order or permanent stat gains).
      const loop = p.recycled >= 3 * p.size ? hex[57].name : p.tridentReturns >= 3 * p.size ? name(107) : null
      if (count % 4 === 0 || loop) {
        const label = loop ? loop + '多次循环' : '攻守局面多次重复'
        if (yield* choose(p, label, '继续攻擂', '主动认输')) lose(p, '主动认输')
        p.recycled = p.tridentReturns = 0
      }
    }
    yield* reveal(p, true)
    yield* beforeCombat(p)
    const f = p.field
    f.pierceKills = 0
    let over = -1
    if (f.def > 0) {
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
      if (over < 0 && f.combo && f.def > 0) over = yield* hit()
      afterCombat(p)
      afterCombat(q)
    } else log(p, name(f.n) + ' · 交战前已被击破', 'kill')
    if (q.field.def <= 0) over = Math.max(0, over)
    const firstOver = over
    while (over >= 0) {
      const follow = f.pierceKills > 0
      yield* kill(p, over, follow)
      if (!f.pierce || over <= 0 || f.def <= 0) break
      f.pierceKills++
      b.overflow = over
      log(p, '穿透 · 溢出 ' + over + ' 点', 'pierce')
      yield* replacement(q)
      over = yield* damage(q, over, name(f.n), true)
      b.overflow = 0
      if (over >= 0) p.metrics[4] = Math.max(p.metrics[4], f.pierceKills + 1)
    }
    if (over < 0) {
      log(q, name(q.field.n) + ' · 守擂成功', 'block')
      yield* victory(q, false)
      yield* leave(p)
      yield* hold(q, false, 0)
    } else {
      keeper = p
      b.guard = p.id
      yield* hold(p, true, firstOver)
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
  if (kind === 'first') return Number(has(p, 66))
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
// condition against the resolved position, including both dynamic limits.
export function battleFinished(b) {
  if (b.prompt || b.winner == null || !b.sides.some((s) => s.id === b.winner)) return false
  const loser = b.sides.find((s) => s.id !== b.winner)
  switch (b.reason) {
    case '牌库耗尽':
      return loser.deck.length === 0
    case '结界爆库':
      return loser.slots > loser.limit
    case '冥府爆库':
      return loser.dark > loser.darkLimit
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
    quick: p.quick,
    capacity: p.capacity,
    hex: p.hex.slice(),
    gold: p.gold,
    grace: p.grace,
    minimum: p.minimum ?? 8,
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
  const b = m.state.sides.some((s) => s.field && !s.field.buffs) ? replay({ ...m }) : m.state
  return {
    ...b,
    step: m.moves.length,
    prompt: b.prompt?.actor === id ? b.prompt : b.prompt ? { actor: b.prompt.actor, kind: 'wait' } : null,
    sides: b.sides.map((p) => ({
      id: p.id,
      field: publicField(p.field),
      top: p.id === id && has(p, 62) ? p.deck[0]?.n : undefined,
      inverted: has(p, 66),
      deck: p.deck.length,
      hand: p.id === id ? p.hand.map((x) => x.n) : p.hand.length,
      spent: p.spent.map((x) => x.n),
      removed: p.removed.map((x) => x.n),
      bar: p.bar.map(({ n, seat, stone, intruder }) => ({ n, seat, stone, intruder })),
      exit: p.exit.map(({ n }) => ({ n })),
      gold: p.gold,
      grace: p.grace,
      marks: p.marks,
      limit: p.limit,
      slots: p.slots,
      dark: p.dark,
      darkLimit: p.darkLimit,
      dice: p.dice,
    })),
  }
}

function publicField(f) {
  if (!f) return null
  const { items, card, replace, ...publicData } = f
  return publicData
}
