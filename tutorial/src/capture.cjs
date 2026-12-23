const { chromium } = require('playwright')
const fs = require('node:fs')
const scenes = require('../work/scenes.json')
const base = process.env.BASE || 'http://127.0.0.1:4493'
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
    const dir = 'work/' + (mobile ? 'mobile' : 'takes')
    fs.mkdirSync(dir, { recursive: true })
    await page.addInitScript(() => {
      localStorage.athensProfile = JSON.stringify({ name: '旅行者', avatar: 122, hero: 0 })
    })
    await page.goto(base)
    await page.waitForSelector('[data-do="trial"]')
    const shot = async (name, quality = 94) =>
      page.screenshot({ path: dir + '/' + name + '.jpg', type: 'jpeg', quality })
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
    if (process.argv.includes('--menu')) return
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
          '<header class="topbar"><div class="status">' +
          (b ? '雅典篇　·　擂台对决' : '雅典篇　·　六人联赛') +
          '</div></header>' +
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
    if (!names.length) names = Object.keys(scenes)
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
          'tide',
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
