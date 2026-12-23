const { chromium } = require('playwright')
const fs = require('node:fs')
const scenes = require('../work/v5.0.0/scenes.json')
const base = process.env.BASE || 'http://127.0.0.1:49817'
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const mobile = process.env.MOBILE
    const width = mobile ? 390 : 1440
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 844 : 810 },
      deviceScaleFactor: mobile ? 1 : 4 / 3,
    })
    page.on('pageerror', (e) => console.error(e))
    const dir = 'work/v5.0.0/' + (mobile ? 'mobile' : 'takes')
    fs.mkdirSync(dir, { recursive: true })
    await page.addInitScript(() => {
      localStorage.athensProfile = JSON.stringify({ name: '旅行者', avatar: 122, hero: 0 })
    })
    page.setDefaultTimeout(5500)
    await page.goto(base)
    await page.waitForSelector('[data-do="trial"]')
    const shot = async (name, quality = 94) =>
      page.screenshot({ path: dir + '/' + name + '.jpg', type: 'jpeg', quality, fullPage: true })
    await page.waitForTimeout(650)
    await shot('menu')
    await page.click('[data-do="trial"]')
    await page.mouse.move(0, 5)
    await page.waitForTimeout(650)
    await shot('trial')
    await page.click('[data-do="trialHero"][data-arg="1"]')
    await page.mouse.move(0, 5)
    await page.waitForTimeout(750)
    await shot('seaTrial')
    const click = async (act,i) => {
      const selector='[data-do="'+act+'"]'+(i==null?'':'[data-arg="'+i+'"]')
      await page.locator(selector).first().click()
      await page.mouse.move(2,6)
      await page.waitForTimeout(475)
    }
    await page.selectOption('#trialRival','3')
    await shot('select')
    await click('quickInfo')
    await shot('list')
    await click('close')
    await click('practice')
    await shot('practice')
    await click('goLesson',1)
    await shot('quiz')
    await click('answerLesson',0)
    await shot('correct')
    await click('goLesson',2)
    await shot('gearQuiz')
    await click('close')
    await click('trialHero',0)
    await page.locator('.quick-cards [data-card="23"]').first().click()
    await page.waitForTimeout(600)
    await shot('detail')
    await page.locator('.detail [data-do=keyword][data-arg="穿透"]').first().click()
    await page.waitForTimeout(400)
    await shot('keyword')
    await page.keyboard.press('Escape')
    await click('close')
    await click('editDeck')
    await shot('workshop')
    if (process.argv.includes('--menu')) return
    const selected = process.argv.slice(2)
    if (!selected.length || selected.includes('league')) {
      const league = await browser.newPage({ viewport: { width:1440,height:810 }, deviceScaleFactor:4/3 })
      league.setDefaultTimeout(4500)
      league.on('pageerror', e=>console.error(e))
      await league.addInitScript(() => {
        sessionStorage.athensRoom=JSON.stringify({code:'100003',token:'tutorial'})
      })
      let state
      await league.route('**/api', r=>r.fulfill({json:{state,live:'0,1,2,3,4,5',chat:[]}}))
      const grab = async name => {
        await league.mouse.move(0,0)
        await league.waitForTimeout(390)
        await league.screenshot({path:dir+'/'+name+'.jpg',type:'jpeg',quality:95})
      }
      for (const [key, scene] of Object.entries(scenes)) {
        if (!scene.g.phase) continue
        state=scene.g
        console.log(key)
        await league.goto(base)
        await league.waitForSelector('#root main')
        await league.waitForTimeout(460)
        await grab(key)
        const choose=async (act,i)=>league.locator('[data-do="'+act+'"]'+(i==null?'':'[data-arg="'+i+'"]')).first().click()
        if(key==='lock'){
          await league.locator('[data-do=ready]').first().evaluate(el=>el.scrollIntoView({block:'end'}))
          await grab('lockReady')
          console.log('lock ready',await league.locator('[data-do=ready]').boundingBox())
        } else if(key==='unsealed'){
          await choose('skip',0)
          await choose('skip',3)
          await grab('return')
        } else if (key==='market'){
          await choose('roster')
          await grab('analysis')
          await choose('close')
          await choose('mtab','gear')
          await grab('arsenal')
          await league.locator('[data-do=forge]').first().evaluate(el=>el.click())
          await grab('forgeShop')
        } else if(key==='late'){
          await choose('rank')
          await grab('ranking')
        }
      }
      await league.close()
    }
    if(selected[0]==='league') return
    await page.goto(base)
    await page.waitForSelector('[data-do="trial"]')
    await click('trial')
    await click('quick')
    await page.waitForSelector('.auto-control')
    await shot('start')
    const hud = await page.locator('.topbar').evaluate(el=>el.outerHTML)
    await page.evaluate(()=>sessionStorage.removeItem('athensRoom'))
    await page.goto(base)
    await page.waitForSelector('[data-do="trial"]')
    await page.evaluate(h=>window.hud=h,hud)
    await page.evaluate(async () => {
      const { stage } = await import('/play.js'),
        { fx, clearEffects, preferences } = await import('/fx.js'),
        { combatMotion, beforeImpact } = await import('/motion.js'),
        { icon } = await import('/ui.js')
      const c = await (await fetch('/catalog')).json()
      const { setReferences } = await import('/keywords.js')
      setReferences(c)
      document.querySelector('#layer').replaceChildren()
      document.body.classList.remove('obscured')
      document.body.classList.add('ingame')
      const root = document.querySelector('#root')
      const sync = async (g) => {
        const b = g.battle
        document.body.classList.toggle('fighting', !!b)
        root.innerHTML =
          window.hud +
          stage(g, c, '0,1,2,3,4,5')
        await Promise.all(
          [...document.images].map((el) => {
            el.loading = 'eager'
            return el.decode()
          }),
        )
        await document.fonts.ready
      }
      const now = performance.now()
      let fns = []
      performance.now = () => now
      window.requestAnimationFrame = (fn) => fns.push(fn)
      window.setScene = async ({ prev, g, events }, play) => {
        clearEffects()
        fns = []
        if (prev && play) await sync(prev)
        const old = beforeImpact()
        await sync(g)
        if (events && play) {
          fx(events, g.me.id, null)
          combatMotion(events, g.me.id, old)
        }
        window.anims = document.getAnimations()
        for (const a of anims) a.pause()
        window.advance = (t) => {
          const fs = fns
          fns = []
          for (const fn of fs) fn(now + t)
          for (const a of anims) a.currentTime = t
        }
        return [
          document.body.scrollWidth,
          document.body.scrollHeight,
          root.querySelector('.dashboard')?.getBoundingClientRect().bottom,
        ]
      }
    })
    let names = process.argv.slice(2)
    if (!names.length) names = Object.keys(scenes).filter(k=>!scenes[k].g.phase)
    for (const key of names) {
      const scene = scenes[key]
      const dims = await page.evaluate((s) => setScene(s, false), scene)
      await page.evaluate(() => advance(1450))
      await shot(key)
      console.log(key, dims)
      if (
        [
          'pierce',
          'last',
          'hit',
          'takeover',
          'thunder',
          'stone',
          'charge',
          'fetch',
          'beast',
          'ferry', 'secondForge', 'dive',
        ].includes(key) &&
        !process.env.STILL
      ) {
        await page.evaluate((s) => setScene(s, true), scene)
        const frames = process.env.CHECK ? [14] : Array.from({ length: 39 }, (_, i) => i)
        for (const k of frames) {
          await page.evaluate((i) => advance((1000 * i) / 30), k)
          await shot(key + '-' + k, 91)
        }
      }
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
