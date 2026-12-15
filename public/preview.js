import { esc, fieldTags, icon, symbol } from './ui.js'
import { buffTable } from './buffs.js'

// The preview is read-only. Only the full detail panel contains interactive terms.
const highlight = (text) => esc(text).replace(/【[^】]+】/g, '<em>$&</em>')
const values = (label, atk, def) =>
  `<div class="preview-values"><small>${label}</small>
    <span>${icon('sword', 16)} 攻击 <b>${esc(atk)}</b></span>
    <span>${icon('shield', 16)} 防御 <b>${esc(def)}</b></span></div>`

export function previewContent(cards, n, field, action) {
  const c = cards[n]
  const live = field?.n === n ? field : null
  const copy = live && live.skill >= 0 && live.skill !== n ? cards[live.skill] : null
  const rank = c.grade ? (c.grade === '专属' ? '专属' : c.grade + '级') : c.rarity
  const base = live?.base || (n === 97 ? { atk: 6, def: 6 } : { atk: c.attack, def: c.defense })
  const category = c.category === '专属' ? '契约神器' : c.category + (c.grade ? ' · 神器' : ' · 角色')
  return `<header><small>${symbol(c.category)} ${esc(category)}</small>
      <strong>${esc(rank)}</strong></header>
    <h3>${esc(c.name)}</h3>
    <section>
      ${live ? values('场上', live.atk, Math.max(0, live.def) + '/' + live.max) : ''}
      ${live?.base && live.origin !== n ? '' : values(c.grade ? '器灵' : '基础', base.atk, base.def)}
      ${c.grade ? values('装备', '+' + c.equip.attack, '+' + c.equip.defense) : ''}
    </section>
    ${live ? '<div class="preview-state">' + esc(fieldTags(live)) + '</div>' : ''}
    ${live?.gear.length ? '<p>已装备　' + live.gear.map((k) => esc(cards[k].name)).join('、') + '</p>' : ''}
    ${buffTable(live, { cards })}
    <h4>${copy ? '复制技能 · ' + esc(copy.name) : c.grade ? '装备技能' : '角色技能'}</h4>
    <p>${highlight((copy || c).skill)}</p>
    ${c.spirit ? '<h4>器灵归手</h4><p>' + highlight(c.spirit.returnSkill.replace('归手技：', '')) + '</p>' : ''}
    ${action === 'detail' ? '<footer>' + icon('eye', 15) + ' 点击卡面查看详情与词条</footer>' : ''}`
}

// Keep the skill visible even with a long stack of modifiers on a short screen.
// The full list is always available on click.
function fitBuffs(box) {
  const table = box.querySelector('.buff-table')
  if (!table || box.scrollHeight <= box.clientHeight) return
  const rows = table.querySelectorAll('.buff-list tr, .def-changes tr')
  if (!rows.length) return
  const more = document.createElement('div')
  more.className = 'buff-more'
  table.after(more)
  let hidden = 0
  while (hidden < rows.length && box.scrollHeight > box.clientHeight) {
    rows[hidden++].remove()
    more.textContent = '另有 ' + hidden + ' 项变化，点击查看全部'
  }
  if (hidden === rows.length) {
    table.remove()
    more.textContent = '点击查看 ' + hidden + ' 项属性变化'
  }
}

const gap = 16, margin = 12
function position(box, source) {
  const bounds = source.getBoundingClientRect()
  const { clientWidth: w, clientHeight: h } = document.documentElement
  const { offsetWidth: width, offsetHeight: height } = box
  const right = w - bounds.right
  const below = h - bounds.bottom
  let x = bounds.left + (bounds.width - width) / 2
  let y = bounds.top + (bounds.height - height) / 2
  // Prefer the outside of the arena when both sides fit, leaving both fighters visible.
  const room = width + gap + margin
  if (Math.max(bounds.left, right) >= room || Math.max(bounds.top, below) < height + gap + margin) {
    const outside = source.closest('[data-field]') && Math.min(bounds.left, right) >= room
    const useRight = outside ? right < bounds.left : right >= bounds.left
    x = useRight ? bounds.right + gap : bounds.left - width - gap
  } else y = below >= bounds.top ? bounds.bottom + gap : bounds.top - height - gap
  box.style.left = Math.round(Math.max(margin, Math.min(x, w - width - margin))) + 'px'
  box.style.top = Math.round(Math.max(margin, Math.min(y, h - height - margin))) + 'px'
}

export function installCardPreview(box, getState) {
  let source, timer
  function clear(scope) {
    if (!source || (scope && !scope.contains(source))) return false
    const visible = !box.hidden
    clearTimeout(timer)
    source.removeAttribute('aria-describedby')
    source = null
    box.hidden = true
    box.replaceChildren()
    return visible
  }
  function show() {
    if (!source?.isConnected || !source.matches(':hover, :focus-visible') || document.querySelector('dialog[open]'))
      return clear()
    const { cards, battle } = getState()
    const side = Number(source.closest('[data-field]')?.dataset.field)
    const field = battle?.sides.find((s) => s.id === side)?.field
    box.innerHTML = previewContent(cards, Number(source.dataset.card), field, source.dataset.do)
    box.style.setProperty('--accent', getComputedStyle(source).getPropertyValue('--tone') || 'var(--gold)')
    // A badge may sit under the deck. Anchor to its card and use the outside
    // lane when it is wide enough to keep the other fighter in view.
    const card = source.closest('.fighter')?.querySelector('.inplay .card')
    box.style.maxWidth = ''
    if (card) {
      const bounds = card.getBoundingClientRect()
      const space = Math.min(bounds.left, document.documentElement.clientWidth - bounds.right)
      const available = Math.floor(space - gap - margin)
      if (available >= 300) box.style.maxWidth = available + 'px'
    }
    box.hidden = false
    fitBuffs(box)
    position(box, card || source)
    source.setAttribute('aria-describedby', box.id)
  }
  function enter(e) {
    const keyboard = e.type === 'focusin'
    if (keyboard ? !e.target.matches(':focus-visible') : e.pointerType !== 'mouse' || e.buttons) return
    const target = e.target.closest('#layer [data-card], #root [data-card]')
    if (!target || target === source || target.dataset.do === 'zoom') return
    if (document.body.classList.contains('obscured') && !target.closest('#layer')) return
    clear()
    source = target
    timer = setTimeout(show, keyboard ? 60 : 170)
  }
  function leave(e) {
    if (source?.contains(e.target) && !source.contains(e.relatedTarget)) clear()
  }
  const dismiss = () => clear()
  document.addEventListener('pointerover', enter)
  document.addEventListener('pointerout', leave)
  document.addEventListener('focusin', enter)
  document.addEventListener('focusout', leave)
  document.addEventListener('pointerdown', dismiss, true)
  // Scrolling a new card into view can deliver a scroll event after pointerover.
  document.addEventListener('scroll', () => {
    if (!box.hidden) clear()
  }, true)
  window.addEventListener('resize', dismiss)
  window.addEventListener('blur', dismiss)
  return { clear }
}
