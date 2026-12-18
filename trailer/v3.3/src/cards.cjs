const { chromium } = require('playwright'),
  fs = require('fs')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 600, height: 900 } })
    await p.goto(process.env.BASE || 'http://127.0.0.1:4493')
    await p.evaluate(async () => {
      const ui = await import('/ui.js')
      window.deck = (await (await fetch('/catalog')).json()).cards
      window.draw = async (n, live) => {
        document.body.innerHTML =
          n === -1 ? ui.back() : n === -2 ? ui.crest : ui.card(deck[n], 'detail', n, '', live)
        document.body.offsetHeight
        await Promise.all([...document.images].map((i) => i.decode()))
        await document.fonts.ready
      }
      await Promise.all(
        ['n', 'r', 'sr', 'ssr', 'sp', 'earth', 'heaven', 'oath', 'back'].map((n) => {
          const i = new Image()
          i.src = '/art/' + (n === 'back' ? '' : 'frame-') + n + '.webp'
          return i.decode()
        }),
      )
    })
    await p.addStyleTag({
      content:
        'html, body{background:transparent!important;overflow:hidden!important}body{display:flex;align-items:center;justify-content:center;width:600px;height:900px}.card{width:520px}.crest{display:block!important;position:static!important;width:545px;height:auto;color:#ffda89}*,*::after,*::before{animation:none!important;transition:none!important}',
    })
    fs.mkdirSync('work/cards', { recursive: true })
    const duel = require('../work/scenes.json').spear.g.battle
    for (const [side, name] of ['giant', 'zeus'].entries()) {
      await p.evaluate((live) => window.draw(live.n, live), duel.sides[side].field)
      await p.screenshot({ path: 'work/cards/' + name + '.png', omitBackground: true })
    }
    for (const i of [
      -1, -2, 0, 4, 14, 17, 23, 26, 28, 33, 34, 35, 39, 41, 47, 61, 63, 68, 79, 80, 81, 82, 88, 90, 93, 95,
      98, 111, 112, 114, 120,
    ]) {
      if (i !== -2 && fs.existsSync('work/cards/' + i + '.png')) continue
      await p.evaluate(async (n) => window.draw(n), i)
      await p.screenshot({ path: 'work/cards/' + i + '.png', omitBackground: true })
    }
  } finally {
    await b.close()
  }
})()
