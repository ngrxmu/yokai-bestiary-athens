import { leagueComparison } from './strategy.js'
import { art, button as btn, card, cardTitle, data, esc, icon } from './ui.js'
import { trialBuild, trialError, trialGearLimit } from './trial-rules.js'
import { read, write } from './storage.js'

const storageKey = 'athensTrialDecks'
export function savedDecks(c) {
  const data = read(storageKey, [])
  return data
    .filter((d) => typeof d?.id === 'string')
    .map((d) => {
      // Earlier builds allowed standalone Talos. Preserve the rest of the saved deck.
      if (!Array.isArray(d.deck) || !Array.isArray(d.hex)) return d
      const deck = d.deck.filter((n) => !c.cards[n]?.retired && (n !== 94 || d.hex.includes(48)))
      if (d.hex.includes(48) && !deck.includes(94)) deck.push(94)
      return { ...d, deck }
    })
    .filter((d) => !trialError(c, d))
    .map((d) => ({ ...d, barrierSlots: c.barrierSlots }))
}

function freeName(c, name) {
  const names = new Set(savedDecks(c).map((d) => d.name))
  if (!names.has(name)) return name
  for (let i = 2; ; i++) {
    const candidate = name.slice(0, 19) + ' ' + i
    if (!names.has(candidate)) return candidate
  }
}

export function openWorkshop(c, hero, selected, fresh) {
  const base = c.quickDecks[hero]
  const draft =
    !fresh && selected
      ? structuredClone(selected)
      : {
          hero,
          name: freeName(c, fresh ? '新牌组' : base.name + ' · 改编'),
          deck: fresh ? [] : base.deck.slice(),
          spirits: fresh ? [] : base.spirits.slice(),
          hand: fresh
            ? [c.heroes[hero].relic]
            : [c.heroes[hero].relic, ...base.hand].filter((n) => !base.spirits.includes(n)),
          hex: fresh ? [] : base.hex.slice(),
        }
  return { draft, tab: 0, query: '', filter: '', rarity: '', list: false, dirty: false }
}

export function saveDeck(c, d, copy) {
  const error = trialError(c, d)
  if (error) throw Error(error)
  const list = savedDecks(c)
  const id = copy || !d.id ? 'deck-' + crypto.getRandomValues(new Uint32Array(3)).join('-') : d.id
  const build = { ...trialBuild(c, d), id }
  if (copy && list.some((item) => item.name === build.name))
    build.name = freeName(c, build.name.slice(0, 19) + ' · 副本')
  if (list.some((item) => item.id !== id && item.name === build.name)) throw Error('已有同名牌组，请换个名字')
  const i = list.findIndex((item) => item.id === id)
  if (i < 0) list.push(build)
  else list[i] = build
  write(storageKey, list)
  return build
}

export function deleteDeck(c, id) {
  write(
    storageKey,
    savedDecks(c).filter((d) => d.id !== id),
  )
}

const options = (values, current) =>
  values.map((v) => `<option ${v === current ? 'selected' : ''}>${esc(v)}</option>`).join('')
const count = (d, n) => d.deck.filter((v) => v === n).length
const placement = (d, n) => (d.hand.includes(n) ? 'hand' : d.spirits.includes(n) ? 'spirits' : '')
const remove = (list, n) => {
  const i = list.indexOf(n)
  if (i >= 0) list.splice(i, 1)
}
const stepper = (d, c) => {
  if (c.n === 94) return '<small>由百工造物主授予</small>'
  const quantity = count(d, c.n)
  return `<div class="ws-step" data-count="${quantity}">
    <button ${data('wsMinus', c.n)} aria-label="移除一张${c.name}" ${quantity ? '' : 'disabled'}>−</button>
    <b>${quantity}</b>
    <button ${data('wsPlus', c.n)} aria-label="加入一张${c.name}" ${quantity >= c.perPlayerMax ? 'disabled' : ''}>+</button>
  </div>`
}
const gearButtons = (d, n) => `<div class="ws-gear">
    <button ${data('wsHand', n)} aria-pressed="${d.hand.includes(n)}">手牌</button>
    <button ${data('wsSpirit', n)} aria-pressed="${d.spirits.includes(n)}">器灵</button>
  </div>`
const tierColor = { 白银: '#d8e4ff', 黄金: '#ffda94', 棱彩: '#dca6ff' }

export function poolMarkup(c, p) {
  const d = p.draft
  const needle = p.query.trim().toLowerCase()
  const match = (...values) => values.join(' ').toLowerCase().includes(needle)
  if (p.tab === 2) {
    return c.hex
      .map((h, n) => {
        if ((p.filter && h.tier !== p.filter) || !match(h.name, h.category, h.effect, ...h.synergyTags))
          return ''
        const active = d.hex.includes(n)
        return `<article class="ws-oracle" style="--tier:${tierColor[h.tier]}">
        <button ${data('hexInfo', n)}><small>${h.tier} · ${h.category}</small><strong>${h.name}</strong>${esc(h.effect)}</button>
        <button ${data('wsHex', n)} aria-pressed="${active}" aria-label="${active ? '移除' : '加入'}${h.name}">${active ? '已选 −' : '加入 +'}</button>
      </article>`
      })
      .join('')
  }
  return c.cards
    .filter((x) => {
      if (x.retired) return false
      if ((p.tab === 0 && x.grade) || (p.tab === 1 && !x.grade)) return false
      if (x.grade === '专属' && x.n !== c.heroes[d.hero].relic && !(x.n === 101 && d.hero === 0)) return false
      return (
        (!p.filter || x.category === p.filter) &&
        (!p.rarity || x.rarity === p.rarity) &&
        match(x.name, x.skill, x.spirit?.returnSkill, x.category, x.rarity)
      )
    })
    .map((x) => {
      const active = x.grade ? placement(d, x.n) : count(d, x.n)
      return `<article class="ws-tile ${active ? 'included' : ''}">${card(x)}
      ${x.grade ? gearButtons(d, x.n) : stepper(d, x)}
      ${[96, 97].includes(x.n) ? '<small>' + (x.n === 96 ? '初态' : '潮汐态') + '</small>' : ''}
    </article>`
    })
    .join('')
}

function selection(c, d) {
  const item = (n, control) => {
    const x = c.cards[n]
    return `<div class="ws-picked"><button ${data('detail', n)} data-card="${n}" aria-label="${x.name}">${art(x.art)}<span>${cardTitle(x)}${x.n === 97 ? ' · 潮汐态' : ''}</span><small>${x.rarity}</small></button>${control}</div>`
  }
  const drop = (act, n, name) =>
    `<button class="ws-drop" ${data(act, n)} aria-label="移除${name}">${icon('close', 14)}</button>`
  const gear = d.hand.concat(d.spirits)
  const relics = gear
    .map((n) =>
      item(n, gearButtons(d, n) + (c.cards[n].grade === '专属' ? '' : drop('wsRemove', n, c.cards[n].name))),
    )
    .join('')
  return `<h3>角色 <small>${d.deck.length} 张</small></h3>
    ${[...new Set(d.deck)].map((n) => item(n, stepper(d, c.cards[n]))).join('') || '<small>从角色卡池加入第一张牌</small>'}
    <h3>神器 <small>专属 1 · 其余 ${gear.length - 1} / ${trialGearLimit(d.hex, d.deck)}</small></h3>
    ${relics}
    <h3>神谕 <small>${d.hex.length} / 3</small></h3>
    ${d.hex.map((n) => `<div class="ws-picked" style="color:${tierColor[c.hex[n].tier]}"><button ${data('hexInfo', n)}>${icon('gem', 16)}${c.hex[n].name}</button>${drop('wsHex', n, c.hex[n].name)}</div>`).join('') || '<small>可选至多三枚，允许同阶</small>'}`
}

export function workshop(c, p, modal) {
  const d = p.draft
  const domains = [...new Set(c.cards.filter((x) => !!x.grade === (p.tab === 1)).map((x) => x.category))]
  const filters = p.tab === 2 ? Object.keys(tierColor) : domains
  const ranks = p.tab === 0 ? ['N', 'R', 'SR', 'SSR', 'SP'] : ['地', '天', '专属']
  const help = [
    '总张数不限，同名卡和 SP 仍有持有上限。点击卡面查看技能。',
    '选择起手手牌或入库器灵。再次点选可移除，专属神器跟随契约者。',
    '可选同阶。百工造物主自动带入塔罗斯，其余选秀赠品和备战跳过。',
  ]
  const total = d.deck.length + d.spirits.length
  return modal(
    '自定义组牌',
    `
    <div class="ws-tools">
      <input id="wsName" aria-label="牌组名称" placeholder="牌组名称" maxlength="24" value="${esc(d.name)}">
      <select id="wsHero" aria-label="契约者">${c.heroes.map((h, i) => `<option value="${i}" ${d.hero === i ? 'selected' : ''}>${h.name}</option>`).join('')}</select>
      ${d.id ? btn('wsDelete', '删除', '', 'tiny plain') + btn('wsCopy', '另存为', '', 'tiny') : ''}
      ${btn('wsSave', '保存牌组', '', 'gold')}
    </div>
    <div class="ws-summary">
      <span>${icon('cards', 16)} 出战 <b>${total}</b> 张</span>
      <small>角色 ${d.deck.length} · 器灵 ${d.spirits.length} · 手牌 ${d.hand.length} · 神谕 ${d.hex.length}/3</small>
      ${btn('wsList', p.list ? '返回卡池' : '查看已选', '', 'tiny')}
    </div>
    <div class="ws-work ${p.list ? 'show-selection' : ''}">
      <section class="ws-source">
        <nav>${['角色', '神器', '神谕'].map((name, i) => `<button aria-pressed="${p.tab === i}" ${data('wsTab', i)}>${name}</button>`).join('')}</nav>
        <div class="ws-filters">
          <input type="search" id="wsSearch" aria-label="搜索卡池" placeholder="名称或技能" value="${esc(p.query)}">
          <select id="wsFilter" aria-label="分类"><option value="">${p.tab === 2 ? '全部阶级' : '全部神域'}</option>${options(filters, p.filter)}</select>
          ${p.tab === 2 ? '' : `<select id="wsRarity" aria-label="稀有度"><option value="">全部品级</option>${options(ranks, p.rarity)}</select>`}
        </div>
        <p>${help[p.tab]}</p>
        <div class="ws-pool ${p.tab === 2 ? 'hex-pool' : ''}">${poolMarkup(c, p)}</div>
      </section>
      <aside class="ws-roster"><p class="league-check">契约开启 · ${leagueComparison(c, d)}</p>${selection(c, d)}</aside>
    </div>
    <div class="ws-note" role="status">${esc(trialError(c, d) || (total ? '保存在当前浏览器 · 结界固定 9 席' : '出战牌库为空，首次需要翻牌时若仍无牌可翻将判负'))}</div>`,
    'workshop',
  )
}

function setRelic(c, d, n, where) {
  for (const key of ['hand', 'spirits']) d[key] = d[key].filter((k) => c.cards[k].grade !== '专属')
  d[where].unshift(n)
}
export function changeHero(c, p, hero) {
  const d = p.draft
  const where = d.spirits.some((n) => c.cards[n].grade === '专属') ? 'spirits' : 'hand'
  d.hero = hero
  setRelic(c, d, c.heroes[hero].relic, where)
  p.dirty = true
}
export function workshopAction(c, p, action, n) {
  if (action === 'wsTab') {
    p.tab = n
    p.query = p.rarity = p.filter = ''
    return
  }
  if (action === 'wsList') {
    p.list = !p.list
    return
  }
  const d = structuredClone(p.draft)
  switch (action) {
    case 'wsPlus':
      d.deck.push(n)
      break
    case 'wsMinus':
      remove(d.deck, n)
      break
    case 'wsHex':
      if (d.hex.includes(n)) {
        remove(d.hex, n)
        if (n === 48) remove(d.deck, 94)
      } else {
        if (d.hex.length >= 3) return '最多选择 3 枚，请先移除一枚'
        const h = c.hex[n]
        const conflict = d.hex.find(
          (k) => h.exclusiveWith.includes(c.hex[k].id) || c.hex[k].exclusiveWith.includes(h.id),
        )
        if (conflict != null) return '与「' + c.hex[conflict].name + '」互斥'
        d.hex.push(n)
        if (n === 48) d.deck.push(94)
      }
      break
    case 'wsRemove':
    case 'wsSpirit':
    case 'wsHand': {
      const key = action === 'wsHand' ? 'hand' : 'spirits'
      const before = placement(d, n)
      if (c.cards[n].grade === '专属') setRelic(c, d, n, key)
      else {
        if (before) remove(d[before], n)
        if (action !== 'wsRemove' && key !== before) {
          if (!before && d.hand.length + d.spirits.length - 1 >= trialGearLimit(d.hex, d.deck))
            return '神器栏已满，请先移除或提高上限'
          d[key].push(n)
        }
      }
      break
    }
    default:
      return
  }
  if (action === 'wsPlus' || (action === 'wsHex' && n === 48)) {
    const error = trialError(c, { ...d, name: '检查' })
    if (error) return error
  }
  p.dirty = true
  p.draft = d
}
