const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })
  const pageList = []
  let errors = []
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const wait = async (fn, ms = 8000) => {
    const stop = Date.now() + ms
    while (Date.now() < stop) {
      if (await fn()) return
      await sleep(40)
    }
    throw Error('Timeout ' + fn.toString())
  }
  const action = async (p, a) =>
    p
      .locator('[data-do="' + a + '"]')
      .first()
      .click({ timeout: 5000 })
  const state = async (p) =>
    p.evaluate(async () => {
      const rr = await fetch('/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: 'state', ...JSON.parse(sessionStorage.athensRoom) }),
      })
      return (await rr.json()).state
    })
  const all = async (cb) => Promise.all(pageList.map(cb))
  try {
    for (let i = 0; i < 6; i++) {
      const p = await b.newPage({
        viewport: i === 5 ? { width: 390, height: 844 } : { width: 1366, height: 768 },
        deviceScaleFactor: 1,
      })
      pageList.push(p)
      p.on('pageerror', (e) => errors.push(i + ': ' + e.stack))
      p.setDefaultTimeout(6500)
    }
    await all((p) => p.goto(process.env.ATHENS_BASE_URL || 'http://localhost:4173'))
    const host = pageList[0]
    await action(host, 'settings')
    assert.equal(await host.inputValue('#battleSpeed'), 'normal')
    await host.selectOption('#battleSpeed', 'slow')
    await host.reload()
    await action(host, 'settings')
    assert.equal(await host.inputValue('#battleSpeed'), 'slow')
    await action(host, 'close')
    await action(host, 'rules')
    await host.waitForSelector('.handbook')
    await action(host, 'close')
    // The atlas must also work from the home screen before a game exists.
    await action(host, 'atlas')
    const tooltip = host.locator('#cardPreview')
    await host.locator('#entries .card').first().hover()
    await tooltip.waitFor({ state: 'visible' })
    assert.match(await tooltip.innerText(), /斯巴达新兵/)
    await host.mouse.move(2, 2)
    await tooltip.waitFor({ state: 'hidden' })
    await host.locator('[data-do=page][data-arg="3"]').click()
    await host.locator('[data-do=heroInfo][data-arg="3"]').click()
    await host.locator('.detail [data-arg="战意"]').first().click()
    assert.equal(await host.locator('#term-title').innerText(), '战意')
    await action(host, 'dismissKeyword')
    await action(host, 'close')
    await action(host, 'close')
    const mobile = pageList[5]
    await action(mobile, 'settings')
    assert.equal(await mobile.inputValue('#battleSpeed'), 'normal')
    await mobile.selectOption('#battleSpeed', 'fast')
    await action(mobile, 'close')
    await action(mobile, 'trial')
    assert.equal(await mobile.locator('.trialheroes button').count(), 6)
    await mobile.selectOption('#trialRival', '1')
    await mobile.locator('[data-do=trialHero][data-arg="1"]').click()
    assert.equal(await mobile.inputValue('#trialRival'), '')
    assert.equal(await mobile.locator('.quick-intro h2').innerText(), '深海逆流')
    await mobile.selectOption('#trialRival', '0')
    await action(mobile, 'quickInfo')
    assert.equal(await mobile.locator('.quick-list .card').count(), 16)
    await mobile.locator('.quick-list .perk').first().click()
    assert.equal(await mobile.locator('.modalhead h2').innerText(), '潮汐蓄水')
    await action(mobile, 'close')
    await action(mobile, 'close')
    assert.equal(await mobile.inputValue('#trialRival'), '0')
    await action(mobile, 'close')
    await action(host, 'create')
    await host.waitForSelector('.lobby')
    const { code } = await state(host)
    console.log('房间', code)
    await all(async (p, i) => {
      if (!i) return
      await action(p, 'join')
      await p.fill('#code', code)
      await action(p, 'connect')
      await p.waitForSelector('.lobby')
      await action(p, 'ready')
    })
    // The host's initial one-person lobby also has an enabled start button.
    await host.locator('.lobby [data-do=copy]').filter({ hasText: '6/6' }).waitFor()
    await host.waitForSelector('[data-do=start]:enabled')
    assert.equal((await state(host)).players.length, 6)
    await action(host, 'start')
    await all(async (p, i) => {
      await p.waitForSelector('.oracle-card')
      const { me } = await state(p)
      assert.equal(me.options.length, 3)
      const term = p.locator('.oracle-card [data-do=keyword]').first()
      if (await term.count()) {
        await term.click()
        await p.waitForSelector('#keywordDialog[open]')
        await action(p, 'dismissKeyword')
        assert.deepEqual((await state(p)).me.options, me.options)
      }
      if (!i) {
        await action(p, 'redraft')
        await wait(async () => (await state(p)).me.reroll < me.reroll)
      }
      if (i === 5) await p.locator('.oracle-card').first().click({ position: { x: 40, y: 40 } })
      else await action(p, 'draft')
      await wait(async () => ['pack', 'market'].includes((await state(p))?.me.stage))
      if ((await state(p)).me.reward?.length) await action(p, 'reward')
      await p.waitForSelector('.pack')
      assert.deepEqual((await state(p)).me.pack, [null, null, null, null, null])
      if (!i) {
        await p.locator('[data-do=unseal]').first().hover()
        await sleep(300)
        assert.ok(await tooltip.isHidden())
        assert.deepEqual((await state(p)).me.pack, [null, null, null, null, null])
      }
      for (let j = 0; j < 5; j++) {
        await action(p, 'unseal')
        await wait(async () => (await p.locator('[data-do=unseal]').count()) === 4 - j)
      }
      await action(p, 'skip')
      await action(p, 'take')
      await p.waitForSelector('.market')
      if (!i) {
        const item = p.locator('.shelf .card').first()
        await item.hover()
        await tooltip.waitFor({ state: 'visible' })
        const name = await tooltip.locator('h3').innerText()
        await item.click()
        await tooltip.waitFor({ state: 'hidden' })
        assert.equal(await p.locator('.detail h2').innerText(), name)
        await action(p, 'close')
      }
      if (i === 5) await p.screenshot({ path: require('node:os').tmpdir() + '/athens-mobileshop.jpg' })
      for (let j = 0; j < 5; j++) {
        const { me, minimum } = await state(p)
        if (me.deck.length >= minimum || me.patience) break
        const opt = me.shop.findIndex((x) => x && x.price <= me.gold)
        if (opt < 0) break
        await p.locator('[data-do=buy][data-arg="' + opt + '"]').click()
        await wait(async () => (await state(p)).me.deck.length !== me.deck.length)
      }
      if (await p.locator('[data-do=ready]:enabled').count()) await action(p, 'ready')
      else {
        await action(p, 'loanInfo')
        await action(p, 'borrow')
      }
    })
    await all((p) => p.waitForSelector('.battle'))
    const states = await all(state)
    assert.equal(new Set(states.map((x) => x.me.hero)).size, 6)
    assert.equal(states.filter((x) => x.battle.prompt.kind !== 'wait').length, 3)
    console.log(
      '三桌对战',
      states[0].pairs,
      '各自操作',
      states.map((s) => s.battle.prompt.kind),
    )
    const first = states.findIndex((s) => s.battle.prompt.kind !== 'wait')
    const reload = pageList[first]
    await reload.reload()
    await reload.waitForSelector('.battle')
    const before = await state(reload)
    assert.equal(before.me.id, states[first].me.id)
    assert.equal(before.battle.step, states[first].battle.step)
    console.log('重连成功')
    let steps = 0,
      paused = false,
      atlas = false,
      shot = false
    const respond = async (p, i) => {
      let seq = -1
      for (let j = 0; j < 1200; j++) {
        const g = await state(p),
          pr = g.battle.prompt
        if (g.phase === 'result' || g.battle.winner !== null) return
        if (pr.kind === 'wait' || seq === g.battle.step) {
          await sleep(180)
          continue
        }
        if (!paused && pr.kind === 'flip') {
          paused = true
          await sleep(1500)
          assert.equal((await state(p)).battle.step, g.battle.step)
          console.log('翻牌决策在等待后仍未推进')
        }
        if (!atlas && g.battle.sides.some((s) => s.field)) {
          atlas = true
          await action(p, 'atlas')
          await p.fill('#search', '天穹之王·宙斯')
          await p.waitForSelector('#entries .card')
          await p.locator('#entries .card').first().click()
          await p.waitForSelector('.detail')
          await p.locator('.detail [data-arg="穿透"]').first().click()
          await p.waitForSelector('#keywordDialog[open]')
          assert.match(await p.locator('#term-text').innerText(), /溢出/)
          await p.locator('#term-text [data-arg="溢出伤害"]').click()
          assert.equal(await p.locator('#term-title').innerText(), '溢出')
          await p.locator('#keywordDialog .term-back').click()
          assert.equal(await p.locator('#term-title').innerText(), '穿透')
          await p.keyboard.press('Escape')
          await p.waitForSelector('#keywordDialog', { state: 'hidden' })
          assert.match(await p.locator('.detail h2').innerText(), /宙斯/)
          await action(p, 'close')
          assert.equal(await p.inputValue('#search'), '天穹之王·宙斯')
          await action(p, 'close')
          assert.equal((await state(p)).battle.step, g.battle.step)
          console.log('局内图鉴查询穿透，卡牌、搜索条件与战斗进度均保留')
        }
        await wait(async () => (await p.locator('.command h3').first().textContent()).includes(pr.label))
        if (!shot && i !== 5 && pr.kind === 'attack') {
          shot = true
          const active = p.locator('.fighter.own .inplay .card')
          await active.hover()
          await p.waitForSelector('#cardPreview:not([hidden])')
          const field = g.battle.sides.find((s) => s.id === g.me.id).field
          assert.deepEqual(await p.locator('#cardPreview .preview-values:first-child b').allTextContents(),
            [String(field.atk), Math.max(0, field.def) + '/' + field.max])
          const changes = field.buffs.length + field.defChanges.length
          assert.equal(await p.locator('.fighter.own .buff-badge').count(), Number(changes > 0))
          if (changes) assert.match(await p.locator('#cardPreview').innerText(), /属性来源|项属性变化/)
          assert.equal((await state(p)).battle.step, g.battle.step)
          await active.click()
          await p.waitForSelector('.livecard')
          assert.ok((await p.locator('.livecard').first().textContent()).includes('场上属性'))
          if (changes) {
            const live = p.locator('.livecard').first()
            assert.equal(await live.locator('.buff-list tr, .def-changes tr').count(), changes)
            assert.deepEqual(await live.locator('.buff-table tfoot td').allTextContents(),
              [String(field.atk), String(Math.max(0, field.def))])
          }
          await action(p, 'close')
          console.log('场上实时属性已显示')
          await sleep(2000)
          await p.screenshot({ path: require('node:os').tmpdir() + '/athens-duel.jpg' })
        }
        const key = { order: 'sorted', allocate: 'allocate' }[pr.kind] || 'option'
        seq = g.battle.step
        await p
          .locator('.command [data-do="' + key + '"]')
          .first()
          .evaluate((el) => el.click())
        await sleep(55)
        steps++
        if ((await state(p)).battle.step === seq) seq--
      }
      throw Error('no progress ' + i)
    }
    await all(respond)
    await all((p) => p.waitForSelector('.results'))
    console.log('第一战完成', steps, '次操作', (await state(host)).tables)
    await all((p) => action(p, 'next'))
    await all((p) => p.waitForSelector('.market'))
    assert.equal((await state(host)).sub, 2)
    console.log('中场整备成功', errors)
    assert.equal(errors.length, 0)
  } catch (e) {
    console.error(e, errors)
    await all(async (p, i) => {
      console.log(i, (await p.locator('body').innerText()).slice(-430))
      await p.screenshot({ path: require('node:os').tmpdir() + '/athens-error' + i + '.jpg' })
    })
    process.exitCode = 1
  } finally {
    await b.close()
  }
})()
