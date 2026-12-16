import {
  esc,
  data,
  card,
  back,
  icon,
  button as btn,
  simple,
  crest,
  star,
  avatar,
  portrait,
  heading,
  money,
  symbol,
} from './ui.js'
import { fmt } from './keywords.js'
import { buffBadge } from './buffs.js'
export const ui = { tab: 'shop', skip: null, returnR: null, order: [], sink: -1, flip: -1 }
const list = (n) => Array.from({ length: n }, (_, i) => i)
const player = (g, id) => (id === 6 ? g.mirror : g.players.find((p) => p.id === id))
const user = (g, id) => esc(player(g, id)?.name)
const opponent = (g) => g.pairs?.find((arr) => arr.includes(g.me.id))?.find((id) => id !== g.me.id)
const size = (p) => p.deck.length + p.gear.filter((x) => x.spirit).length
const big = (act, label, disabled = false) => btn(act, label, '', 'big gold', disabled)
const entry = (n, c, t = 'detail', arg = n) =>
  `<button ${data(t, arg)} data-card="${n}" class="mini">${portrait(n)}<span>${c.cards[n].name}</span></button>`
export function heroData(h, build) {
  const start = build || h.startingResources
  return `<h3>${h.codename} · ${h.name}</h3><small>${h.playstyle}</small><h4>契约之力 · ${fmt(h.contractPower.name)}</h4><p>${fmt(h.contractPower.description)}</p>
  <div class="row">${money(start.gold, start.grace)}<small>结界 ${start.barrierSlots} 席</small>${btn('detail', h.exclusiveArtifact.name, h.relic, 'tiny')}</div>`
}
function lobby(g, c, live) {
  const p = g.me,
    host = p.id === g.host
  const ready = g.players.every((x) => x.id === g.host || x.ready)
  return `<main class="lobby centerstage">
  ${heading('选择契约者', '六人联赛　·　六轮备战　·　十二场擂台对决')}
  <div class="roster">${c.heroes
    .map((h, i) => {
      const x = g.players.find((o) => o.hero === i)
      return `<div class="hero ${i === p.hero ? 'mine' : x ? 'taken' : ''}">
      <button class="heroimg" ${data('hero', i)}>${portrait(h.art)}<b>${h.codename}</b><small>${h.name}</small>${i === p.hero ? '<em>我的契约</em>' : ''}</button>
      <button class="owner" ${data('heroInfo', i)}>${x ? (g.host === x.id ? icon('crown', 17) : x.ready ? icon('check', 17) : '') + (live.split(',').includes(String(x.id)) ? '' : '离线 · ') + esc(x.name) : '查看契约 ' + icon('next', 13)}</button></div>`
    })
    .join('')}</div>
  <div class="herodesc paper">${heroData(c.heroes[p.hero])}</div>
  <div class="row center">${btn('copy', icon('copy', 17) + ' 邀请好友 · ' + g.players.length + '/6')}
    ${host ? big('start', ready ? '开始游戏' : '等待准备', !ready) : big('ready', p.ready ? '取消准备' : '确认准备')}</div></main>`
}
const tincture = { 白银: '#cce4fa', 黄金: '#f4cb7a', 棱彩: '#ebb2ff' }
const hicon = (i) =>
  [
    'coin',
    'shield',
    'sword',
    'eye',
    'crown',
    'star',
    'fight',
    'bolt',
    'temple',
    'moon',
    'leaf',
    'wave',
    'flame',
    'gem',
    'dice',
    'forge',
  ][i % 16]
function draft(g, c) {
  const p = g.me
  return `<main class="centerstage oracle" style="--accent:${tincture[g.tier]}">${heading('奥林匹斯神谕', g.tier + '阶　·　选择一项强化，持续至本局结束')}
    <div class="oracles">${p.options
      .map((i) => {
        const h = c.hex[i]
        return `<article class="oracle-card"><small>${h.category}</small>
      <i>${icon(hicon(i), 43)}</i><h3>${h.name}</h3><p>${fmt(h.effect)}</p>
      <button class="oracle-accept" ${data('draft', i)} aria-label="接受神谕 · ${esc(h.name)}">${star} 接受神谕 ${star}</button></article>`
      })
      .join('')}</div>
    ${btn('redraft', icon('refresh', 18) + ' 刷新神谕　' + p.reroll + ' 次', '', '', !p.reroll)}</main>`
}
function pack(g, c) {
  const p = g.me
  const can = p.revealed.length === 6
  const complete = can && ui.skip !== null && ui.returnR !== null
  return `<main class="centerstage pack">${heading('启程之礼', can ? 'N 与 R 各选一张退回，留下四张启程' : '逐张点击牌背，翻开你的启程包　' + p.revealed.length + ' / 6')}
    <div class="packcards">${p.pack
      .map((n, i) => {
        const skipped = ui.skip === i || ui.returnR === i
        return `<div class="packitem ${skipped ? 'skip' : ''}">
        ${n == null ? back('unseal', i) : card(c.cards[n], 'skip', i, ui.flip === i ? 'flipped' : '')}
        ${n == null ? '<small>' + (i < 3 ? 'N' : 'R') + ' ・ 点击翻开</small>' : `<div class="row center">${btn('detail', icon('eye', 17) + ' 详情', n, 'tiny')}${btn('skip', skipped ? '退回' : '保留', i, 'tiny')}</div>`}</div>`
      })
      .join('')}</div>
    <small>退回公共池　N ${Number(ui.skip !== null)} / 1　　 R ${Number(ui.returnR !== null)} / 1</small>
    ${big('take', '确认收下 2 N + 2 R', !complete)}</main>`
}
export function perks(p, c) {
  return p.hex
    .map(
      (i) =>
        `<button class="perk" ${data('hexInfo', i)} style="color:${tincture[c.hex[i].tier]}">${icon(hicon(i), 15)} ${c.hex[i].name}</button>`,
    )
    .join('')
}
function shop(g, c) {
  const p = g.me
  const free = p.temp + p.tickets
  const { gold, grace } = p.refreshCost
  const limit = p.patience || (!free && p.gold < gold)
  return `<div class="shopbody">
  <div class="shelf" data-scroll="shelf">${p.shop
    .map((s, i) => {
      if (!s) return `<div class="sold">${star}已购入</div>`
      if (s.sp && !s.sp.length) return `<div class="sold">${star}奇遇已售罄</div>`
      if (s.sp)
        return `<div class="slot">${card(c.cards[s.sp[0]], 'vault', i, 'foil')}${btn('vault', 'SP 奇遇', i, 'gold')}</div>`
      return `<div class="slot">${card(c.cards[s.n])}
      <div class="buy">${btn('buy', s.capped ? '持有已满' : '购买 ' + money(s.price), i, 'gold', p.patience || s.capped)}<button ${data('lock', i)} class="btn ${s.lock ? 'at' : ''}" aria-label="${s.lock ? '解锁' : '锁定'}" title="保留到下次备战自动刷新，最多两张">${icon(s.lock ? 'lock' : 'unlock', 16)}</button></div>
    </div>`
    })
    .join('')}</div>
  <aside class="shoptools">
    <span>${Object.entries(c.odds[g.round - 1].digitalRarityOddsPct)
      .filter(([, v]) => v)
      .map(([k, v]) => k + ' ' + v + '%')
      .join('　')}</span>
    ${btn('refresh', icon('refresh', 18) + ' 刷新 ' + (free ? '免费 ×' + free : money(gold || null, grace || null)), '', '', limit)}
    ${btn('focus', icon('eye', 18) + ' 神域聚焦 ' + (2 - p.focus) + '/2', '', '', p.patience || p.focus >= 2)}
    ${btn('vault', g.round === 3 ? '初态普罗透斯' : 'SP 秘库', -1, '', !c.odds[g.round - 1].spVaultUnlocked || p.summon)}
    ${g.round >= 3 ? '<small>天命保底 ' + p.miss + '/3' + (p.miss === 3 ? ' · 下次必出 SSR' : '') + '</small>' : ''}
    ${p.patience ? '<em>隐忍生效中</em>' : ''}
  </aside></div>`
}
function arsenal(g, c) {
  const p = g.me
  return `<div class="arsenal" data-scroll="arsenal">${p.gear
    .map(
      ({ n, spirit }, i) => `<div class="gearitem">
    ${card(c.cards[n])}<div><em>${c.cards[n].name}</em>
      <p>${spirit ? '洗入牌库 · 器灵' : '留在手牌 · 装备'}</p>
      ${btn('spirit', spirit ? '改为装备' : '改为器灵', i, 'tiny gold')}${c.cards[n].grade === '地' ? btn('sellGear', '卖出 +2', i, 'tiny') : ''}
      ${p.hex.includes(49) && !p.reforged && !spirit && c.cards[n].grade !== '专属' ? btn(c.cards[n].grade === '地' ? 'exchangeGear' : 'reforge', '同级重铸', i, 'tiny') : ''}
      </div>
  </div>`,
    )
    .join('')}</div>`
}
function marketScreen(g, c) {
  const p = g.me,
    missing = g.minimum - size(p),
    next = opponent(g),
    at = g.priority[0]
  if (p.reward?.length)
    return `<main class="centerstage">${heading('神谕赐礼', '选择一项奖励加入构筑')}
    <div class="reward">${p.reward.map((n) => `<div>${card(c.cards[n])}${btn('reward', '领取', n, 'gold')}</div>`).join('')}</div></main>`
  return `<main class="market">
    <div class="markethead"><div class="row"><button ${data('heroInfo', p.hero)}>${avatar(122 + p.hero)}</button><div>
    <h2>${g.sub === 2 ? '中场整备' : c.odds[g.round - 1].phaseName.split('（')[0]}</h2><small>下一战　VS　${user(g, next)}</small></div></div>
    <div class="passives">${perks(p, c)}</div>
    <div class="wallet">${money(p.gold, p.grace)} <span>${icon('shield', 17)} ${p.hex.includes(57) ? 5 : p.capacity} 席</span>${btn('services', '神殿服务', '', 'tiny')}</div></div>
    ${at != null ? `<div class="priority">限量购权　${user(g, at)} 优先锻造天级或请神 ${g.priority.includes(p.id) ? btn('pass', '放弃优先', '', 'tiny') : ''}</div>` : ''}
    <div class="marketbox">
    <div class="marketnav">
     <button ${data('mtab', 'shop')} class="tab ${ui.tab === 'shop' ? 'selected' : ''}">${icon('temple', 19)} 神谕商店</button>
     <button ${data('mtab', 'gear')} class="tab ${ui.tab === 'gear' ? 'selected' : ''}">${icon('gem', 19)} 我的神器 · ${p.gear.length}</button>
     <button ${data('forge')} class="tab">${icon('forge', 19)} 锻造工坊</button>
    </div>
    ${ui.tab === 'shop' ? shop(g, c) : arsenal(g, c)}
    </div>
    <div class="deckhead"><h3>出战 <em>${size(p)} 张</em></h3><small>角色 ${p.deck.length}/22 · 至少出战 ${g.minimum} 张${p.clones ? ' · 泥偶 ×' + p.clones : ''}${p.hero === 4 && !p.sought ? ' · 点牌求购' : ''}</small>
    <div class="deckactions">${btn('mtab', ui.tab === 'shop' ? '调整器灵' : '返回商店', ui.tab === 'shop' ? 'gear' : 'shop', 'tiny')}</div></div>
    <div class="deckline" data-scroll="deck">${p.deck.map((n, i) => card(c.cards[n], 'manage', i)).join('')}${p.gear.map((o, i) => (o.spirit ? card(c.cards[o.n], 'mtab', 'gear') : '')).join('')}${list(
      Math.max(0, missing),
    )
      .map(() => '<i>+</i>')
      .join('')}</div>
    <div class="marketfoot">
      <span>${g.players.filter((x) => x.ready).length} / ${g.players.length} 人已准备</span>
      ${missing > 0 ? `<span>还需 ${missing} 张 ${btn('loanInfo', '临时借牌', '', 'tiny plain')}</span>` : p.deck.length > 22 ? '<em>角色最多 22 张</em>' : '<small>准备后将锁定本战配置</small>'}
      ${big('ready', p.ready ? '取消准备' : '准备迎战', !p.ready && (missing > 0 || p.deck.length > 22))}
    </div>
    ${p.ready ? `<div class="waitready"><h2>等待其他契约者</h2><p>${g.players.filter((x) => x.ready).length} / ${g.players.length} 已就绪</p>${btn('ready', '取消准备')}</div>` : ''}
  </main>`
}
function playerBar(g, c, s) {
  const p = player(g, s.id)
  const title = g.me.quick ? c.quickDecks[p.hero].name : c.heroes[p.hero].codename
  return `<div class="playerbar"><button class="identity" ${data('heroInfo', p.hero)}>${avatar(122 + p.hero)}<span><b>${esc(p.name)}</b><small>${title}</small></span></button>${money(s.gold, s.grace)}
  <div class="passives">${perks(p, c)}</div>
  <button ${data('zone', s.id + ':bar')}>${icon('shield', 18)} 结界 <em>${s.slots}/${s.limit}</em></button>
  <button ${data('zone', s.id + ':exit')}>${icon('moon', 18)} 退场 <em>${s.exit.length}</em> <small>冥府 ${s.dark}/${s.darkLimit}</small></button>
  <button ${data('zone', s.id + ':hand')}>${icon('gem', 18)} 神器 ${Array.isArray(s.hand) ? s.hand.length : s.hand}</button></div>`
}
function fighter(g, c, s) {
  const b = g.battle,
    f = s.field,
    own = s.id === g.me.id,
    can = own && b.prompt?.kind === 'flip' && s.deck > 0
  const role = b.guard == null ? '' : (f?.role ?? (b.guard === s.id ? '守' : '攻'))
  const pile = !s.deck
    ? `<button class="slotempty empty-deck" ${data('deckInfo', s.id)}>牌库已空</button>`
    : s.top != null
      ? card(c.cards[s.top], can ? 'reveal' : 'deckInfo', s.id)
      : back(can ? 'reveal' : 'deckInfo', s.id)
  return `<div class="fighter ${own ? 'own' : 'other'}">
    <div class="fightertitle">${role ? icon(role === '守' ? 'shield' : 'sword', 19) + ' ' + role + '擂方' : s.dice ? icon('dice', 19) + ' ' + s.dice + ' 点' : icon('dice', 19) + ' 等待掷骰'} · ${own ? '我方' : '对方'}</div>
    <div class="battlecards">
      <div class="pile ${can ? 'active' : ''}">${pile}<span>${s.inverted ? '底翻' : '牌库'} · ${s.deck}</span></div>
      <div class="inplay" data-field="${s.id}">${f ? card(c.cards[f.n], 'detail', f.n, 'foil', f) : `<div class="slotempty" ${can ? data('reveal') : ''}>${crest}<small>${can ? '点击翻牌' : '登场区'}</small></div>`}</div>
    </div>
    <div class="badges">${buffBadge(f, s.id)}${
      f
        ? [
            f.pierce ? '穿透' : '',
            f.immune ? '免疫' : '',
            f.silent ? '沉默' : '',
            f.twice ? '双倍登场' : '',
            f.stone ? '石像' : '',
            f.combo ? '双连击' : '',
            f.lock ? '深海锁伤' : '',
            f.mud ? '泥沼' : '',
            f.role === '攻' && f.heavy ? '重装 +' + f.heavy : '',
          ]
            .filter(Boolean)
            .map((x) => '<em>' + fmt(x) + '</em>')
            .join('') + f.gear.map((n) => btn('detail', c.cards[n].name, n, 'tiny')).join('')
        : ''
    }
    ${s.marks.length ? '<small>' + fmt('接力 ' + s.marks.map((m) => m.label).join(' · ')) + '</small>' : ''}</div>
  </div>`
}
function outcome(g) {
  const b = g.battle
  const side = b.winner === g.me.id ? '对方' : '我方'
  return `<p class="outcome">${side}${esc(b.reasonDetail || b.reason)}。</p>`
}
function promptArea(g, c) {
  const pr = g.battle.prompt,
    b = g.battle
  if (!pr) {
    if (b.winner == null || !b.reason)
      return '<div class="command waiting"><h3>正在处理战斗效果<span></span></h3></div>'
    return `<div class="command verdict" role="status"><h3>${b.winner === g.me.id ? '胜利' : '落败'} · ${esc(b.reason)}</h3>
      ${outcome(g)}
      ${g.phase === 'battle' ? btn('rank', '等待其他擂台 · 查看进度', '', 'tiny') : ''}</div>`
  }
  const { actor, kind, options, cards } = pr
  const label = fmt(pr.label)
  if (kind === 'wait')
    return `<div class="command waiting"><h3>等待 ${user(g, actor)} 行动<span></span></h3><small>可点击场上卡牌查看技能</small></div>`
  if (kind === 'peek')
    return `<div class="command extended"><h3>${label}</h3><div class="optioncards">${cards.map((n) => entry(n, c)).join('')}</div><div class="row center">${options.map((v, i) => btn('option', esc(v), i, i ? '' : 'gold')).join('')}</div></div>`
  if (kind === 'order') {
    const order = ui.order
      .concat(list(cards.length).filter((i) => !ui.order.includes(i)))
      .filter((i) => i !== ui.sink)
    return `<div class="command extended"><div class="cmdtitle"><h3>${label}</h3><small>依次点击排序，左侧数字为顺序</small></div><div class="optioncards" data-scroll="order">
    ${cards
      .map(
        (
          n,
          i,
        ) => `<div><button class="choicepic ${ui.order.includes(i) ? 'picked' : ''}" data-card="${n}" ${data('order', i)}>${portrait(n)}<b>${ui.sink === i ? '底' : order.indexOf(i) + 1}</b><span>${c.cards[n].name.split('·').at(-1)}</span></button>
      ${pr.canSink ? btn('sink', ui.sink === i ? '取消' : '潜航', i, 'tiny') : ''}${btn('detail', icon('eye', 15), n, 'tiny plain')}</div>`,
      )
      .join('')}</div>
      <div class="row">${btn('reset', '重排')}${btn('sorted', '确认顺序', '', 'gold')}</div></div>`
  }
  if (kind === 'target' || kind === 'equip')
    return `<div class="command extended"><h3>${label}</h3>
    <div class="optioncards" data-scroll="targets">${cards.map((n, i) => `<div>${pr.tags?.[i] ? '<small class="origin-tag">' + esc(pr.tags[i]) + '</small>' : ''}${entry(n, c, 'option', i)}${btn('detail', '查看详情', n, 'tiny plain')}</div>`).join('')}</div>
    ${options.length > cards.length ? btn('option', options.at(-1), cards.length, 'gold') : ''}</div>`
  const sign =
    kind === 'roll'
      ? 'dice'
      : kind === 'flip'
        ? 'cards'
        : kind === 'stand'
          ? 'shield'
          : kind === 'attack'
            ? 'fight'
            : 'star'
  return `<div class="command"><h3>${label}</h3><div class="row center">${options.map((t, i) => btn('option', icon(sign, 20) + esc(t), i, 'big ' + (!i ? 'gold' : ''))).join('')}</div></div>`
}
function log(g, short = false) {
  const events = g.battle.events.slice(short ? -4 : 0).reverse()
  return (
    events
      .map(
        (e) =>
          `<div class="event ${e.fx}"><small>${e.actor === g.me.id ? '我方' : '对方'}</small> ${short ? esc(e.text) : fmt(e.text)} ${e.n != null && !short ? btn('detail', icon('eye', 14), e.n, 'tiny plain') : ''}</div>`,
      )
      .join('') || '<small>战报将在这里显示</small>'
  )
}
function battle(g, c) {
  const b = g.battle,
    p = b.sides.find((x) => x.id === g.me.id),
    q = b.sides.find((x) => x !== p)
  return `<main class="battle${g.me.quick ? ' quick-duel' : ''}">
    ${playerBar(g, c, q)}
    <section class="arena">
      ${fighter(g, c, p)}<div class="versus"><small>${b.turn ? '回合 ' + b.turn : '战前准备'}</small><strong>VS</strong>${b.overflow ? '<em>' + fmt('穿透') + ' ' + b.overflow + '</em>' : star}</div>${fighter(g, c, q)}
    </section>
    ${playerBar(g, c, p)}
    <div class="dashboard">${promptArea(g, c)}<button class="log" ${data('log')}><h4>擂台战报 ${icon('next', 15)}</h4>${log(g, true)}</button></div>
  </main>`
}
function results(g, c) {
  const b = g.battle,
    p = g.me,
    won = p.id === b.winner,
    h = p.history.at(-1),
    end = g.phase === 'end',
    rank = g.ranking.indexOf(p.id),
    [vp, gold, grace] = h.delta
  return `<main class="centerstage results">${crest}
    ${heading(end && g.mode !== 'quick' ? c.titles[rank].title : won ? '擂台胜利' : '擂台落败', user(g, b.winner) + ' 获胜　·　' + esc(b.reason) + '　·　' + b.turn + ' 回合')}
    <div class="resultstats paper"><h3>${won ? '胜利' : '落败'}　<em>+${vp} VP</em></h3>
    ${outcome(g)}
    <div class="row center">${money((gold >= 0 ? '+' : '') + gold, (grace >= 0 ? '+' : '') + grace)} ${h.bonus.map((t) => '<em>' + t + '</em>').join('')}</div></div>
    ${g.mode !== 'quick' ? rankList(g, c) : ''}
    <div class="row center">${btn('log', '擂台战报')}${g.mode === 'quick' ? btn('newTrial', '再选流派') : ''}${p.spoils ? '<small>完胜战利品 · 选择后进入下一轮</small>' + btn('next', '永恒刷新券 ×1', 'ticket', 'gold') + btn('next', '下轮神器减 1 金', 'discount') : end ? big('home', '返回主界面') : big('next', p.ready ? '等待其他玩家' : g.sub === 1 ? '中场整备' : '进入下一轮', p.ready)}</div></main>`
}
function rankList(g, c) {
  return `<div class="ranking">${g.ranking
    .map((id, i) => {
      const p = player(g, id)
      return `<div class="rankline ${g.me.id === id ? 'mine' : ''}"><em>${i + 1}</em>${avatar(122 + p.hero)}<span>${esc(p.name)}${p.bot ? '<small> 人机</small>' : ''}</span>${g.phase === 'end' ? '<small>' + c.titles[i].title + '</small>' : `<div class="passives">${perks(p, c)}</div>`}
      <small>${p.wins} 胜 ${p.played - p.wins} 负 ${p.streak >= 4 ? '· 悬赏' : ''}</small><b>${p.score} VP</b></div>`
    })
    .join('')}</div>`
}
export function stage(g, c, live, finishing = false) {
  switch (g.me.stage) {
    case 'lobby':
      return lobby(g, c, live)
    case 'draft':
      return g.me.reward?.length ? marketScreen(g, c) : draft(g, c)
    case 'pack':
      return g.me.reward?.length ? marketScreen(g, c) : pack(g, c)
    case 'market':
      return marketScreen(g, c)
    case 'battle':
      return battle(g, c)
    case 'result':
    case 'end':
      if (!finishing && !g.battle.prompt && g.battle.winner != null && g.battle.reason) return results(g, c)
      return battle(g, c)
  }
}
export function playPanel(g, c, m, modal) {
  const p = g.me,
    i = Number(m.arg),
    n = p.deck[i]
  switch (m.type) {
    case 'start':
      return modal(
        '补齐空位',
        `<p>当前有 ${g.players.length} 名真人玩家。空余的 ${6 - g.players.length} 个席位将由人机参与本次联赛。</p>${btn('fill', '补齐并开始', '', 'gold widebtn')}${[4, 5].includes(g.players.length) ? btn('compact', g.players.length === 4 ? '四人紧凑局' : '五人镜像局', '', 'widebtn') : ''}${btn('close', '等待好友', '', 'widebtn')}`,
      )
    case 'rank':
      return modal(
        '联赛排行',
        rankList(g, c) +
          `<div class="row center">${(g.pairs || []).map(([a, b], i) => `<small>${user(g, a)} VS ${user(g, b)}　${g.tables[i]?.winner != null ? '已结束' : g.phase === 'battle' ? '对战中' : ''}</small>`).join('')}</div>`,
        'medium',
      )
    case 'log':
      return modal('擂台战报', log(g), 'medium')
    case 'zone': {
      const [id, z] = m.arg.split(':'),
        s = g.battle.sides.find((x) => x.id === Number(id))
      if (z === 'bar') {
        const seats = new Map()
        for (const x of s.bar) {
          if (!seats.has(x.seat)) seats.set(x.seat, [])
          seats.get(x.seat).push(x)
        }
        return modal(
          user(g, s.id) + ' · 结界 ' + s.slots + '/' + s.limit + ' 席',
          [...seats.values()]
            .map((group, j) => {
              const state = group.some((x) => x.intruder)
                ? '敌阵独占'
                : group.some((x) => x.stone)
                  ? '石像独占'
                  : group.length > 1
                    ? '叠席'
                    : '单卡'
              return `<section class="seat-group"><h3>第 ${j + 1} 席　<small>${state} · ${group.length} 张</small></h3><div class="gridcards">${group.map((x) => card(c.cards[x.n])).join('')}</div></section>`
            })
            .join('') || '<small>结界尚无驻场角色</small>',
          'medium',
        )
      }
      const spent = s.spent.length
        ? '<h3>失去灵力</h3><div class="gridcards">' + s.spent.map((n) => card(c.cards[n])).join('') + '</div>'
        : ''
      if (z === 'hand' && s.id !== p.id)
        return modal('对方神器', '手牌中还有 ' + s.hand + ' 件神器' + spent, 'medium')
      const arr = z === 'hand' ? s.hand : s[z].map((x) => x.n)
      return modal(
        user(g, s.id) + ' · ' + { bar: '结界区', exit: '退场区', hand: '手牌神器' }[z],
        `<div class="gridcards">${arr.map((n) => card(c.cards[n])).join('') || '<small>暂无卡牌</small>'}</div>
      ${z === 'hand' ? spent : s.removed.length ? '<h3>本战移除</h3><div class="gridcards">' + s.removed.map((n) => card(c.cards[n])).join('') + '</div>' : ''}`,
        'medium',
      )
    }
    case 'deckInfo':
      return modal(
        '我的出战牌库',
        `<small>按构筑顺序展示，隐藏实际牌序</small><div class="gridcards">${p.deck
          .concat(
            p.loans || [],
            p.gear.filter((k) => k.spirit).map((k) => k.n),
          )
          .map((n) => card(c.cards[n]))
          .join('')}</div>`,
        'medium',
      )
    case 'loanInfo':
      return modal(
        '临时借牌',
        `<p>本场借用 ${g.minimum - size(p)} 张 N 卡补齐最低张数并进入准备状态。不能出售或晋升，战后归还。</p>${btn('borrow', '借牌并准备', '', 'gold widebtn')}`,
      )
    case 'focus':
      return modal(
        '神域聚焦',
        `<p>指定神域刷新前两个未锁定的槽位。</p>
      <div class="domains">${c.domains
        .slice(0, 8)
        .map((d) => btn('domain', symbol(d.name) + d.name, d.name, m.domain === d.name ? 'gold' : ''))
        .join('')}</div>
      <div class="row center">${p.freeFocus ? btn('focused', '免费聚焦', 0, 'gold') : btn('focused', money(1, 2), 0, 'gold') + btn('focused', money(null, 3), 1)}</div>`,
      )
    case 'services':
      return modal(
        '神殿服务',
        `<div class="row">${money(p.gold, p.grace)}<small>已拓展 ${p.expanded} / 2 席</small></div>${p.hex.includes(57) ? '<p>衔尾蛇传送带将结界上限锁定为 5 席。</p>' : btn('expand', '永久扩建一席　' + money(null, 5), '', 'widebtn gold', p.expanded >= 2)}
      ${btn('donate', '献金 6 金 · 获得 2 神恩', 0, 'widebtn', g.round < 6 || p.donated)}${btn('donate', '献金 6 金 · 免费聚焦一次', 1, 'widebtn', g.round < 6 || p.donated || p.focus >= 2)}
      ${p.hex.includes(50) ? btn('blood', (p.bloodPay ? '关闭' : '开启') + '血色契约 · 2 神恩抵 1 金', '', 'widebtn') : ''}<p class="muted">第 6 轮可向神殿献金一次。</p>`,
      )
    case 'manage': {
      if (n == null) return modal('牌库已更新', '请重新选择')
      const o = c.cards[n],
        half = p.hex.includes(67),
        upgrade =
          n < 4
            ? '凡人晋升 · ' + (p.hex.includes(4) ? 0 : 1) + ' 金'
            : n === 91
              ? '锻造 · ' + (half ? 3 : 6) + ' 金'
              : n === 92
                ? '晋升 · 累计 3 胜'
                : '觉醒 · ' + (half ? 2 : 4) + ' 神恩',
        refund =
          p.hex.includes(24) && !p.fullRefund && ['SR', 'SSR'].includes(o.rarity) && o.sellRefundGold != null
            ? o.buyCostGold
            : o.sellRefundGold,
        canUpgrade = n < 4 || (n >= 91 && n <= 93)
      return modal(
        '管理卡牌',
        `<div class="detail">${card(o)}<article><h2>${o.name}</h2><small>持有 ${p.deck.filter((k) => k === n).length} 张${g.availability && o.publicCopies ? ' · 公共池剩余 ' + g.availability[n] + ' 张' : ''}${p.sources[i] === 'clone' ? ' · 泥偶复制' : ''}</small><p>${fmt(o.skill)}</p>
        <div class="row">${canUpgrade ? btn('upgrade', upgrade, i, 'gold') : ''}
        ${refund != null ? btn('sell', '卖出 ' + money(refund), i) : ''}
        ${p.clones > 0 && n !== 91 && ['N', 'R'].includes(o.rarity) ? btn('clone', '泥偶复制 · 余 ' + p.clones, i) : ''}
        ${p.hero === 4 && !p.sought && !p.patience && n < 91 && ['N', 'R', 'SR'].includes(o.rarity) ? btn('request', '暗盘求购 ' + money(o.buyCostGold + 1), i) : ''}
        ${btn('detail', '图鉴详情', n)}</div></article></div>`,
        'medium',
      )
    }
    case 'exchangeGear':
      return modal(
        '同级重铸',
        `<p>将${c.cards[p.gear[i].n].name}换成另一件地级神器</p>
        <div class="row">${c.cards
          .filter((x) => x.grade === '地' && x.n !== p.gear[i].n)
          .map((x) => btn('recast', x.name + ' · 余 ' + g.supplies[x.n - 100], x.n, '', !g.supplies[x.n - 100]))
          .join('')}</div>`,
        'medium',
      )
    case 'forge': {
      const items = c.cards.filter((k) => k.grade === m.grade),
        mats = m.mats || []
      return modal(
        '锻造工坊',
        `<div class="bookhead"><div class="row">${money(p.gold, p.grace)}${btn('grade', '地级购买', '地', m.grade === '地' ? 'gold' : '')}${btn('grade', '天级合成', '天', m.grade === '天' ? 'gold' : '')}</div><small>${p.hero === 5 ? '神匠回炉术 · 减免 1 金 ' : ''}${p.discount ? '桂冠折扣 · 减免 1 金' : ''}</small></div>
      ${m.grade === '天' ? `<p>选择一件同域或两件任意地级神器作为材料</p><div class="row">${p.gear.map((o, j) => (c.cards[o.n].grade === '地' ? btn('material', c.cards[o.n].name, j, mats.includes(j) ? 'tiny gold' : 'tiny') : '')).join('') || '<small>暂无地级神器</small>'}</div>` : ''}
      <div class="gridcards forgegrid">${items
        .map((o) => {
          const left = g.supplies[o.n - 100]
          const owned = m.grade === '天' && p.gear.some((x) => x.n === o.n)
          const wrongDomain = mats.length === 1 && c.cards[p.gear[mats[0]]?.n]?.domain !== o.domain
          const cost =
            (m.grade === '地'
              ? Math.max(2, 4 - Number(p.hero === 5) - Number(p.hex.includes(49)))
              : (mats.length === 2 ? 3 : 5) - Number(p.hero === 5)) - p.discount
          const label = owned
            ? '已持有'
            : wrongDomain
              ? '需同域材料'
              : (m.grade === '地' ? '购入 ' : '合成 ') + money(cost)
          return `<div>${card(o)}<small>${o.domain} · 余 ${left} 件</small>${btn('craft', label, o.n, 'gold', owned || wrongDomain || !left || (m.grade === '天' && !mats.length))}</div>`
        })
        .join('')}</div>`,
        'wide',
      )
    }
    case 'vault': {
      const pool = i === -1 ? p.vault : p.shop[i]?.sp
      if (i !== -1 && !pool?.length) return modal('奥林匹斯秘库', '此奇遇的 SP 已被取走，请重新查看商店。')
      if (!pool?.length)
        return modal(
          '奥林匹斯秘库',
          `<p>${g.round === 3 ? '本轮仅开放初态普罗透斯。' : '最多揭示三张 SP 角色，任选一张购买。'}每轮限请 1 张，全局最多同时持有 2 张。</p>${btn('openVault', '揭示秘库', '', 'gold widebtn')}`,
        )
      return modal(
        '奥林匹斯秘库',
        `<div class="row center">${money(p.gold, p.grace)}</div><div class="reward">${pool.map((n) => `<div>${card(c.cards[n])}${btn('summon', money(4, i === -1 ? 5 : 4), n, 'gold')}${btn('pure', money(null, i === -1 ? 8 : 7), n)}</div>`).join('')}</div>`,
        'medium',
      )
    }
  }
}
export async function playAction(
  act,
  arg,
  { game: g, catalog: c, p: m, move, nav, render, toast, close, drawLayer },
) {
  const p = g.me,
    i = Number(arg),
    b = g.battle,
    pr = b?.prompt
  const decide = (value) => move('move', { step: b.step, value })
  switch (act) {
    case 'manage':
    case 'services':
    case 'loanInfo':
    case 'log':
    case 'zone':
    case 'vault':
      return nav(act, arg)
    case 'deckInfo':
      if (i === p.id) nav(act, i)
      else toast('对手的牌库尚未公开')
      return
    case 'hero':
      if (g.players.some((x) => x.hero === i)) nav('heroInfo', i)
      else await move('hero', { i })
      return
    case 'start':
      return g.players.length === 6 ? move('start') : nav('start')
    case 'compact':
      return move('start', { compact: true }, true)
    case 'fill':
      return move('start', { fill: true }, true)
    case 'next':
      return move('next', { spoils: arg })
    case 'ready':
    case 'pass':
    case 'refresh':
    case 'redraft':
      return move(act)
    case 'borrow':
    case 'expand':
    case 'blood':
      return move(act, {}, true)
    case 'draft':
    case 'lock':
      return move(act, { i })
    case 'unseal':
      ui.flip = i
      return move(act, { i })
    case 'skip':
      if (i < 3) ui.skip = ui.skip === i ? null : i
      else ui.returnR = ui.returnR === i ? null : i
      ui.flip = -1
      render()
      return
    case 'take':
      return move('pack', { i: ui.skip, r: ui.returnR })
    case 'mtab':
      ui.tab = arg
      render()
      return
    case 'focus':
      return nav(act, '', { domain: '雷霆' })
    case 'domain':
      m.domain = arg
      drawLayer()
      return
    case 'focused':
      return move('refresh', { domain: m.domain, pure: !!i }, true)
    case 'buy':
      return move(act, { i, n: p.shop[i].n })
    case 'sell':
    case 'upgrade':
    case 'clone':
    case 'request':
      return move(act, { i, n: p.deck[i] }, true)
    case 'exchangeGear':
      return nav(act, i)
    case 'recast':
      return move('reforge', { i: m.arg, n: p.gear[m.arg].n, to: i }, true)
    case 'reforge':
    case 'spirit':
    case 'sellGear':
      return move(act, { i, n: p.gear[i].n })
    case 'donate':
      return move(act, { focus: !!i }, true)
    case 'forge':
      return nav(act, '', { grade: '地', mats: [] })
    case 'grade':
      m.grade = arg
      m.mats = []
      drawLayer()
      return
    case 'material':
      m.mats = m.mats.includes(i) ? m.mats.filter((k) => k !== i) : m.mats.concat(i).slice(-2)
      drawLayer(true)
      return
    case 'craft':
      return move('forge', { materials: m.mats, n: i }, true)
    case 'reward':
      return move(act, { n: i })
    case 'openVault':
      return move('vault')
    case 'summon':
    case 'pure':
      return move('summon', { i: Number(m.arg), n: i, pure: act === 'pure' }, true)
    case 'reveal':
      return decide(0)
    case 'option':
      return decide(i)
    case 'order':
      ui.order = ui.order.includes(i) ? ui.order.filter((x) => x !== i) : ui.order.concat(i)
      render()
      return
    case 'reset':
      ui.order = []
      ui.sink = -1
      render()
      return
    case 'sorted':
      return decide({
        order: ui.order.concat(list(pr.cards.length).filter((i) => !ui.order.includes(i))),
        sink: ui.sink,
      })
    case 'sink':
      ui.sink = ui.sink === i ? -1 : i
      render()
      return
  }
}
