// Run against a local test server. The editor and mirror match use the real
// API. Only the repeatable two-copy decision below uses a fixed shuffle.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const base = process.env.ATHENS_BASE_URL || 'http://localhost:4173'
const click = (p, act, id, scope = '') =>
  p
    .locator(scope + ' [data-do="' + act + '"]' + (id == null ? '' : '[data-arg="' + id + '"]'))
    .first()
    .click()
async function shot(p, name) {
  if (!process.env.TRIAL_SCREENSHOTS) return
  await p.mouse.move(2, 2)
  await p.waitForTimeout(340)
  await p.screenshot({ path: join(process.env.TRIAL_SCREENSHOTS, name + '.png') })
}
async function practice(p) {
  const { lessons } = await import('../public/practice.js')
  await p.goto(base)
  await click(p, 'trial')
  await click(p, 'practice')
  await click(p, 'detail', 1)
  await click(p, 'close')
  for (const [i, lesson] of lessons.entries()) {
    const wrong = (lesson.correct + 1) % lesson.options.length
    assert.equal(await p.locator('.practice h3').innerText(), lesson.title)
    await click(p, 'answerLesson', wrong)
    assert.match(await p.locator('.practice [role=status]').innerText(), /再试一次/)
    await click(p, 'answerLesson', lesson.correct)
    assert.match(await p.locator('.practice [role=status]').innerText(), /答对了/)
    assert.ok(await p.locator('.practice').evaluate((x) => x.scrollWidth <= x.clientWidth + 1))
    if (i === 1) await shot(p, 'practice-' + p.viewportSize().width)
    if (i + 1 < lessons.length) await click(p, 'goLesson', i + 1)
  }
  await click(p, 'close')
  await p.waitForSelector('#trialRival')
  console.log('战术练习查牌、重试、解答和返回试炼', p.viewportSize().width)
}
async function workshop(p) {
  await p.goto(base)
  await click(p, 'trial')
  await click(p, 'trialHero', 2)
  const preset = await p.evaluate(async () => (await (await fetch('./catalog')).json()).quickDecks[2])
  await click(p, 'editDeck')
  await p.fill('#wsName', '四季改编')
  await click(p, 'wsList')
  await click(p, 'wsMinus', 81, '.ws-roster')
  await click(p, 'wsSave')
  const first = await p.inputValue('#trialDeck')
  assert.ok(first.startsWith('deck-'))
  await click(p, 'newDeck')
  await p.fill('#wsName', '双鹿 <试炼>')
  await p.fill('#wsSearch', '金鹿')
  await click(p, 'wsPlus', 52, '.ws-pool')
  await click(p, 'wsPlus', 52, '.ws-pool')
  await click(p, 'wsTab', 1)
  await click(p, 'wsSpirit', 106, '.ws-pool')
  await click(p, 'wsHand', 122, '.ws-pool')
  await click(p, 'wsTab', 2)
  await p.selectOption('#wsFilter', '黄金')
  await p.fill('#wsSearch', '林间渡口')
  await click(p, 'wsHex', 25, '.ws-pool')
  await click(p, 'wsList')
  assert.equal(await p.locator('.ws-roster .ws-step b').innerText(), '2')
  await click(p, 'wsSave')
  const second = await p.inputValue('#trialDeck')
  assert.notEqual(first, second)
  await p.reload()
  await click(p, 'trial')
  assert.equal(await p.inputValue('#trialDeck'), second)
  assert.equal(await p.locator('.quick-intro h2').innerText(), '双鹿 <试炼>')
  await click(p, 'editDeck')
  await click(p, 'wsCopy')
  await click(p, 'editDeck')
  await click(p, 'wsDelete')
  await click(p, 'confirmDelete')
  assert.equal(await p.locator('#trialDeck optgroup option').count(), 2)
  await p.selectOption('#trialDeck', second)
  await p.selectOption('#trialRival', first)
  await shot(p, 'saved')
  const opening = p.waitForResponse(
    (r) => r.url().endsWith('/api') && r.request().postDataJSON().route === 'create',
  )
  await click(p, 'quick')
  const { state } = await (await opening).json()
  assert.deepEqual(state.trialDecks[0].deck, [52, 52])
  assert.deepEqual(state.trialDecks[0].hand, [102, 122])
  assert.deepEqual(state.trialDecks[0].spirits, [106])
  assert.deepEqual(state.trialDecks[0].hex, [25])
  assert.equal(state.trialDecks[1].deck.filter((n) => n === 81).length, 3)
  assert.deepEqual(
    state.battle.sides.map((s) => s.deck),
    [3, preset.deck.length - 1 + preset.spirits.length],
  )
  for (const id of [0, 1]) {
    await p.locator('.identity[data-player="' + id + '"]').click()
    await click(p, 'quickInfo')
    assert.equal(await p.locator('.modalhead h2').innerText(), state.trialDecks[id].name)
    assert.ok(await p.locator('.modalbody').evaluate((el) => el.scrollWidth <= el.clientWidth))
    await click(p, 'close')
    await click(p, 'close')
  }
  console.log('改编、新建、保存、刷新、另存、删除和同契约者人机对战通过')
}
async function twins(p) {
  const { createGame, seatPlayer, action, view } = await import('../engine/game.mjs')
  const { duelWithDecks, decide } = await import('./duel.mjs')
  const g = createGame('123456', 'quick')
  seatPlayer(g, '守擂者', 3)
  action(g, 0, { type: 'start', fill: true, rival: 5 })
  g.players[0].bot = true
  g.players[1].bot = false
  const m = duelWithDecks(
    { deck: [68, 68, 68, 68], hex: [4, 71, 16, 66, 62], gold: 20 },
    { deck: [83, 52, 52, 16, 0], hex: [0] },
  )
  for (const move of [
    'flip',
    'stand',
    'flip',
    'attack',
    'flip',
    ['target', 0],
    'attack',
    'flip',
    'attack',
    'flip',
    ['target', 1],
    'attack',
    'flip',
  ])
    Array.isArray(move) ? decide(m, ...move) : decide(m, move)
  g.matches = [m]
  await p.addInitScript(() => (sessionStorage.athensRoom = JSON.stringify({ code: '123456', token: 'test' })))
  await p.route('**/api', async (route) => {
    const a = route.request().postDataJSON()
    if (a.route === 'action') {
      action(g, 1, a.move)
      g.version++
    }
    await route.fulfill({ json: { state: view(g, 1), live: '1', chat: [] } })
  })
  await p.goto(base)
  const choices = p.locator('.optioncards .mini')
  await choices.first().waitFor()
  assert.equal(await choices.count(), 2)
  assert.match(await choices.first().innerText(), /已用/)
  assert.match(await choices.last().innerText(), /未用/)
  assert.deepEqual(await p.locator('.optioncards .move-note').allTextContents(), ['同席余 1 张', '同席余 1 张'])
  await shot(p, 'copies-' + p.viewportSize().width)
  await click(p, 'zone', '1:bar')
  assert.equal(await p.locator('.seat-group .usage-marks .spent').count(), 1)
  assert.equal(await p.locator('.seat-group .usage-marks .available').count(), 1)
  await click(p, 'close')
  await p.locator('.optioncards [data-do=detail]').last().click()
  assert.match(await p.locator('.detail .usage-marks').innerText(), /未用/)
  await click(p, 'close')
  await choices.last().click()
  await click(p, 'option', 0, '.command:not(.extended)')
  await p.locator('.command [data-do=option], .pile.active').first().waitFor()
  await p.locator('.pile.active [data-do=reveal]').press('Enter')
  await p.locator('.optioncards .mini[data-card="83"]').waitFor()
  assert.equal(m.state.prompt.label, '选择回到牌顶的卡牌')
  console.log('双金鹿选中未用副本并再次发动', p.viewportSize().width)
}
;(async () => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  const errors = []
  try {
    for (const [run, width, height] of [
      [practice, 390, 844],
      [practice, 1366, 768],
      [workshop, 390, 844],
      [twins, 390, 844],
      [twins, 1366, 768],
    ]) {
      const p = await browser.newPage({ viewport: { width, height } })
      p.on('pageerror', (err) => errors.push(err.message))
      p.setDefaultTimeout(6000)
      try {
        await run(p)
      } catch (e) {
        await shot(p, 'failure')
        console.error(errors, (await p.locator('body').innerText()).slice(-460))
        throw e
      }
      await p.close()
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
