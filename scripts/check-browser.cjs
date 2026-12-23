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
      const rr = await fetch('./api', {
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
    assert.match(await host.locator('#layer .modalbody').innerText(), /诸神轮转版\s+v5\.0\.0\s*$/)
    assert.equal(await host.inputValue('#battleSpeed'), 'normal')
    await host.selectOption('#battleSpeed', 'slow')
    await host.reload()
    await action(host, 'settings')
    assert.equal(await host.inputValue('#battleSpeed'), 'slow')
    await action(host, 'close')
    await action(host, 'rules')
    await host.waitForSelector('.handbook')
    const chapter = async (page, title) => {
      await page.locator('.handbook aside [data-do=chapter]').filter({ hasText: title }).click()
      return page.locator('.handbook article').innerText()
    }
    assert.match(await chapter(host, '第二章'), /克拉肯[\s\S]*6\/9[\s\S]*日神战车/)
    assert.match(await chapter(host, '第四章'), /本人翻牌与换防[\s\S]*牌库仅在需要翻牌/)
    assert.match(await chapter(host, '第五章'), /SSR 天命保底/)
    assert.match(await chapter(host, '附录 C'), /幻影双生镜/)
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
    await host.locator('.detail [data-arg="换防"]').first().click()
    assert.equal(await host.locator('#term-title').innerText(), '换防')
    await action(host, 'dismissKeyword')
    await action(host, 'close')
    await action(host, 'close')
    const mobile = pageList[5]
    if (await host.evaluate(async () => (await (await fetch('./catalog')).json()).tutorial)) {
      for (const p of [host, mobile]) {
        assert.ok(
          await p.evaluate(
            () =>
              document.querySelector('.library').getBoundingClientRect().right <
              document.querySelector('.collection').getBoundingClientRect().left,
          ),
        )
        await action(p, 'tutorial')
        const film = p.locator('.cinema video')
        await wait(() => film.evaluate((v) => v.currentTime > 0 && !v.paused))
        const duration = await film.evaluate((v) => v.duration)
        const qa = require('../tutorial/qa.json')
        assert.ok(Math.abs(duration - qa.duration) < 0.2)
        const chapters = p.locator('[data-do=seekTutorial]')
        assert.equal(await chapters.count(), 7)
        for (const j of [1, 2, 3, 4, 5, 6, 0]) {
          const tab = chapters.nth(j)
          const time = Number(await tab.getAttribute('data-arg'))
          assert.equal(time, qa.chapters[j].time)
          assert.equal(await tab.innerText(), qa.chapters[j].title)
          assert.ok(time >= 0 && time < duration)
          await tab.click()
          await wait(() =>
            film.evaluate((v, t) => Math.abs(v.currentTime - t) < 1 && !v.seeking && v.readyState >= 2, time),
          )
        }
        const topics = p.locator('#tutorialTopic')
        const items = qa.chapters.flatMap((c) => c.items)
        assert.deepEqual(
          await topics.locator('optgroup option').evaluateAll((opts) => opts.map((o) => [Number(o.value), o.text])),
          items,
        )
        const [when, label] = items.find(([, term]) => term === '穿透与溢出')
        await topics.selectOption({ label })
        await wait(() => film.evaluate((v, t) => Math.abs(v.currentTime - t) < 1 && !v.seeking, when))
        assert.equal(await topics.inputValue(), '')
        if (p === mobile) {
          const portrait = p.viewportSize()
          await p.setViewportSize({ width: portrait.height, height: portrait.width })
          await wait(() => topics.evaluate((select) => {
            const rect = select.getBoundingClientRect()
            const player = document.querySelector('.cinema video').getBoundingClientRect()
            return rect.top >= player.top && rect.bottom <= player.bottom && rect.left >= player.right
          }))
          await p.setViewportSize(portrait)
        }
        await p.keyboard.press('Escape')
        assert.equal(await p.locator('video').count(), 0)
      }
      console.log('桌面与手机均可播放教程、跳转章节和词条并关闭播放器')
    }
    await action(mobile, 'settings')
    assert.equal(await mobile.inputValue('#battleSpeed'), 'normal')
    await mobile.selectOption('#battleSpeed', 'fast')
    await action(mobile, 'close')
    await action(mobile, 'trial')
    assert.equal(await mobile.locator('.trialheroes button').count(), 6)
    const { quickDecks, heroes } = await mobile.evaluate(async () => {
      const { quickDecks, heroes } = await (await fetch('./catalog')).json()
      return { quickDecks, heroes }
    })
    for (const [i, build] of quickDecks.entries()) {
      await mobile.locator(`[data-do=trialHero][data-arg="${i}"]`).click()
      const fan = await mobile.locator('.quick-cards .card').evaluateAll((a) => a.map((e) => +e.dataset.card))
      assert.deepEqual(fan, [1, 0, 2].map((j) => build.preview[j]))
      const practice = mobile.locator('#trialRival option').filter({ hasText: '推荐练习' })
      assert.equal(await practice.count(), 1)
      assert.notEqual(await practice.getAttribute('value'), String(i))
      await action(mobile, 'quickInfo')
      const list = mobile.locator('.quick-list')
      const size = build.deck.length + build.spirits.length
      assert.ok((await list.locator('.quick-stats').innerText()).includes(`牌库 ${size} 张`))
      assert.ok(await list.evaluate((el) => el.scrollWidth <= el.clientWidth))
      const ids = (selector) =>
        list.locator(selector + ' .quick-entry').evaluateAll((items) =>
          items.flatMap((item) => {
            const badge = item.querySelector('b')
            const count = badge ? Number(badge.textContent.slice(1)) : 1
            return Array(count).fill(Number(item.dataset.card))
          }),
        )
      assert.deepEqual(await ids('.quick-groups'), build.deck)
      assert.deepEqual(await ids('.quick-kit > :first-child'), build.spirits)
      const hand = build.spirits.includes(heroes[i].relic) ? build.hand : [heroes[i].relic, ...build.hand]
      assert.deepEqual(await ids('.quick-kit > :last-child'), hand)
      if (i === 2) {
        const bones = list.locator('[data-card="81"]')
        assert.equal(await bones.count(), 1)
        assert.equal(await bones.locator('b').innerText(), '×4')
        await bones.click()
        assert.equal(await mobile.locator('.detail h2').innerText(), '冥界骸骨兵')
        await action(mobile, 'close')
      }
      await action(mobile, 'close')
    }
    console.log('手机上六套预组、同名牌张数、器灵和起手神器均与开战配置一致')
    await mobile.selectOption('#trialRival', '1')
    await mobile.locator('[data-do=trialHero][data-arg="1"]').click()
    assert.equal(await mobile.inputValue('#trialRival'), '')
    assert.equal(await mobile.locator('.quick-intro h2').innerText(), '深海逆流')
    await mobile.selectOption('#trialRival', '0')
    await action(mobile, 'quickInfo')
    assert.equal(await mobile.locator('.quick-list .perk').count(), 0)
    await action(mobile, 'close')
    assert.equal(await mobile.inputValue('#trialRival'), '0')
    await action(mobile, 'close')
    const trial = await b.newPage({ viewport: mobile.viewportSize() })
    trial.on('pageerror', (e) => errors.push('trial ' + e.stack))
    trial.setDefaultTimeout(6500)
    await trial.goto(mobile.url())
    await action(trial, 'trial')
    await trial.locator('[data-do=trialHero][data-arg="5"]').click()
    await trial.selectOption('#trialRival', '2')
    await action(trial, 'quick')
    await trial.waitForSelector('.quick-duel')
    const opening = await state(trial)
    assert.deepEqual(
      opening.battle.sides.map((s) => s.deck),
      [5, 2].map((i) => quickDecks[i].deck.length + quickDecks[i].spirits.length),
    )
    assert.deepEqual(opening.me.deck, quickDecks[5].deck)
    for (const i of [5, 2]) {
      await trial.locator(`.identity[data-arg="${i}"]`).click()
      await action(trial, 'quickInfo')
      assert.equal(await trial.locator('.modalhead h2').innerText(), quickDecks[i].name)
      await action(trial, 'close')
      await action(trial, 'close')
    }
    assert.equal((await state(trial)).battle.step, opening.battle.step)
    assert.equal(opening.battle.prompt.kind, 'roll')
    await trial.locator('.auto-control').click()
    await wait(async () => (await state(trial)).battle.step > opening.battle.step)
    await trial.locator('.auto-control').click()
    assert.equal(await trial.locator('.auto-control').getAttribute('aria-pressed'), 'false')
    await trial.close()
    console.log('查阅双方预组不推进战斗，手动开启自动推进后掷骰')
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
      if (i === 5)
        await p
          .locator('.oracle-card')
          .first()
          .click({ position: { x: 40, y: 40 } })
      else await p.locator('[data-do=draft]:not([data-arg="12"])').first().click()
      await wait(async () => ['pack', 'market'].includes((await state(p))?.me.stage))
      if ((await state(p)).me.reward?.length) await action(p, 'reward')
      await p.waitForSelector('.pack')
      assert.deepEqual((await state(p)).me.pack, Array(6).fill(null))
      if (!i) {
        await p.locator('[data-do=unseal]').first().hover()
        await sleep(300)
        assert.ok(await tooltip.isHidden())
        assert.deepEqual((await state(p)).me.pack, Array(6).fill(null))
      }
      for (let j = 0; j < 6; j++) {
        await action(p, 'unseal')
        await wait(async () => (await p.locator('[data-do=unseal]').count()) === 5 - j)
      }
      await action(p, 'skip')
      assert.ok(await p.locator('[data-do=take]').isDisabled())
      await p.locator('.packitem:nth-child(4) .card').click()
      await action(p, 'take')
      await p.waitForSelector('.selection')
      await action(p, 'reward')
      await p.waitForSelector('.market')
      if (!i || i === 5) {
        const { me } = await state(p)
        assert.ok(await p.locator('.shelf .slot').evaluateAll((slots) => slots.length && slots.every((slot) => {
          const label = slot.querySelector('.slot-note').getBoundingClientRect()
          return label.top >= slot.querySelector('.card').getBoundingClientRect().bottom - 1 &&
            label.bottom <= slot.querySelector('.buy').getBoundingClientRect().top + 1
        })))
        await action(p, 'roster')
        assert.match(await p.locator('.roster-review').innerText(), /同名统计/)
        await action(p, 'close')
        await action(p, 'groupDeck')
        const cards = await p.locator('.deckline [data-do=manage]').evaluateAll((nodes) =>
          nodes.map((x) => [Number(x.dataset.arg), Number(x.dataset.card)]))
        assert.deepEqual(cards.sort((a, b) => a[0] - b[0]), me.deck.map((n, j) => [j, n]))
        await action(p, 'groupDeck')
      }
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
      // There is no minimum deck size. Keep the host's coins for
      // the mid-round shop while still exercising a normal ready action.
      assert.equal(await p.locator('[data-do=lock], [data-do=vault], [data-do=focus]').count(), 0)
      const prep = await state(p)
      assert.equal(prep.candidates.length, 5)
      assert.deepEqual(prep.pairs, [])
      if (await p.locator('[data-do=ready]:enabled').count()) await action(p, 'ready')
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
          assert.deepEqual(await p.locator('#cardPreview .preview-values:first-child b').allTextContents(), [
            String(field.atk),
            Math.max(0, field.def) + '/' + field.max,
          ])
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
            assert.deepEqual(await live.locator('.buff-table tfoot td').allTextContents(), [
              String(field.atk),
              String(Math.max(0, field.def)),
            ])
          }
          await action(p, 'close')
          console.log('场上实时属性已显示')
          await sleep(2000)
          await p.screenshot({ path: require('node:os').tmpdir() + '/athens-duel.jpg' })
        }
        const key = pr.kind === 'order' ? 'sorted' : 'option'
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
    const verdict = async (p) => {
      const message = p.locator('.battle .verdict .outcome')
      await message.waitFor({ timeout: 180000 })
      assert.equal(await p.locator('.results').count(), 0)
      const { me, battle } = await state(p)
      assert.equal(battle.prompt, null)
      assert.ok(battle.reasonDetail)
      const expected = (me.id === battle.winner ? '对方' : '我方') + battle.reasonDetail + '。'
      assert.equal(await message.innerText(), expected)
      await p.waitForSelector('.results', { timeout: 180000 })
      assert.equal(await p.locator('.results .outcome').innerText(), expected)
      assert.ok(await p.locator('.results .battle-recap').isVisible())
    }
    await Promise.all([all(respond), all(verdict)])
    console.log('第一战完成', steps, '次操作', (await state(host)).tables)
    const ended = await all(state)
    await all((p) => action(p, 'next'))
    await all((p) => p.waitForSelector('.market'))
    const funds = (p) => [p.gold, p.tickets]
    await all(async (p, i) => {
      const { me, sub } = await state(p)
      const before = ended[i].me
      assert.equal(me.shop.length, 5)
      assert.equal(sub, 2)
      assert.deepEqual(funds(me), funds(before))
      assert.equal((await state(p)).candidates.length, 4)
      assert.ok(me.shop.every((s) => s && !s.lock))
      assert.notDeepEqual(
        me.shop.map((s) => s.n),
        before.shop.map((s) => s?.n),
      )
    })

    const budget = (p) => p.gold + 2 * (p.temp + p.tickets)
    for (let i = 0; i < 2; i++) {
      const { me } = await state(host)
      await action(host, 'refresh')
      await wait(async () => budget((await state(host)).me) === budget(me) - 2)
      assert.equal((await state(host)).me.shop.length, 5)
    }
    console.log('六个席位均先显示胜负原因再进入结算，中场自动开店与两次手动刷新成功', errors)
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
