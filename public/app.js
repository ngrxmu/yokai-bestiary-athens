import { practice, lessons } from './practice.js'
import { tutorialChapters } from './tutorial.js'
import { beforeImpact, combatMotion } from './motion.js'
import {
  esc,
  data,
  art,
  card,
  cardTitle,
  stats,
  fieldTags,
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
  usageData,
  usageMarks,
  symbol,
} from './ui.js'
import { fmt, setReferences, showKeyword } from './keywords.js'
import { installCardPreview } from './preview.js'
import { buffTable } from './buffs.js'
import {
  fx,
  audio,
  quietForFilm,
  clearEffects,
  finishPlayback,
  positionEffects,
  preferences as pref,
  loadPreferences,
  savePreferences,
} from './fx.js'
import { battleSpeeds } from './combat-timing.js'
import { automaticChoice } from './strategy.js'
import { stage, heroData, perks, playPanel, playAction, recapMarkup, ui } from './play.js'
import {
  workshop,
  workshopAction,
  openWorkshop,
  savedDecks,
  saveDeck,
  deleteDeck,
  poolMarkup,
  changeHero,
} from './workshop.js'
import { trialError } from './trial-rules.js'
import { read, write, useAccount } from './storage.js'
const $ = (s) => document.querySelector(s)
const root = $('#root'),
  layer = $('#layer'),
  keywordDialog = $('#keywordDialog')
let catalog,
  game = null,
  auth = null,
  finishing = null,
  panels = [],
  chat = [],
  live = '',
  busy = false,
  online = true,
  manual = '',
  manualLoading = false,
  lastSeen = 0,
  lastError = 0
const preview = installCardPreview($('#cardPreview'), () => ({ cards: catalog.cards, battle: game?.battle }))
let account, profile
const args = new URLSearchParams(location.search)
const gameRoot = new URL('./', location.href)
let inviteBase = gameRoot.href.slice(0, -1)
function copyText(value) {
  const box = document.createElement('textarea')
  box.value = value
  box.style.position = 'fixed'
  box.style.top = '-200px'
  document.body.append(box)
  box.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  } finally {
    box.remove()
  }
  return copied
}
async function copyLink(url) {
  try {
    await navigator.clipboard.writeText(url)
    return true
  } catch {
    return copyText(url)
  }
}
const saved = () => read('athensResume')
const current = () => panels.at(-1)
let toastTimer, autoStepTimer
function scheduleAutoStep() {
  clearTimeout(autoStepTimer)
  if (!game || game.phase !== 'battle' || finishing || current()) return
  const b = game.battle, pr = b?.prompt
  if (!pr || pr.actor !== game.me.id) return
  const value = automaticChoice(pr, pref.autoStep, ui.skipSwap)
  if (value == null) return
  autoStepTimer = setTimeout(() => {
    if (busy || current() || game?.battle !== b || keywordDialog.open) return
    move('move', { step: b.step, value })
  }, pr.kind === 'target' ? 550 : 340)
}
keywordDialog.addEventListener('close', scheduleAutoStep)
function toast(msg) {
  $('#toast').textContent = msg
  $('#toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2800)
}
function nav(type, arg = '', extra = {}) {
  if (current()) current().scroll = $('.modalbody')?.scrollTop
  if (current()?.type === 'workshop') rememberWorkshop(current())
  panels.push({ type, arg, ...extra })
  if (type === 'rules') loadManual()
  drawLayer()
}
function close(all = false) {
  if (!all && current()?.type === 'workshop' && current().dirty) return nav('discardDraft')
  if (all) panels = []
  else panels.pop()
  drawLayer()
}
function setOnline(flag) {
  if (online === flag) return
  online = flag
  document.body.classList.toggle('offline', !flag)
  if (!game) render()
  else toast(flag ? '已恢复连接' : '连接中断，正在重连…')
}
async function request(path, options) {
  const res = await fetch(path, options)
  if (res.status === 401 || res.status === 409) {
    // Re-enter through the gateway to refresh the account or sign in, retaining
    // the room tab and any invitation parameters.
    location.reload()
    throw Error('正在重新验证平台账号')
  }
  if (res.status >= 500) throw Error('服务器暂时不可用')
  return res
}
const fetchAccount = () => request('./api/me').then((res) => res.json())
async function api(body) {
  let res
  try {
    res = await request('./api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, accountId: account?.id }),
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    setOnline(false)
    throw Error('无法连接到房间服务器')
  }
  const data = await res.json()
  setOnline(true)
  if (data.error) throw Error(data.error)
  return data
}
async function finishDuel(token) {
  await finishPlayback()
  if (token !== finishing) return
  finishing = null
  if (game.phase === 'battle') return // Other tables are still playing.
  clearEffects()
  window.scrollTo(0, 0)
  render()
}
function update(r) {
  if (r.same) return
  const old = game
  if (old && old.version > r.state.version) return
  const switchedTable =
    old?.battle && r.state.battle && old.battle.sides.some((s, i) => s.id !== r.state.battle.sides[i].id)
  const changedDuel =
    r.state.battle &&
    old?.phase === 'battle' &&
    old.playoff === r.state.playoff &&
    !switchedTable &&
    old.battle.step !== r.state.battle.step
  const previous = changedDuel ? beforeImpact() : {}
  live = r.live
  game = r.state
  if (account) profile.name = game.me.name
  chat = r.chat
  const p = game.me,
    pr = game.battle?.prompt
  const stageChange = !old || old.phase !== game.phase || old.me.stage !== p.stage
  // The last move and the results can arrive in the same server response.
  // Keep rendering the resolved arena through the final impact, even if a
  // second poll reports that the other tables have also finished.
  if (!old || !game.battle || switchedTable || old.playoff !== game.playoff) finishing = null
  const lastMove = changedDuel && !pr && game.battle.winner != null && !!game.battle.reason
  if (lastMove) finishing = Symbol()
  if (!finishing && (stageChange || switchedTable || old.playoff !== game.playoff)) clearEffects()
  if (stageChange || switchedTable || old?.playoff !== game.playoff) ui.skipSwap = false
  if (stageChange) {
    panels = panels.filter((x) =>
      ['atlas', 'detail', 'rules', 'chat', 'heroInfo', 'hexInfo'].includes(x.type),
    )
    ui.tab = 'shop'
    ui.skip = null
    ui.returnR = null
    ui.flip = -1
    ui.order = []
    ui.sink = -1
    if (!finishing) window.scrollTo(0, 0)
  }
  if (pr && (game.battle.step !== old?.battle?.step || old?.playoff !== game.playoff)) {
    ui.order = []
    ui.sink = -1
  }
  if (game.phase === 'end') {
    const history = read('athensHistory', [])
    if (!history.some((h) => h.code === game.code)) {
      history.unshift({
        code: game.code,
        date: new Date().toLocaleDateString(),
        mode: game.mode,
        hero: p.hero,
        rank: game.ranking.indexOf(p.id) + 1,
        wins: p.wins,
        score: p.score,
        seats: game.players.length,
        rounds: [...p.history, ...(p.knockout || [])].map(({ turn, won, reason, recap, mirrorOf }) => ({
          turn, won, reason, recap,
          mirror: mirrorOf == null ? undefined : game.players.find((q) => q.id === mirrorOf)?.name,
        })),
      })
      write('athensHistory', history.slice(0, 25))
    }
    if (saved()?.code === game.code) write('athensResume', null)
  }
  const rerender =
    !old ||
    game.phase !== 'battle' ||
    stageChange ||
    changedDuel ||
    switchedTable ||
    game.playoff !== old.playoff ||
    (chat.length && chat.at(-1).id >= old.version)
  if (rerender && (!finishing || lastMove)) render()
  if (
    stageChange ||
    (changedDuel && current()?.type === 'detail') ||
    ['chat', 'rank', 'forge', 'exchangeGear', 'manage', 'log', 'zone', 'deckInfo', 'settings'].includes(
      current()?.type,
    ) ||
    (changedDuel && current()?.seat != null)
  )
    drawLayer(true)
  if (changedDuel) {
    const events = game.battle.events.filter((e) => e.id > old.battle.seq)
    const watching = !game.battle.sides.some((s) => s.id === p.id)
    const anchor = watching ? game.battle.sides[0].id : p.id
    fx(events, anchor, watching ? game.players : null)
    combatMotion(events, anchor, previous)
    if (lastMove) finishDuel(finishing)
  }
  if (p.notice && p.notice !== old?.me.notice) toast(p.notice)
  scheduleAutoStep()
}
async function enter(route, mode = 'online', code = '', rival, playerDeck, rivalDeck) {
  if (busy) return
  busy = true
  try {
    const r = await api({
      route,
      code,
      name: account ? undefined : profile.name,
      hero: playerDeck?.hero ?? profile.hero,
      mode,
      rival,
      playerDeck,
      rivalDeck,
    })
    auth = { token: r.token, code: r.state.code }
    write('athensResume', auth)
    write('athensRoom', auth, sessionStorage)
    history.replaceState({}, '', gameRoot.pathname)
    panels = []
    game = null
    update(r)
  } catch (e) {
    toast(e.message)
  } finally {
    busy = false
  }
}
async function resume(key) {
  if (!key) return
  try {
    const r = await api({ route: 'state', ...key })
    auth = key
    write('athensRoom', auth, sessionStorage)
    panels = []
    update(r)
  } catch (e) {
    toast(e.message)
    if (online) {
      write('athensRoom', null, sessionStorage)
      if (saved()?.code === key.code) write('athensResume', null)
    } else {
      auth = key
    }
    render()
  }
}
function home(clear = false) {
  finishing = null
  clearEffects()
  if (clear && auth?.code === saved()?.code) write('athensResume', null)
  write('athensRoom', null, sessionStorage)
  auth = game = null
  panels = []
  history.replaceState({}, '', gameRoot.pathname)
  render()
  drawLayer()
}
async function move(type, extra = {}, dismiss = false) {
  if (busy || !game) return
  busy = true
  try {
    const r = await api({ route: 'action', ...auth, revision: game.me.revision, move: { type, ...extra } })
    if (r.left) {
      home(true)
      return
    }
    if (dismiss) close(true)
    update(r)
  } catch (e) {
    toast(e.message)
  } finally {
    busy = false
  }
}
async function poll() {
  const target = auth
  try {
    if (target && !busy) {
      const r = await api({ route: 'state', ...target, version: game?.version, live })
      if (target === auth && !busy) update(r)
    }
  } catch (e) {
    if (target === auth && online) {
      toast(e.message)
      home(true)
    } else if (Date.now() - lastError > 10000) {
      toast('连接暂时中断，正在重试')
      lastError = Date.now()
    }
  } finally {
    setTimeout(poll, game?.phase === 'battle' ? 410 : 1050)
  }
}
function platformButton() {
  return account ? btn('platform', '返回 OpenPlayYard 大厅', '', 'widebtn') : ''
}
function controls() {
  return `<div class="controls">${simple('sound', pref.sound ? 'volume' : 'mute', pref.sound ? '关闭声音' : '开启声音')}${simple('full', 'full', '切换全屏')}${simple('settings', 'settings', '游戏设置')}</div>`
}
const gem = `<svg class="endcap" viewBox="0 0 40 48" fill="none" stroke="currentColor"><path d="M39 2H25l-9 12L3 24l13 10 9 12h14M27 7 12 24l15 17M8 16l-7 8 7 8M18 24l5-6 5 6-5 6Z"/><path fill="currentColor" d="m19 24 4-4 4 4-4 4Z"/></svg>`
function mainButton(action, sign, label) {
  return `<button class="mainbtn ${action}" ${data(action)}><i></i>${gem}<span>${icon(sign, 25)}${label}</span>${gem}</button>`
}
function menu() {
  const save = saved()
  return `<main class="menu">
    <header><button class="profile" ${data('profile')}>${avatar(profile.avatar)}<span><b>${esc(profile.name)} ${icon('edit', 14)}</b><small><i class="led"></i>${online ? (account ? 'OpenPlayYard' : '在线') : '离线'}</small></span></button>${controls()}</header>
    <div class="starlight" aria-hidden="true"></div>
    <section class="mainmenu">
      <div class="brand">${crest}<h1><img src="art/web-1/title.webp" alt="妖怪图鉴"></h1>
      <div class="chapter"><b></b>雅典篇<b></b></div></div>
      <div class="mainchoices">${mainButton('create', 'temple', '创建房间')}${mainButton('join', 'join', '加入房间')}
      <button class="trial" ${data('trial')}><b></b>${icon('fight', 21)}单人试炼<b></b></button>
      ${save ? `<button class="resume" ${data('resume')}>${icon('history', 16)} 返回对局 · ${esc(save.code)} ${icon('next', 14)}</button>` : ''}</div>
    </section>
    <nav class="library"><button ${data('rules')}>${icon('book', 23)}规则手册</button><i></i><button ${data('history')}>${icon('history', 22)}对局记录</button>${catalog.tutorial ? `<i></i><button class="watch" aria-label="播放游戏教程" ${data('tutorial')}>${icon('watch', 23)}<span>游戏教程</span></button>` : ''}</nav>
    <div class="featured"><div class="fan">${[35, 90, 79].map((n) => card(catalog.cards[n], 'detail', n, 'foil')).join('')}</div>
      <button ${data('atlas')} class="collection"><b></b>${icon('cards', 22)} 卡牌图鉴 ${icon('next', 16)}<b></b></button>
    </div>
  </main>`
}
function topbar() {
  const p = game.me,
    lobby = game.phase === 'lobby'
  const unread = chat.filter((m) => m.id >= lastSeen && m.name !== p.name).length
  return `<header class="topbar">
    ${simple('settings', 'back', '返回与设置')}
    <button class="roomcode" ${data('copy')} title="复制邀请链接"><small>${game.mode === 'quick' ? '单人试炼' : game.mode === 'solo' ? '人机联赛' : '房间号'}</small>${game.code} ${game.mode === 'online' ? icon('copy', 14) : ''}</button>
    <div class="status">${lobby ? '契约大厅' : game.phase === 'end' ? '对局结束' : game.playoff ? { tiebreak: '四强资格加赛', shop: '四强终极备战', semi: '半决赛', final: '总决赛' }[game.playoff] : game.mode === 'quick' ? '擂台对决' : `第 ${game.round} 大轮 <i>◆</i> 第 ${game.sub} 战`}</div>
    <nav>${game.phase === 'battle' && game.battle?.sides.some((s) => s.id === game.me.id) ?
      `<button class="auto-control" aria-pressed="${pref.autoStep}" aria-label="自动推进无抉择步骤" ${data('toggle', 'autoStep')}>${pref.autoStep ? '自动中' : '自动推进'}</button>${ui.skipSwap ? btn('resumeSwap', '恢复换防', '', 'tiny') : ''}` : ''}${!lobby ? `<button ${data('rank')}>${icon('crown')}<span>排行</span></button>` : ''}
      ${game.mode === 'online' ? `<button ${data('chat')}>${icon('chat')}<span>聊天</span>${unread ? '<b>' + unread + '</b>' : ''}</button>` : ''}
      <button ${data('atlas')}>${icon('cards')}<span>图鉴</span></button>
      <button ${data('rules')}>${icon('book')}<span>规则</span></button>${simple('settings', 'settings', '游戏设置')}</nav>
  </header>`
}
function render() {
  preview.clear(root)
  document.body.classList.toggle('ingame', !!game)
  document.body.classList.toggle('fighting', !!finishing || game?.phase === 'battle')
  const offsets = [...document.querySelectorAll('#root [data-scroll]')].map((el) => [
    el.dataset.scroll,
    el.scrollLeft,
    el.scrollTop,
  ])
  root.innerHTML = game ? topbar() + stage(game, catalog, live, !!finishing) : menu()
  positionEffects()
  for (const [k, x, y] of offsets) document.querySelector('[data-scroll="' + k + '"]')?.scrollTo(x, y)
}
function modal(title, html, cls = '') {
  return `<div class="veil"><section class="modal ${cls}" role="dialog" aria-modal="true" aria-label="${title}"><div class="modalhead">${panels.length > 1 ? simple('close', 'back', '返回') : star}<h2>${title}</h2>${simple('close', 'close', '关闭')}</div><div class="modalbody">${html}</div></section></div>`
}
const tab = (a, b, c, t) => `<button ${data(a, b)} class="tab ${b === c ? 'selected' : ''}">${t}</button>`
const book = ['角色卡', '神器', '神谕', '契约者']
function atlas(p) {
  p.page ??= 0
  p.category ??= ''
  p.rarity ??= ''
  p.q ??= ''
  const cats =
    [catalog.domains.map((d) => d.name), ['地', '天', '专属'], ['白银', '黄金', '棱彩']][p.page] || []
  return modal(
    '卡牌图鉴',
    `<div class="bookhead"><div class="tabs">${book.map((t, i) => tab('page', i, p.page, t)).join('')}</div><label class="search">${icon('search', 18)}<input id="search" value="${esc(p.q)}" placeholder="搜索名称、技能或关键词" autocomplete="off"></label></div>
  <div class="filters">${cats.length ? ['', ...cats].map((t) => tab('filter', t, p.category, (p.page === 0 && t ? symbol(t) : '') + (t || '全部'))).join('') : ''}
    ${p.page === 0 ? `<select id="rarity">${['', 'N', 'R', 'SR', 'SSR', 'SP'].map((r) => `<option value="${r}" ${p.rarity === r ? 'selected' : ''}>${r || '全部稀有度'}</option>`).join('')}</select>` : ''}<small id="count"></small></div><div id="entries" class="entries"></div>`,
    'wide codex',
  )
}
function listEntries() {
  preview.clear(layer)
  const p = current(),
    idx = p.page
  const items = [
    catalog.cards.slice(0, 100).filter((c) => !c.retired),
    catalog.cards.slice(100),
    catalog.hex,
    catalog.heroes,
  ][idx]
  const filtered = items.filter(
    (c) =>
      (!p.category || [c.category, c.grade, c.tier].includes(p.category)) &&
      (!p.rarity || c.rarity === p.rarity) &&
      [
        c.name,
        c.category,
        c.skill,
        c.spirit?.returnSkill,
        c.codename,
        c.effect,
        c.fullName,
        c.contractPower?.description,
        c.element,
        c.rarity,
        c.synergyTags,
      ]
        .join(' ')
        .toLowerCase()
        .includes(p.q.trim().toLowerCase()),
  )
  $('#count').textContent = filtered.length + ' 项'
  $('#entries').innerHTML = filtered.length
    ? idx < 2
      ? `<div class="gridcards">${filtered.map((c) => card(c)).join('')}</div>`
      : idx === 3
        ? `<div class="gridcards">${filtered.map((h) => `<button class="heroitem" ${data('heroInfo', items.indexOf(h))}>${portrait(h.art)}${h.codename}</button>`).join('')}</div>`
        : `<div class="records">${filtered.map((x) => `<article><h3>${x.name}<small>${x.tier} · ${x.category}</small></h3>${fmt(x.effect)}</article>`).join('')}</div>`
    : '<p class="empty">没有找到匹配的条目</p>'
}
function detail(n, side, usage) {
  const c = catalog.cards[n]
  const live = usage
    ? []
    : (game?.battle?.sides.filter((s) => s.field?.n === n && (side == null || side === s.id)) ?? [])
  const currentStats = live
    .map((s) => {
      const f = s.field
      const watching = !game.battle.sides.some((side) => side.id === game.me.id)
      const who = watching
        ? esc(game.players.find((player) => player.id === s.id)?.name)
        : s.id === game.me.id
          ? '我方'
          : '对方'
      return `<section class="livecard"><em>${who}场上属性</em> ${stats(f.atk, Math.max(0, f.def))}<small>　防御上限 ${f.max} · ${fmt('永久防御')} ${f.permanentDefense}</small>
      ${usageMarks(f.usage)}<p>${fmt(fieldTags(f))}</p>${f.gear.map((k, j) => `<span ${usageData(f.gearUsage?.[j])}>${btn('detail', catalog.cards[k].name, k, 'tiny')}${usageMarks(f.gearUsage?.[j])}</span>`).join('')}
      ${f.skill >= 0 && f.skill !== f.n ? btn('detail', '复制 · ' + catalog.cards[f.skill].name, f.skill, 'tiny') : ''}
      ${buffTable(f, catalog)}</section>`
    })
    .join('')
  const links = catalog.cards.filter(
    (x) =>
      !x.retired &&
      x.n !== n &&
      (c.skill.includes(x.name) || (c.grade === '地' && x.grade === '天' && c.domain === x.domain)),
  )
  return modal(
    '卡牌详情',
    `<div class="detail"><div>${card(c, 'zoom', n, 'foil')}</div><article>
    <small>${symbol(c.category)} ${c.category}　/　${c.grade ? '神器' : '角色'}　/　${c.rarity}　 Nº ${String(n + 1).padStart(3, '0')}</small>
    <h2>${c.name}</h2>
    <div class="attributes">${c.grade ? fmt('器灵') + ' ' : ''}${stats(c.attack, c.defense)} ${c.grade ? '装备 ' + stats('+' + c.equip.attack, '+' + c.equip.defense) : ''}</div>
    ${usageMarks(usage)}${currentStats}<h4 class="skill-title">${c.grade ? '装备技能' : '角色技能'}<small>点击下划线词条查看说明</small></h4><p>${fmt(c.skill)}</p>
    ${c.spirit ? '<h4>' + fmt('器灵归手') + '</h4><p>' + fmt(c.spirit.returnSkill.replace('归手技：', '')) + '</p>' : ''}
    ${n === 94 ? '<p>仅由黄金神谕「百工造物主」获得。</p>' : ''}
    <p class="muted">公共库存 ${c.publicCopies}　储备 ${c.reserveCopies} ${c.buyCostGold != null ? '　买入 ' + c.buyCostGold + ' 金' : ''}${c.sellRefundGold != null ? '　卖出 ' + c.sellRefundGold + ' 金' : ''}</p>
    <div class="row">${links.map((x) => btn('detail', x.name, x.n, 'tiny')).join('')}${btn('atlas', icon('cards', 17) + ' 进入图鉴', '', 'tiny')}${btn('cardLink', icon('copy', 16) + ' 卡牌链接', n, 'tiny')}</div>
  </article></div>`,
    'medium',
  )
}
async function loadManual() {
  if (manual || manualLoading) return
  manualLoading = true
  try {
    const res = await request('./rules')
    if (!res.ok || !res.headers.get('content-type')?.startsWith('text/plain')) throw Error()
    manual = await res.text()
  } catch {
    if (current()?.type === 'rules') toast('完整手册暂时无法载入')
  } finally {
    manualLoading = false
    if (current()?.type === 'rules') drawLayer()
  }
}
function rules(p) {
  const parts = manual.split(/^## /m).slice(1)
  parts.unshift(`快速上手
### 01　进入雅典
${account ? '昵称随 OpenPlayYard 账号同步。使用同一账号输入房间号可以找回席位。' : '在主界面点左上角的头像可以改名。'}房主创建房间后点击「邀请好友」复制链接。其他玩家也可输入同一服务器上的六位房间号。选定契约者，等客人确认准备后，由房主开始游戏。
先到「单人试炼」里的「战术练习」试试破防、满席与器灵归手。切换契约者可预览对应流派，点「完整牌组」查看每组角色的张数、配合方式、神器和神谕。器灵会洗入牌库，起手神器单独计数。快速对决可指定或随机匹配另一套成型牌组，直接打一场擂台战。六人联赛仍从启程包开始。
点「改编预组」复制当前流派，或点「自定义组牌」从零开始。牌组保存在当前浏览器，保存后可在「对手」里指定人机使用。原版预组关闭契约技能，保留专属神器。改编和自定义牌组启用契约，允许短牌组和同阶神谕，跳过选秀和备战奖励。
### 02　从启程包到备战
选择一项神谕，逐张点击启程包的牌背，N 与 R 各选一张退回，保留两张 N 和两张 R，再免费选一把地级神器。商店里的卡面可以点开查阅，点下方的购买按钮才会花费金币。
主备战和中场整备开始时，商店都会免费刷新一次。每次刷新全部更换五个槽位。普通刷新优先使用限时券、永恒券，券用完后每次花 2 金，可以连续刷新。
联赛中角色与入库器灵合计最多 ${catalog.maxLeagueDeckSize} 张，无需凑满。单人试炼不限总张数。同名卡、SP 和神器仍有各自的持有上限。点击「我的神器」可将神器改为器灵，洗入牌库并计入张数。牌库里的角色可以卖出、晋升或用泥偶复制。常规赛可调整配置。任意两把地级加 8 金可铸造天级神器。
### 03　手动翻牌
点数较高的一方选择先攻或先守。守擂者先翻牌登场。轮到你时，点发光的牌库或「翻开卡牌」。结算接力与登场效果后，你可以装备神器。攻方确认攻击后才会对比数值。
伤害达到剩余防御则击破，攻方留场转为守方。否则守方扣除伤害继续守擂，攻方换下一张。穿透时守方补翻。顶部「自动推进」可代为掷骰、翻牌、确认攻守。装备、技能、排序和空库确认仍由你决定。
### 04　查看场面
点击卡牌查看详情。「结界」按席位展示叠牌。「退场」可查看入墓和本战移除的牌。「神器」列出手牌和失灵神器。点「擂台战报」可追溯最近的效果。图鉴支持输入名称或关键词，关闭后回到当前操作。
选择同名牌时，每张牌下方显示本战技能的使用情况。绿色表示还有次数，发动仍需满足卡面条件。标有「同名」或「全队」的效果共享次数。复制技能时按施放者自己的次数结算。
### 05　胜负与重连
最后一张牌可以正常出战。再次需要翻牌时，若处理完回库效果仍无牌可翻，点击「确认无牌可翻」后判负。结界固定 ${catalog.barrierSlots} 席，满席仍安全，占用第 ${catalog.barrierSlots + 1} 席即判负。只移出叠席中的一张牌通常不能腾出整席。退场区没有上限。擂台和结算页都会显示胜负原因。
六个大轮各有两场对战，各轮每胜依次获得 ${catalog.winVP.join('、')} 分。第 2、4 轮后按排名倒序选牌。前五轮结束同时领取地级神器。前四名各领 ${catalog.playoffGold} 金终极备战，锁牌后进行半决赛和总决赛，高种子选择攻守并可整理牌顶三张。刷新页面会恢复席位，在设置中返回主界面可以保留对局。主动退出联机房间会由人机接管。
`)
  const i = p.chapter || 0
  const content = parts[i]
    .replace(/^`{3}[\s\S]*?^`{3}/gm, (s) =>
      s.includes('S0[')
        ? '翻牌前效果 → 本人翻牌与换防 → 沉默、接力、光环和神谕 → 登场技与抉择 → 装备、攻擂时技能与交战前效果 → 确认攻防 → 伤害、成功技与离场。穿透时守方补翻并承伤，补翻牌未被击破则守方继续守擂。'
        : s.includes('Top[')
          ? '角色战败默认进入结界，同名或指定角色共享席位。潜航置底，逆流置顶，摆渡进入退场区。失灵神器可充能回手或铸灵置底。'
          : s.includes('SF1[')
            ? `暗序双循环 → 第六轮卡位战 → 前四名获 ${catalog.playoffGold} 金终极备战 → 锁定牌组 → 半决赛 → 总决赛。`
            : '选秀与收入 → 主备战 → 第一战和发奖 → 中场整备 → 第二战和发奖 → 大轮结榜。',
    )
    .split('\n')
    .slice(1)
  let html = '',
    table = false
  for (const line of content) {
    if (!line.trim() || line.includes('[!IMPORTANT]')) continue
    const s = esc(line)
      .replace(/\*\*(.*?)\*\*/g, '<em>$1</em>')
      .replace(/`/g, '')
      .replace(/^&gt; /, '')
    if (line.startsWith('|')) {
      if (!table) {
        html += '<div class="table"><table>'
        table = true
      }
      if (!line.includes('---'))
        html +=
          '<tr>' +
          s
            .split('|')
            .slice(1, -1)
            .map((t) => '<td>' + t + '</td>')
            .join('') +
          '</tr>'
      continue
    }
    if (table) {
      html += '</table></div>'
      table = false
    }
    if (line.startsWith('###')) html += '<h3>' + s.replace(/^#+ /, '') + '</h3>'
    else if (!line.startsWith('---')) html += '<p>' + s + '</p>'
  }
  if (table) html += '</table></div>'
  return modal(
    '规则手册',
    `<div class="handbook"><aside>${parts.map((part, j) => tab('chapter', j, i, part.split('\n')[0].split('：')[0])).join('')}
      ${manual ? '' : manualLoading ? '<small>正在载入完整手册…</small>' : btn('retryRules', '重新载入手册')}
      </aside><article><h2>${parts[i].split('\n')[0]}</h2>${html}</article></div>`,
    'wide',
  )
}
function rememberWorkshop(p) {
  p.poolY = $('.ws-pool')?.scrollTop ?? 0
  p.listY = $('.ws-roster')?.scrollTop ?? 0
}
function pickTrial(p, hero, id) {
  profile.hero = hero
  profile.trialDeck = id
  if (!id && p.rival === hero) p.rival = undefined
  write('athensProfile', profile)
}
function quickInfoButton(i, build) {
  const size = build.deck.length + build.spirits.length
  return btn('quickInfo', icon('cards', 15) + ' 完整牌组 · ' + size + ' 张', i, 'tiny')
}
function deckSummary(build) {
  return (
    build.tip ||
    `自定义牌组 · ${build.deck.length} 张角色 · ${build.spirits.length} 件器灵 · ${build.hand.length} 件起手神器`
  )
}
function trial(p) {
  const { heroes, quickDecks, cards } = catalog
  const library = catalog.customTrial ? savedDecks(catalog) : []
  p.build = library.find((d) => d.id === profile.trialDeck)
  const hero = p.build?.hero ?? profile.hero,
    build = p.build ?? quickDecks[hero],
    featured = build.preview ?? [...new Set([...build.deck, ...build.spirits, ...build.hand])].slice(0, 3)
  const choices = heroes.map((h, i) => {
    const chosen = !p.build && i === hero
    return `<button class="${chosen ? 'chosen' : ''}" aria-label="${h.name} · ${quickDecks[i].name}" aria-pressed="${chosen}" ${data('trialHero', i)}>
      ${portrait(h.art)}<b>${h.name.split('·')[0]}</b><small>${quickDecks[i].name}</small>
    </button>`
  })
  // Paired practice opponents from the quick match matrix in docs/balance-v5.0.0.md.
  const practiceRival = [4, 3, 5, 1, 0, 2][hero]
  const rivals = quickDecks.map((b, i) =>
    i === hero && !p.build
      ? ''
      : `<option value="${i}" ${p.rival === i ? 'selected' : ''}>${b.name} · ${heroes[i].name.split('·')[0]}${!p.build && practiceRival === i ? ' · 推荐练习' : ''}</option>`,
  )
  const mine = (active) =>
    library
      .map(
        (b) =>
          `<option value="${esc(b.id)}" ${active === b.id ? 'selected' : ''}>${esc(b.name)} · ${heroes[b.hero].name.split('·')[0]}</option>`,
      )
      .join('')
  const tools = catalog.customTrial
    ? `<div class="trial-tools">
    <label>${icon('cards', 17)}<select id="trialDeck" aria-label="我的牌组">
      <option value="">预组 · ${quickDecks[hero].name}</option>
      ${library.length ? `<optgroup label="我的牌组">${mine(p.build?.id)}</optgroup>` : ''}
    </select></label>
    ${btn('editDeck', icon('edit', 14) + (p.build ? ' 编辑牌组' : ' 改编预组'), '', 'tiny')}
    ${btn('newDeck', icon('plus', 15) + ' 自定义组牌', '', 'tiny')}
  </div>`
    : ''
  return modal(
    '单人试炼',
    `<div class="trialheroes">${choices.join('')}</div>
    ${tools}
    <section class="quick-preview" style="--vista:url(art/web-1/card-${cards[featured[0]].art}.webp)">
      <div class="quick-intro">
        <button class="contract-link" ${data('heroInfo', hero)}>${heroes[hero].codename} · 契约${p.build ? '开启' : '关闭'} · ${build.hex.length} 枚神谕 ${icon('next', 14)}</button>
        <div class="row"><h2>${esc(build.name)}</h2>${quickInfoButton(hero, build)}</div>
        <p>${fmt(deckSummary(build))}</p>
        <div class="passives">${perks(build, catalog)}</div>
      </div>
      <div class="quick-cards">${[1, 0, 2]
        .filter((j) => featured[j] != null)
        .map((j) => card(cards[featured[j]]))
        .join('')}</div>
    </section>
    <div class="quick-controls">
      <label>对手<select id="trialRival"><option value="">随机流派</option>
        ${library.length ? `<optgroup label="我的牌组">${mine(p.rival)}</optgroup>` : ''}
        <optgroup label="预组">${rivals.join('')}</optgroup></select></label>
      ${btn('quick', icon('fight') + ' 快速对决', '', 'gold big')}
    </div>
    <div class="trial-links">
      <button class="league-link" ${data('practice')}>${icon('cards')} 战术练习 <small>基础与 SP · ${lessons.length} 题</small></button>
      <button class="league-link" ${data('solo')}>${icon('people')} 六人联赛 <small>从启程包开始 · 五名人机陪练</small>${icon('next', 16)}</button>
    </div>`,
    'medium trial-panel',
  )
}
function quickInfo(i, custom) {
  const h = catalog.heroes[i],
    build = custom ?? catalog.quickDecks[i]
  const entry = ([n, count]) => {
    const c = catalog.cards[n]
    return `<button class="quick-entry" ${data('detail', n)} data-card="${n}" data-rarity="${c.rarity}" aria-label="${esc(c.name)} · ${c.rarity} · ${count} 张">
      ${art(c.art)}<span>${cardTitle(c)}</span><small>${c.rarity}</small>${c.grade ? '' : `<b>×${count}</b>`}
    </button>`
  }
  const section = ({ name, tip, cards }) =>
    `<section class="quick-group">
      <h3>${name}<small>${cards.reduce((sum, [, count]) => sum + count, 0)} 张</small></h3>
      ${tip ? `<p>${fmt(tip)}</p>` : ''}
      <div class="quick-entries">${cards.map(entry).join('')}</div>
    </section>`
  // Servers still hosting an earlier match may have an ungrouped catalog.
  const groups = build.groups ?? [
    {
      name: '角色牌',
      tip: build.tip,
      cards: [...new Set(build.deck)].map((n) => [n, build.deck.filter((id) => id === n).length]),
    },
  ]
  const gear = (name, ids) => section({ name, cards: ids.map((n) => [n, 1]) })
  // Presets start with the contract relic in the hand by default. A relic
  // listed as a spirit must stay in the deck and must not be shown twice.
  const starting = custom ? build.hand : [h.relic, ...build.hand].filter((n) => !build.spirits.includes(n))
  return modal(
    esc(build.name),
    `<div class="quick-list ${custom ? 'quick-custom' : ''}">
      <div class="row quick-stats">${btn('heroInfo', h.codename, i, 'tiny')}${money(build.gold)}
        <small>契约${custom ? '开启' : '关闭'} · 结界 ${build.barrierSlots} 席</small>
        <span>牌库 <em>${build.deck.length + build.spirits.length}</em> 张 <small>角色 ${build.deck.length} · 器灵 ${build.spirits.length}</small></span>
      </div>
      <div class="passives">${perks(build, catalog)}</div>
      <div class="quick-groups">${groups.map(section).join('')}</div>
      <div class="quick-kit">
        ${gear('入库器灵', build.spirits)}
        ${gear('起手神器', starting)}
      </div>
    </div>`,
    'deck-panel',
  )
}
function panelContent(p) {
  const i = Number(p.arg)
  const powers = game?.battle?.sides.find((s) => s.id === p.seat)?.powers
  switch (p.type) {
    case 'profile':
      return modal(
        '旅行者档案',
        `<div class="avatarlist">${[122, 123, 124, 125, 126, 127, 79, 23, 35, 68, 90, 55].map((n) => `<button class="${(p.image ?? profile.avatar) === n ? 'chosen' : ''}" ${data('avatar', n)}>${avatar(n)}</button>`).join('')}</div>${
          account
            ? `<p class="account-info">${esc(profile.name)} · @${esc(account.username)}<br><a href="/#profile">在 OpenPlayYard 修改昵称</a></p>`
            : `<label>昵称<input id="name" maxlength="16" value="${esc(p.name ?? profile.name)}"></label>`
        }
        ${btn('saveName', account ? '保存头像' : '保存档案', '', 'gold widebtn')}${platformButton()}`,
      )
    case 'join':
      return modal(
        '加入房间',
        `<p>输入房主分享的 6 位房间号</p><input id="code" autocomplete="off" maxlength="6" inputmode="numeric" placeholder="000000" value="${esc(p.arg)}">${btn('connect', '加入房间', '', 'gold widebtn')}`,
      )
    case 'tutorial':
      return modal(
        '新手教程 · 从翻牌到夺冠',
        `<video controls playsinline autoplay ${pref.sound ? '' : 'muted'} poster="tutorial/poster.jpg" src="tutorial/video.mp4" aria-label="雅典篇游戏教程"></video>
        <nav aria-label="跳转章节">
          ${tutorialChapters.map(([time, title]) => btn('seekTutorial', title, time, 'tiny')).join('')}
          <select id="tutorialTopic" aria-label="按词条跳转">
            <option value="">按词条跳转</option>
            ${tutorialChapters.map(([, title, topics]) => `<optgroup label="${esc(title)}">${topics
              .map(([time, term]) => `<option value="${time}">${esc(term)}</option>`).join('')}</optgroup>`).join('')}
          </select>
        </nav>`,
        'wide cinema',
      )
    case 'practice':
      return practice(catalog, p, modal)
    case 'trial':
      return trial(p)
    case 'workshop':
      return workshop(catalog, p, modal)
    case 'discardDraft':
      return modal(
        '放弃修改？',
        `<p>退出后将丢失这次未保存的修改。</p><div class="row">${btn('close', '继续编辑', '', 'gold')}${btn('discard', '放弃修改')}</div>`,
      )
    case 'deleteDeck':
      return modal(
        '删除牌组？',
        `<p>将从此浏览器删除「${esc(p.arg)}」，已经开始的对局会保留。</p><div class="row">${btn('close', '取消')}${btn('confirmDelete', '确认删除', '', 'gold')}</div>`,
      )
    case 'quickInfo':
      return quickInfo(i, p.build)
    case 'hexInfo':
      return modal(
        catalog.hex[i].name,
        usageMarks(powers?.augments[i]) + '<p>' + fmt(catalog.hex[i].effect) + '</p>',
      )
    case 'settings':
      return modal(
        '游戏设置',
        `<div class="settinglist">${[
          ['sound', '游戏声音'],
          ['music', '背景音乐'],
          ['fx', '动态特效'],
          ['autoStep', '自动推进无抉择步骤'],
        ]
          .map(
            ([k, t]) =>
              `<button ${data('toggle', k)}>${t}<i class="switch ${pref[k] ? 'on' : ''}"></i></button>`,
          )
          .join('')}<label>战斗播放速度<select id="battleSpeed">${Object.entries(battleSpeeds)
          .map(
            ([key, speed]) =>
              `<option value="${key}" ${key === pref.battleSpeed ? 'selected' : ''}>${speed.label}</option>`,
          )
          .join('')}</select></label>
          <label>音量<input type="range" min="0" max="100" id="loud" value="${pref.volume}"></label><button ${data('full')}>切换全屏 ${icon('full')}</button></div>
    ${game ? btn('home', '返回主界面 · 保留席位', '', 'widebtn gold') + btn('leave', '退出房间', '', 'widebtn') : ''}${platformButton()}<center class="muted">妖怪图鉴 · 雅典篇　诸神轮转版　v${catalog.build}</center>`,
      )
    case 'leave':
      return modal(
        '退出房间',
        `<p>${game.phase === 'lobby' ? '将释放你的房间席位。' : game.mode === 'online' ? '你的席位将交由人机接管，无法再返回本局。' : '退出后将无法恢复当前进度。'}</p>${btn('quit', '确认退出', '', 'widebtn gold')}`,
      )
    case 'record': {
      const record = read('athensHistory', []).find((h) => h.code === p.arg)
      return modal('逐战复盘', record?.rounds?.map((r) =>
        `<h3>${esc(r.turn)}${r.mirror ? ' · ' + esc(r.mirror) + '的幻影' : ''} · ${r.won ? '胜' : '负'} · ${esc(r.reason)}</h3>${recapMarkup(r.recap, catalog)}`
      ).join('') || '暂无记录', 'medium')
    }
    case 'history': {
      const records = read('athensHistory', [])
      return modal(
        '对局记录',
        records.length
          ? records
              .map(
                (h) =>
                  `<div class="record">${avatar(122 + h.hero)}<span>${h.mode === 'quick' ? '快速对决' : (Number(h.seats) || 6) + ' 人联赛'}<small>${esc(h.date)}</small></span><em>${h.mode === 'quick' ? (h.wins ? '胜利' : '落败') : '第 ' + Number(h.rank) + ' 名 · ' + Number(h.score) + ' VP'}</em>${h.rounds?.length ? btn('record', '复盘', h.code, 'tiny') : ''}</div>`,
              )
              .join('')
          : '<p class="empty">尚无战绩，完成一场试炼或联赛后可在这里回顾。</p>',
      )
    }
    case 'chat':
      lastSeen = game.version
      return modal(
        '房间聊天',
        `<div class="chat">${chat.map((m) => `<p><em>${esc(m.name)}</em>　${esc(m.text)}</p>`).join('') || '<center class="muted">暂无消息</center>'}</div><div class="row"><input id="message" placeholder="发送消息…" maxlength="120">${btn('send', '发送', '', 'gold')}</div>`,
      )
    case 'atlas':
      return atlas(p)
    case 'rules':
      return rules(p)
    case 'detail':
      return detail(i, p.side, p.usage)
    case 'heroInfo': {
      const h = catalog.heroes[i]
      const build =
        (game?.me.quick || panels.some((panel) => panel.type === 'trial')) &&
        (p.build ?? catalog.quickDecks[i])
      const list =
        build && !panels.some((panel) => panel.type === 'quickInfo') ? quickInfoButton(i, build) : ''
      return modal(
        '契约者',
        `<div class="detail">${portrait(h.art, 'full')}<article>${heroData(h, build)}${usageMarks(powers?.contract)}<p>${h.occupation}</p>
          ${build ? `<h4 class="row">${esc(build.name)}${list}</h4><p>${fmt(deckSummary(build))}</p>` : ''}</article></div>`,
        'medium',
      )
    }
    case 'zoom':
      return modal(catalog.cards[i].name, portrait(catalog.cards[i].art, 'zoom'))
    default:
      return playPanel(game, catalog, p, modal)
  }
}
function drawLayer(keep = false) {
  preview.clear()
  const p = current()
  const scroll = keep ? $('.modalbody')?.scrollTop : p?.scroll
  const typed = $('#message')?.value
  const oldFilm = $('#layer video')
  if (oldFilm) oldFilm.pause()
  layer.innerHTML = p ? panelContent(p) : ''
  if (oldFilm || p?.type === 'tutorial') quietForFilm(p?.type === 'tutorial')
  document.body.classList.toggle('obscured', !!p)
  if (!p) return scheduleAutoStep()
  $('.modalbody').scrollTop = scroll || 0
  if (p.type === 'atlas') listEntries()
  if (p.type === 'workshop') {
    $('.ws-pool').scrollTop = p.poolY || 0
    $('.ws-roster').scrollTop = p.listY || 0
  }
  if (p.type === 'chat') {
    $('#message').value = typed || ''
    $('.chat').scrollTop = 100000
  }
  if (p.type === 'join') $('#code').focus()
  if (p.type === 'chat') $('#message').focus()
}
async function click(act, arg, el) {
  const p = current(),
    i = Number(arg)
  if (act === 'detail' && keywordDialog.open) keywordDialog.close()
  switch (act) {
    case 'keyword':
      return showKeyword(keywordDialog, arg)
    case 'dismissKeyword':
      return keywordDialog.close()
    case 'seekTutorial': {
      const film = layer.querySelector('video')
      if (film) {
        film.currentTime = i
        film.play().catch(() => {})
      }
      return
    }
    case 'retryRules':
      loadManual()
      drawLayer()
      return
    case 'answerLesson':
      p.answer = i
      drawLayer(true)
      return
    case 'goLesson':
      p.index = i
      p.answer = null
      p.scroll = 0
      drawLayer()
      return
    case 'profile':
    case 'join':
    case 'practice':
    case 'tutorial':
    case 'trial':
    case 'quickInfo':
    case 'hexInfo':
    case 'history':
    case 'record':
    case 'atlas':
    case 'rules':
    case 'settings':
    case 'detail':
    case 'heroInfo':
    case 'zoom':
    case 'chat':
    case 'rank':
    case 'leave':
      if (act === 'atlas' && panels.some((x) => x.type === 'atlas')) {
        while (current().type !== 'atlas') panels.pop()
        drawLayer()
        return
      }
      if (p?.type === 'atlas') p.y = $('#entries').scrollTop
      if (act === 'heroInfo' || act === 'quickInfo' || act === 'hexInfo') {
        const player = el?.dataset.player ?? el?.closest('[data-seat]')?.dataset.seat
        const seat = player != null ? Number(player) : p?.seat
        const build = seat != null ? game?.trialDecks?.[seat] : p?.build
        return nav(act, arg, { build, seat })
      }
      const field = act === 'detail' && el?.closest('[data-field]')
      const usage = act === 'detail' && el?.closest('[data-usage]')?.dataset.usage
      if (usage) return nav(act, arg, { usage: JSON.parse(usage) })
      if (field) {
        nav(act, arg, { side: Number(field.dataset.field) })
        if (el.matches('.buff-badge')) $('.livecard .buff-table')?.scrollIntoView({ block: 'nearest' })
      } else nav(act, arg)
      return
    case 'close':
      close()
      if (current()?.type === 'atlas') $('#entries').scrollTop = current().y || 0
      return
    case 'avatar':
      if (!account) p.name = $('#name').value
      p.image = i
      drawLayer()
      return
    case 'saveName':
      if (!account) {
        if (!$('#name').value.trim()) return toast('请输入昵称')
        profile.name = $('#name').value.trim()
      }
      profile.avatar = p.image ?? profile.avatar
      write('athensProfile', profile)
      close()
      render()
      return
    case 'pauseSwap':
    case 'resumeSwap':
      ui.skipSwap = act === 'pauseSwap'
      render()
      scheduleAutoStep()
      return
    case 'sound':
    case 'toggle': {
      const key = act === 'sound' ? 'sound' : arg
      pref[key] = !pref[key]
      savePreferences()
      render()
      drawLayer()
      return
    }
    case 'full':
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      } catch {
        toast('当前窗口不支持全屏')
      }
      return
    case 'platform':
      return location.assign('/#lobby')
    case 'create':
      return enter('create')
    case 'connect': {
      const code = $('#code').value.trim()
      if (!/^\d{6}$/.test(code)) return toast('请输入 6 位房间号')
      if (code === saved()?.code) return resume(saved())
      return enter('join', 'online', code)
    }
    case 'trialHero':
      pickTrial(p, i)
      drawLayer()
      return
    case 'newDeck':
    case 'editDeck':
      return nav(
        'workshop',
        '',
        openWorkshop(catalog, p.build?.hero ?? profile.hero, p.build, act === 'newDeck'),
      )
    case 'wsSave':
    case 'wsCopy': {
      try {
        const saved = saveDeck(catalog, p.draft, act === 'wsCopy')
        pickTrial(panels.at(-2), saved.hero, saved.id)
        p.dirty = false
        close()
        toast('已保存「' + saved.name + '」')
      } catch (error) {
        toast(error.message)
      }
      return
    }
    case 'wsDelete':
      return nav('deleteDeck', p.draft.name)
    case 'discard':
    case 'confirmDelete': {
      const draft = panels.at(-2).draft
      const trial = panels.at(-3)
      if (act === 'confirmDelete') {
        deleteDeck(catalog, draft.id)
        if (trial.rival === draft.id) trial.rival = undefined
        pickTrial(trial, profile.hero)
      }
      panels.splice(-2)
      drawLayer()
      return
    }
    case 'quick': {
      if (typeof p.rival !== 'string') return enter('create', act, '', p.rival, p.build)
      const rival = savedDecks(catalog).find((d) => d.id === p.rival)
      if (!rival) {
        p.rival = undefined
        drawLayer()
        return toast('对手牌组已删除，请重新选择')
      }
      return enter('create', act, '', rival.hero, p.build, rival)
    }
    case 'newTrial':
      profile.hero = game.me.hero
      home()
      return nav('trial')
    case 'solo':
      return enter('create', act)
    case 'cardLink':
      return toast(
        (await copyLink(inviteBase + '/?card=' + catalog.cards[i].id)) ? '已复制图鉴链接' : '未能复制链接',
      )
    case 'copy':
      if (game.mode !== 'online') return toast('单人试炼 · ' + game.code)
      toast((await copyLink(inviteBase + '/?room=' + game.code)) ? '邀请链接已复制' : '房间号 ' + game.code)
      return
    case 'send': {
      const text = $('#message').value.trim()
      if (text) {
        $('#message').value = ''
        await move('chat', { text })
      }
      return
    }
    case 'home':
      return home()
    case 'resume':
      return resume(saved())
    case 'quit':
      return move('leave')
    case 'page':
      p.page = i
      p.category = p.rarity = p.q = ''
      drawLayer()
      return
    case 'filter':
      p.category = arg
      drawLayer()
      return
    case 'chapter':
      p.chapter = i
      drawLayer()
      return
    default:
      if (p?.type === 'workshop' && act.startsWith('ws')) {
        rememberWorkshop(p)
        if (act === 'wsTab') p.poolY = 0
        const error = workshopAction(catalog, p, act, i)
        if (error) return toast(error)
        return drawLayer()
      }
      return playAction(act, arg, { game, catalog, p, move, nav, render, toast, close, drawLayer, el })
  }
}
document.addEventListener('click', (e) => {
  preview.clear()
  if (e.target === keywordDialog) return keywordDialog.close()
  const el = e.target.closest('[data-do]')
  if (!el) {
    if (e.target.classList.contains('veil')) close()
    return
  }
  if (!$('#layer video')) audio()
  click(el.dataset.do, el.dataset.arg, el)
})
layer.addEventListener('change', ({ target }) => {
  if (target.id !== 'tutorialTopic' || !target.value) return
  click('seekTutorial', target.value)
  target.selectedIndex = 0
})
document.addEventListener('input', (e) => {
  const { id, value } = e.target,
    p = current()
  if (id === 'search' || id === 'rarity') {
    p[id === 'search' ? 'q' : 'rarity'] = value
    listEntries()
    $('#entries').scrollTop = 0
  }
  if (id === 'loud') {
    pref.volume = Number(value)
    savePreferences()
  }
  if (id === 'battleSpeed') {
    pref.battleSpeed = value
    savePreferences()
  }
  if (id === 'code') e.target.value = value.replace(/\D/g, '')
  if (id === 'trialRival')
    p.rival = value === '' ? undefined : value.startsWith('deck-') ? value : Number(value)
  if (id === 'trialDeck') {
    const selected = savedDecks(catalog).find((d) => d.id === value)
    pickTrial(p, selected?.hero ?? profile.hero, selected?.id)
    drawLayer()
  }
  if (id === 'wsName') {
    p.draft.name = value
    p.dirty = true
    $('.ws-note').textContent = trialError(catalog, p.draft) || '保存在当前浏览器'
  }
  if (id === 'wsHero') {
    rememberWorkshop(p)
    changeHero(catalog, p, Number(value))
    drawLayer()
  }
  if (['wsSearch', 'wsFilter', 'wsRarity'].includes(id)) {
    p[{ wsSearch: 'query', wsFilter: 'filter', wsRarity: 'rarity' }[id]] = value
    $('.ws-pool').innerHTML = poolMarkup(catalog, p)
    $('.ws-pool').scrollTop = 0
  }
})
document.addEventListener('keydown', (e) => {
  if (keywordDialog.open) return
  if (e.key === 'Escape') {
    if (preview.clear()) return
    if (current()) close()
    else nav('settings')
  }
  if (e.key === 'Enter' && !e.isComposing) {
    const act = { code: 'connect', name: 'saveName', message: 'send' }[e.target.id]
    if (act) click(act, '')
  }
})
async function setup() {
  const [info, content] = await Promise.all([fetchAccount(), request('./catalog').then((r) => r.json())])
  catalog = content
  if (catalog.version !== '5.0.0') {
    root.innerHTML =
      '<main class="centerstage">' +
      heading('当前服务仍是旧版', '请重新运行「启动游戏.command」打开诸神轮转版。') +
      '</main>'
    return
  }
  account = info.user
  useAccount(account)
  loadPreferences()
  profile = read('athensProfile') || {
    name: '旅行者' + Math.floor(1000 + Math.random() * 9000),
    avatar: 122,
    hero: 0,
  }
  if (account) {
    profile.name = account.nickname
    write('athensResume', info.resume)
    document.addEventListener('visibilitychange', async () => {
      if (document.hidden) return
      try {
        const { user } = await fetchAccount()
        if (user?.id !== account.id) return location.reload()
        if (profile.name !== user.nickname) {
          profile.name = user.nickname
          if (!game) render()
        }
      } catch {
        setOnline(false)
      }
    })
  }
  write('athensProfile', profile)
  setReferences(catalog)
  request('./invite')
    .then((r) => r.json())
    .then((info) => {
      if (info.origin) inviteBase = info.origin.replace(/\/$/, '')
    })
    .catch(() => {})
  const code = args.get('room')
  const tab = read('athensRoom', null, sessionStorage)
  if (code && /^\d{6}$/.test(code)) {
    render()
    nav('join', code)
  } else if (tab) await resume(tab)
  else render()
  const linked = catalog.cards.find((c) => !c.retired && c.id === args.get('card'))
  if (linked) {
    nav('detail', linked.n)
    history.replaceState({}, '', gameRoot.pathname)
  }
  poll()
}
setup().catch(() => toast('资源载入失败，请刷新页面'))
