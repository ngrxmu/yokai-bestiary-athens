import { createRequire } from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { example } from './examples.mjs'
import { start } from './scout.mjs'
import { action, view, tick, createGame, seatPlayer } from '../../engine/game.mjs'
import { botChoice } from '../../engine/battle.mjs'
import { cards, hex } from '../../engine/catalog.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [mode, ...args] = process.argv.slice(2)
const url = process.env.BASE || 'http://localhost:4174'
let seed = 52106542
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--hide-scrollbars'],
})
let page,
  cdp,
  g,
  folder,
  t = 0,
  c = 0,
  clicks = [],
  error
// A local replay host. Only game.mjs actions and tick can change a match.
// Use the real client, with a hook for seeking and stepping bot responses.
const resp = () => ({ state: structuredClone(view(g, 0)), live: '', chat: [], token: 'local-replay' })
async function init(label, game, speed = 'normal') {
  if (page) await page.close()
  g = game
  t = c = 0
  clicks = []
  error = null
  folder = 'work/hi/' + label
  fs.mkdirSync(folder, { recursive: true })
  page = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 })
  cdp = await page.context().newCDPSession(page)
  await page.route('**/app.js', async (r) => {
    const a = await r.fetch()
    await r.fulfill({
      response: a,
      body:
        (await a.text()) +
        '\nwindow.replayUI={update,click,get busy(){return busy},get ready(){return !!catalog}}',
    })
  })
  await page.route('**/api', async (r) => {
    try {
      const data = r.request().postDataJSON()
      if (data.route === 'state') return await r.fulfill({ json: { same: true } })
      if (data.route !== 'action') throw Error(data.route)
      action(g, 0, data.move)
      g.version++
      await r.fulfill({ json: resp() })
    } catch (e) {
      error = e
      await r.fulfill({ json: { error: e.message } })
    }
  })
  await page.addInitScript(
    ({ speed }) => {
      localStorage.athensSettings = JSON.stringify({ sound: false, music: false, battleSpeed: speed })
      localStorage.athensProfile = JSON.stringify({ name: '逐星者', avatar: 122, hero: 0 })
      let seed = 123
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      const seen = new WeakMap()
      window.pose = (now) => {
        document.body.offsetHeight
        for (const a of document.getAnimations()) {
          const end = a.effect?.getComputedTiming().endTime
          if (!end || a.playState === 'finished') continue
          if (!seen.has(a)) {
            a.pause()
            seen.set(a, now)
          }
          let at = now - seen.get(a)
          a.currentTime = Math.min(at, end)
          if (at >= end)
            try {
              a.finish()
            } catch {}
        }
      }
    },
    { speed },
  )
  page.on('pageerror', (e) => {
    error = e
  })
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.replayUI?.ready)
  await page.evaluate(async () => {
    await Promise.all(
      Array.from({ length: 128 }, (_, i) => {
        const el = new Image()
        el.src = '/art/card-' + i + '.webp'
        return el.decode()
      }),
    )
    await document.fonts.ready
  })
  if (g) await show()
  await page.clock.install({ time: new Date(2026, 11, 16, 19, 30) })
  await page.clock.pauseAt(new Date(2026, 11, 16, 19, 30, 1))
  await pose()
  await page.clock.runFor(1000)
  t = 1000
  await pose()
  await page.evaluate(() => document.fonts.ready)
}
const pose = () => page.evaluate((n) => window.pose(n), t)
const show = () => page.evaluate((r) => window.replayUI.update(r), resp())
async function hit(act, n) {
  let pos = await page.evaluate(
    async ([a, n]) => {
      const q = '[data-do="' + a + '"]' + (n === undefined || n === null ? '' : '[data-arg="' + n + '"]')
      const b = document.querySelector(q)
      if (!b || b.disabled) throw Error(q + document.body.innerText.slice(-380))
      const { x, y, width: w, height: h } = b.getBoundingClientRect()
      b.click()
      return [x + w / 2, y + h / 2, w, h].map((i) => Math.round((i * 4) / 3))
    },
    [act, n],
  )
  for (let i = 0; i < 250 && (await page.evaluate(() => window.replayUI.busy)); i++)
    await new Promise((resolve) => setTimeout(resolve, 5))
  if (error) throw error
  clicks.push([c, act, n, ...pos])
}
async function snap(name) {
  const p = await cdp.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality: 94,
    optimizeForSpeed: true,
    clip: { x: 0, y: 0, width: 1440, height: 810, scale: 2 },
  })
  fs.writeFileSync(folder + '/' + name + '.jpg', Buffer.from(p.data, 'base64'))
}
async function frames(n) {
  await pose()
  await page.evaluate(() =>
    Promise.all([...document.images].filter((i) => !i.complete).map((i) => i.decode().catch(() => {}))),
  )
  for (let k = 0; k < n; k++) {
    if (error) throw error
    await snap(c++)
    const end = 1000 + Math.round((c * 1000) / 30)
    await page.clock.runFor(end - t)
    t = end
    await pose()
  }
  fs.writeFileSync(folder + '/clicks.json', JSON.stringify(clicks))
}
function advance() {
  const m = g.matches[0],
    p = m.state.prompt
  if (p.actor !== 0) tick(g)
  else action(g, 0, { type: 'move', step: m.moves.length, value: botChoice(p, m.state) })
  g.version++
}
async function duel(name, h, r, s, first, seconds, speed = 'normal') {
  g = start(h, r, s)
  while (g.matches[0].moves.length < first) advance()
  await init(name, g, speed)
  for (let i = 0; i < seconds.length; i++) {
    const m = g.matches[0],
      p = m.state.prompt
    console.log(name, c, m.moves.length, p?.actor, p?.kind, p?.label, p?.options)
    if (i) {
      if (p.actor === 0) {
        let v = botChoice(p, m.state)
        if (p.kind === 'order') {
          for (const x of v.order) await hit('order', x)
          await hit('sorted')
        } else if (p.kind === 'flip') await hit('reveal')
        else await hit('option', v)
      } else {
        advance()
        await show()
      }
      if (m.moves.length !== first + i) throw Error('Step not confirmed ' + m.moves.length)
    }
    await frames(Math.round(seconds[i] * 30))
  }
  console.log(name, 'done', c, clicks)
}
async function rotation() {
  await init('tide', example('tide'), 'fast')
  const m = g.matches[0]
  await frames(27)
  for (const [kind, duration] of [
    ['flip', 82],
    ['attack', 59],
    ['flip', 80],
    ['attack', 72],
    ['flip', 91],
    ['attack', 54],
    ['target', 54],
    ['flip', 47],
    ['stand', 65],
  ]) {
    const p = m.state.prompt
    assert.equal(p.kind, kind)
    console.log(c, p.kind, p.actor, p.label)
    if (p.actor === 0) {
      if (kind === 'flip') await hit('reveal')
      else await hit('option', 0)
    } else {
      advance()
      await show()
    }
    if (m.moves.length === 12) {
      const [q, s] = m.state.sides
      assert.deepEqual([s.field.n, s.field.atk, s.field.def, q.field.def], [33, 9, 11, 4])
    }
    if (kind === 'target') assert.equal(m.state.overflow, 5)
    await frames(duration)
  }
  console.log('tide', c, clicks)
}
// Each step below is a real UI input followed by a hold in 30 fps ticks.
// Opening a zone is informational and must not submit a battle move.
async function chain(name) {
  await init(name, example(name === 'merge' ? 'crypt' : name), 'fast')
  const match = g.matches[0]
  const side = () => match.state.sides[1]
  const report = []
  const cardsIn = (pile) => pile.map((o) => o.n)
  function record(kind, value) {
    const s = side()
    const f = s.field
    const q = match.state.sides[0]
    report.push({
      frame: c,
      kind,
      value,
      step: match.moves.length,
      field: f && [f.n, f.atk, f.def],
      deck: cardsIn(s.deck),
      bar: cardsIn(s.bar),
      exit: cardsIn(s.exit),
      hand: cardsIn(s.hand),
      spent: cardsIn(s.spent),
      removed: cardsIn(s.removed),
      slots: s.slots,
      limit: s.limit,
      dark: s.dark,
      guard: q.field?.def,
      enemy: q.bar.map((x) => [x.n, !!x.stone]),
    })
    console.log(name, c, kind, value, report.at(-1).field, q.field?.def, match.state.prompt?.kind)
  }
  function checkField(n, a, d) {
    const f = side().field
    assert.deepEqual([f.n, f.atk, f.def], [n, a, d])
  }
  async function choose(kind, value, duration) {
    const p = match.state.prompt
    assert.equal(p.kind, kind)
    assert.equal(p.actor, 0)
    const prev = match.moves.length
    if (kind === 'flip') await hit('reveal')
    else await hit('option', value)
    assert.equal(match.moves.length, prev + 1)
    record(kind, value)
    await frames(duration)
  }
  async function zone(z, duration, id = 0) {
    const prev = match.moves.length
    await hit('zone', id + ':' + z)
    record('zone', z)
    await frames(duration)
    await hit('close')
    await frames(12)
    assert.equal(match.moves.length, prev)
  }
  const flip = (duration) => choose('flip', 0, duration)
  const attack = (duration) => choose('attack', 0, duration)
  const target = (i, duration) => choose('target', i, duration)
  record('start', 0)
  if (name === 'forge') {
    await frames(28)
    await flip(78)
    assert.equal(side().hand[0].n, 105)
    await choose('equip', 0, 64)
    checkField(39, 7, 2)
    await attack(57)
    assert.equal(side().spent[0].n, 105)
    await zone('hand', 58)
    await frames(43)
    await target(0, 48)
    await flip(67)
    checkField(105, 7, 4)
    await attack(51)
    assert.equal(side().hand[0].n, 105)
    await zone('hand', 46)
    await flip(80)
    checkField(41, 10, 5)
    assert.equal(side().deck[0].n, 105)
    await attack(58)
    await flip(69)
    checkField(105, 9, 6)
    await attack(64)
    assert.equal(match.state.sides[0].field, null)
  }
  if (name === 'forest') {
    assert.equal(side().slots, 2)
    assert.deepEqual(cardsIn(side().exit), [0, 54])
    await frames(16)
    await zone('exit', 56)
    await zone('bar', 67)
    await frames(25)
    await flip(81)
    await target(3, 69)
    assert.equal(side().deck[0].n, 0)
    await target(0, 48)
    assert.deepEqual(cardsIn(side().deck).slice(0, 2), [54, 0])
    await attack(49)
    await flip(80)
    checkField(54, 10, 8)
    await attack(48)
    await flip(76)
    checkField(0, 5, 5)
  }
  if (name === 'swap') {
    assert.equal(side().slots, 2)
    await frames(15)
    await zone('bar', 80)
    await frames(22)
    await flip(85)
    await target(5, 81)
    checkField(68, 7, 15)
    assert.equal(side().slots, 3)
    await attack(73)
    assert.equal(match.state.sides[0].bar[0].stone, true)
    await zone('bar', 75, 1)
  }
  if (name === 'crypt' || name === 'merge') {
    assert.deepEqual([side().dark, side().limit], [9, 4])
    await frames(24)
    await zone('exit', 69)
    await frames(59)
    if (name === 'merge') {
      await choose('choose', 1, 51)
      await flip(65)
      checkField(81, 7, 3)
      assert.equal(side().removed.length, 2)
      await zone('exit', 67)
    } else {
      await choose('choose', 0, 34)
      await flip(80)
      await target(0, 33)
      await target(0, 33)
      await target(0, 63)
      checkField(87, 8, 7)
      assert.deepEqual(cardsIn(side().deck).slice(0, 3), [81, 82, 81])
    }
    assert.deepEqual([side().dark, side().limit], [6, 5])
    assert.ok(side().field.pierce)
    await attack(66)
  }
  fs.writeFileSync('work/' + name + '-actions.json', JSON.stringify(report, null, 2))
}

async function league() {
  const game = createGame('121314', 'solo')
  seatPlayer(game, '逐星者', 0)
  action(game, 0, { type: 'start', fill: true })
  await init('league', game)
  let p = g.players[0]
  console.log(p.options.map((i) => hex[i].name))
  await frames(96)
  await hit('draft', p.options[1])
  await frames(28)
  for (let i = 0; i < 6; i++) {
    await hit('unseal', i)
    await frames(i === 5 ? 52 : 13)
  }
  for (const i of [0, 4]) {
    await hit('skip', i)
    await frames(16)
  }
  await hit('take')
  await frames(70)
  let shop = () =>
    console.log(
      c,
      p.gold,
      p.shop.map((x) => x && cards[x.n].name),
    )
  shop()
  await hit('lock', 2)
  await frames(46)
  for (let i = 0; i < 2; i++) {
    await hit('refresh')
    await frames(43)
    shop()
  }
  for (const i of [2, 0, 4]) {
    await hit('buy', i)
    await frames(i === 4 ? 84 : 29)
  }
  console.log(c, clicks)
}
async function menus() {
  await init('menus', null)
  await frames(50)
  await hit('trial')
  await frames(55)
  for (const h of [5, 3, 2, 1, 0]) {
    await hit('trialHero', h)
    await frames(h === 0 ? 80 : 32)
  }
  await hit('quickInfo')
  await frames(90)
  console.log(c, clicks)
}
try {
  if (['forge', 'forest', 'swap', 'crypt', 'merge'].includes(mode)) await chain(mode)
  if (mode === 'tide') await rotation()
  if (mode === 'test') await duel('test', 0, 1, 267, 113, [0.1, 1.7, 0.9])
  if (mode === 'end')
    await duel(
      'end',
      0,
      1,
      267,
      112,
      [1.6, 2.1, 5.6, 6, 3, 1.6, 2.2, 1.7, 0.5, 0.7, 0.4, 0.4, 4.1, 2.6, 2.6, 5.2],
    )
  if (mode === 'rush') await duel('rush', 0, 1, 267, 108, [0.75, 1.45, 1.45, 1.48, 1.74])
  if (mode === 'first') await duel('first', 0, 1, 267, 0, [1.25, 0.8, 1.55, 1.4, 1.8, 1.2])
  if (mode === 'kronos')
    await duel('kronos', 0, 1, 267, 16, [1.9, 1.8, 1.5, 2.45, 2.0, 2.5, 1.5, 1.3, 2, 2.2], 'fast')
  if (mode === 'league') await league()
  if (mode === 'menus') await menus()
  if (mode === 'custom')
    await duel(args[0], ...args.slice(1, 5).map(Number), args[5].split(',').map(Number), args[6] || 'normal')
} finally {
  await browser.close()
}
