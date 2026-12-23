// Zero-dependency Chrome CDP renderer for tutorial card PNGs and live UI takes.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.BASE || 'http://127.0.0.1:4493'
const PORT = Number(process.env.CDP_PORT || 9244)
const MODE = process.argv[2] || 'all'
const ONLY = process.argv.slice(3)

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'athens-cdp-'))
  const proc = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu-sandbox',
      '--window-size=1920,1080',
      'about:blank',
    ],
    { stdio: 'ignore' },
  )
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`)
      if (res.ok) {
        const list = await res.json()
        const target = list.find((t) => t.type === 'page')
        if (target?.webSocketDebuggerUrl) return { proc, userDataDir, wsUrl: target.webSocketDebuggerUrl }
      }
    } catch {}
    await sleep(150)
  }
  proc.kill('SIGKILL')
  throw new Error('Failed to start headless Chrome CDP')
}

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', reject, { once: true })
  })
  let seq = 0
  const pending = new Map()
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(msg.error.message))
      else resolve(msg.result)
    }
  })
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
  const evalAsync = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text)
    }
    return res.result?.value
  }
  const screenshot = async (file, opts = {}) => {
    const { data } = await send('Page.captureScreenshot', opts)
    fs.writeFileSync(file, Buffer.from(data, 'base64'))
  }
  return { ws, send, evalAsync, screenshot }
}

async function renderCards(cdp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 600,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
  await cdp.send('Page.navigate', { url: BASE })
  await sleep(900)
  await cdp.evalAsync(`(async () => {
    const ui = await import('/ui.js');
    window.deck = (await (await fetch('/catalog')).json()).cards;
    const style = document.createElement('style');
    style.textContent = 'html, body{background:transparent!important;overflow:hidden!important}body{display:flex;align-items:center;justify-content:center;width:600px;height:900px;margin:0}.card{width:520px}.crest{display:block!important;position:static!important;width:545px;height:auto;color:#ffda89}*,*::after,*::before{animation:none!important;transition:none!important}';
    document.head.appendChild(style);
    await Promise.all(['n','r','sr','ssr','sp','earth','heaven','oath','back'].map((n) => new Promise((res) => {
      const i = new Image();
      i.onload = i.onerror = res;
      i.src = '/art/' + (n === 'back' ? '' : 'frame-') + n + '.webp';
    })));
    window.drawCard = async (n) => {
      document.body.innerHTML = n === -1 ? ui.back() : ui.card(window.deck[n], 'zoom', n, '');
      document.body.offsetHeight;
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
      await document.fonts.ready;
    };
  })()`)
  fs.mkdirSync('work/cards', { recursive: true })
  const targets = ONLY.length
    ? ONLY.map(Number)
    : Array.from({ length: 128 }, (_, i) => i - 1).filter(
        (n) => !fs.existsSync(`work/cards/${n}.png`) || [33, 35, 56, 63, 65, 68, 85, 88, 100, 102, 103, 107, 112, 119, 120, 124, 125].includes(n),
      )
  for (const n of targets) {
    await cdp.evalAsync(`window.drawCard(${n})`)
    await cdp.screenshot(`work/cards/${n}.png`, { format: 'png' })
  }
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', {})
  console.log('Rendered cards:', targets.length)
}

async function captureScenes(cdp) {
  const scenes = JSON.parse(fs.readFileSync('work/scenes.json', 'utf8'))
  fs.mkdirSync('work/takes', { recursive: true })
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 810,
    deviceScaleFactor: 4 / 3,
    mobile: false,
  })
  await cdp.send('Page.navigate', { url: BASE })
  await sleep(900)
  await cdp.evalAsync(`localStorage.athensProfile = JSON.stringify({ name: '旅行者', avatar: 122, hero: 0 }); location.reload();`)
  await sleep(1100)
  const shot = (name, quality = 94) =>
    cdp.screenshot(`work/takes/${name}.jpg`, { format: 'jpeg', quality })
  await shot('menu')
  await cdp.evalAsync(`document.querySelector('[data-do="trial"]').click()`)
  await sleep(750)
  await shot('trial')
  await cdp.evalAsync(`document.querySelector('[data-do="trialHero"][data-arg="1"]').click()`)
  await sleep(750)
  await shot('seaTrial')
  await cdp.evalAsync(`(async () => {
    const { stage } = await import('/play.js'),
      { fx, clearEffects } = await import('/fx.js'),
      { combatMotion, beforeImpact } = await import('/motion.js'),
      { setReferences } = await import('/keywords.js');
    const c = await (await fetch('/catalog')).json();
    setReferences(c);
    document.querySelector('#layer').replaceChildren();
    document.body.classList.remove('obscured');
    document.body.classList.add('ingame');
    const root = document.querySelector('#root');
    const sync = async (g) => {
      const b = g.battle;
      document.body.classList.toggle('fighting', !!b);
      root.innerHTML =
        '<header class="topbar"><div class="status">' +
        (b ? '雅典篇　·　擂台对决' : '雅典篇　·　六人联赛') +
        '</div></header>' +
        stage(g, c, '0,1,2,3,4,5');
      await Promise.all([...document.images].map((el) => { el.loading = 'eager'; return el.decode().catch(() => {}); }));
      await document.fonts.ready;
    };
    const now = performance.now();
    let fns = [];
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => fns.push(fn);
    window.setScene = async ({ prev, g, events }, play) => {
      clearEffects();
      fns = [];
      if (prev && play) await sync(prev);
      const old = beforeImpact();
      await sync(g);
      if (events && play) {
        fx(events, g.me.id, null);
        combatMotion(events, g.me.id, old);
      }
      window.anims = document.getAnimations();
      for (const a of window.anims) a.pause();
      window.advance = (t) => {
        const fs = fns;
        fns = [];
        for (const fn of fs) fn(now + t);
        for (const a of window.anims) a.currentTime = t;
      };
    };
  })()`)
  const animatedKeys = new Set([
    'pierce',
    'last',
    'hit',
    'takeover',
    'thunder',
    'stone',
    'charge',
    'fetch',
    'beast',
  ])
  const keys = ONLY.length ? ONLY : Object.keys(scenes)
  for (const key of keys) {
    const payload = JSON.stringify(scenes[key])
    await cdp.evalAsync(`window.setScene(${payload}, false).then(() => window.advance(1450))`)
    await shot(key)
    if (animatedKeys.has(key)) {
      await cdp.evalAsync(`window.setScene(${payload}, true)`)
      for (let k = 0; k < 39; k++) {
        await cdp.evalAsync(`window.advance(${(1000 * k) / 30})`)
        await shot(`${key}-${k}`, 91)
      }
    }
    console.log('Captured:', key)
  }
}

const { proc, userDataDir, wsUrl } = await launchChrome()
try {
  const cdp = await connect(wsUrl)
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  if (MODE === 'cards' || MODE === 'all') await renderCards(cdp)
  if (MODE === 'scenes' || MODE === 'all') await captureScenes(cdp)
  cdp.ws.close()
} finally {
  proc.kill('SIGKILL')
  await sleep(300)
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true })
  } catch {}
}
