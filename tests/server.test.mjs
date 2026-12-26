import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'

function roomServer(t, platform = false, extraEnv = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'athens-test-'))
  let proc, url
  async function launch() {
    proc = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], {
      env: {
        ...process.env,
        ROOMS_DIR: dir,
        HOST: '127.0.0.1',
        PORT: '0',
        OPENPLAYYARD_SSO: platform ? '1' : '0',
        ...extraEnv,
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    const [data] = await once(proc.stdout, 'data')
    url = 'http://127.0.0.1:' + data.toString().match(/localhost:(\d+)/)[1]
  }
  async function stop() {
    if (proc && proc.exitCode === null && proc.signalCode === null) {
      proc.kill()
      await once(proc, 'close')
    }
  }
  t.after(async () => {
    await stop()
    rmSync(dir, { recursive: true, force: true })
  })
  const get = (path, headers) => fetch(url + path, { headers })
  const post = async (body, headers) => {
    const response = await fetch(url + '/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
    return response.json()
  }
  return {
    dir,
    launch,
    stop,
    get,
    post,
    get url() {
      return url
    },
  }
}

test('HTTP 实机房间的独立席位、越权拒绝、重复操作与重启恢复', { timeout: 15000 }, async (t) => {
  const server = roomServer(t)
  const { dir, launch, stop, post } = server
  const oldFile = join(dir, '654321.json')
  const oldRoom = JSON.stringify({
    game: { code: '654321', phase: 'battle', rulesVersion: '4.0.0', rulesBuild: '4.0.0-r4' },
    updated: Date.now(),
  })
  writeFileSync(oldFile, oldRoom)
  await launch()
  const { url } = server
  for (const path of ['/', '/app.js', '/play.css', '/rules', '/catalog', '/art/web-1/card-9.webp']) {
    const res = await fetch(url + path)
    assert.equal(res.status, 200, path)
    const tag = res.headers.get('etag')
    assert.ok(tag, path)
    assert.match(res.headers.get('cache-control'), path.includes('/art/') ? /immutable/ : /no-cache/)
    assert.ok((await res.arrayBuffer()).byteLength)
    const cached = await fetch(url + path, { headers: { 'If-None-Match': tag } })
    assert.equal(cached.status, 304, path)
    assert.equal(await cached.text(), '')
  }
  assert.equal((await fetch(url + '/art/web-1/server.mjs')).status, 404)
  assert.equal((await fetch(url + '/invite')).headers.get('cache-control'), 'no-store')
  const noType = await fetch(url + '/api', { method: 'POST' })
  assert.equal(noType.headers.get('cache-control'), 'no-store')
  const catalog = await (await fetch(url + '/catalog')).json()
  assert.equal(catalog.version, '5.0.0')
  assert.equal(catalog.build, '5.0.0')
  for (const file of ['trailer/video.mp4', 'trailer/teaser.mp4', 'tutorial/narration.wav'])
    assert.equal((await fetch(url + '/' + file)).status, 404)
  assert.ok(catalog.tutorial)
  {
    const path = url + '/tutorial/video.mp4'
    const head = await fetch(path, { method: 'HEAD' })
    assert.equal(head.headers.get('content-type'), 'video/mp4')
    assert.equal(head.headers.get('accept-ranges'), 'bytes')
    const size = Number(head.headers.get('content-length'))
    const slice = (range) => fetch(path, { headers: { Range: 'bytes=' + range } })
    const part = await slice('4-7')
    assert.equal(part.status, 206)
    assert.equal(part.headers.get('content-range'), 'bytes 4-7/' + size)
    assert.equal(await part.text(), 'ftyp')
    assert.equal((await (await slice('-16')).arrayBuffer()).byteLength, 16)
    assert.equal((await (await slice(size - 8 + '-')).arrayBuffer()).byteLength, 8)
    assert.equal((await slice(size + '-')).status, 416)
  }
  assert.match((await post({ route: 'state', code: '654321' })).error, /旧版房间/)
  assert.equal(readFileSync(oldFile, 'utf8'), oldRoom)
  assert.equal((await fetch(url + '/server.mjs')).status, 404)
  const first = await post({ route: 'create', name: '房主' })
  const { code } = first.state
  const users = [
    first,
    ...(await Promise.all([1, 2, 3, 4, 5].map((i) => post({ route: 'join', name: '玩家' + i, code })))),
  ]
  assert.equal(new Set(users.map((x) => x.token)).size, 6)
  assert.ok((await post({ route: 'join', code, name: '旁观者' })).error)
  assert.ok((await post({ route: 'state', code, token: '无效' })).error)
  const send = (user, type, extra = {}) =>
    post({
      route: 'action',
      code,
      token: user.token,
      revision: user.state.me.revision,
      move: { type, ...extra },
    })
  const guests = users.slice(1)
  assert.ok((await send(guests[0], 'start')).error)
  await Promise.all(guests.map((x) => send(x, 'ready')))
  const game = await send(first, 'start')
  assert.equal(game.state.phase, 'prep')
  assert.ok((await send(first, 'start')).error)
  assert.equal(game.state.players.length, 6)
  for (const x of guests) assert.ok(!JSON.stringify(game).includes(x.token))
  const pick = await send(game, 'draft', { i: game.state.me.options[0] })
  const client = pick.state.me.reward?.length
    ? await send(pick, 'reward', { n: pick.state.me.reward[0] })
    : pick
  const shown = await send(client, 'unseal', { i: 0 })
  await stop()
  await launch()
  const restored = await post({ route: 'state', token: first.token, code })
  assert.deepEqual(restored.state.me.pack, shown.state.me.pack)
  assert.ok(restored.state.me.pack.slice(1).every((x) => x === null))
  assert.equal(restored.state.version, shown.state.version)
  const trial = { route: 'create', name: '雅典', mode: 'quick', hero: 0 }
  assert.match((await post({ ...trial, rival: 0 })).error, /对手/)
  const playerDeck = { name: '自组一', hero: 0, deck: [81, 81, 81], hand: [100], spirits: [112], hex: [7] }
  const rivalDeck = { ...playerDeck, name: '自组二', deck: [22, 22, 14], spirits: [], hex: [53] }
  assert.ok((await post({ ...trial, playerDeck, rivalDeck: { ...rivalDeck, deck: [0, 0, 0, 0, 0] } })).error)
  const mirror = await post({ ...trial, playerDeck, rivalDeck })
  assert.deepEqual(
    mirror.state.players.map((p) => p.hero),
    [0, 0],
  )
  assert.deepEqual(
    mirror.state.battle.sides.map((s) => s.deck),
    [4, 3],
  )
  assert.deepEqual(
    mirror.state.trialDecks.map((d) => d.name),
    ['自组一', '自组二'],
  )
  const quick = await post({ ...trial, rival: 1 })
  assert.equal(quick.state.players[1].hero, 1)
  for (const player of quick.state.players) assert.deepEqual(player.hex, catalog.quickDecks[player.hero].hex)
  const pr = quick.state.battle.prompt
  assert.equal(pr.kind, 'roll')
  const invalid = await post({
    route: 'action',
    code: quick.state.code,
    token: quick.token,
    revision: 0,
    move: { type: 'move', step: 0, value: 2 },
  })
  assert.ok(invalid.error)
  await stop()
  await launch()
  const check = await post({ route: 'state', token: quick.token, code: quick.state.code })
  assert.equal(check.state.battle.step, 0)
  assert.deepEqual(check.state.me.deck, quick.state.me.deck)
  assert.deepEqual(check.state.battle.prompt, pr)
  const resumed = await post({ route: 'state', token: mirror.token, code: mirror.state.code })
  assert.deepEqual(resumed.state.trialDecks, mirror.state.trialDecks)
  assert.deepEqual(resumed.state.battle, mirror.state.battle)
})

const identity = (id, nickname) => ({
  'X-OPY-User-Id': String(id),
  'X-OPY-Username': 'player' + id,
  'X-OPY-Nickname': encodeURIComponent(nickname),
})

test('独立运行时不接受代理身份，保留原有昵称与席位逻辑', { timeout: 15000 }, async (t) => {
  const { launch, get, post } = roomServer(t)
  await launch()
  const headers = identity(1, '平台身份')
  assert.equal((await (await get('/api/me', headers)).json()).user, null)
  const created = await post({ route: 'create', name: '独立昵称' }, headers)
  assert.equal(created.state.me.name, '独立昵称')
})

test('OpenPlayYard 账号绑定、昵称同步、重连、换号隔离和席位释放', { timeout: 15000 }, async (t) => {
  const { launch, get, post, stop } = roomServer(t, true)
  const name = '超过十六字的昵称 · 雅典娜 & 猫头鹰 🦉'
  const host = identity(101, name)
  const guest = identity(202, name)
  const me = async (headers) => {
    const res = await get('/api/me', headers)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    return res.json()
  }
  await launch()
  for (const path of ['/', '/catalog', '/api/me', '/art/web-1/card-9.webp']) {
    assert.equal((await get(path)).status, 401)
  }
  assert.equal((await get('/api/me', identity('0', '失败'))).status, 401)
  assert.equal((await get('/api/me', { ...host, 'X-OPY-Nickname': '%ZZ' })).status, 401)
  assert.ok((await post({ route: 'create', accountId: '101', name: '伪造' })).error)
  assert.deepEqual((await me(host)).user, { id: '101', username: 'player101', nickname: name })
  const room = await post({ route: 'create', name: '伪造' }, host)
  const { code } = room.state
  assert.equal(room.state.me.name, name)
  assert.equal((await me(guest)).resume, undefined)
  assert.ok((await post({ route: 'join', code, accountId: '101' }, guest)).error)
  const second = await post({ route: 'join', code }, guest)
  assert.notEqual(second.state.me.id, room.state.me.id)
  assert.notEqual(second.token, room.token)
  assert.equal(second.state.players.length, 2)
  assert.doesNotMatch(JSON.stringify(second), /"accounts"|"101"|"202"/)
  assert.equal(second.state.players.find((p) => p.id === room.state.me.id).opyUsername, 'player101')
  assert.equal(second.state.players.find((p) => p.id === second.state.me.id).opyUsername, 'player202')
  const key = { code, token: room.token }
  const send = (headers, token, type, extra = {}) =>
    post({ route: 'action', code, token, revision: 0, move: { type, ...extra } }, headers)
  assert.ok((await post({ route: 'state', ...key }, guest)).error)
  assert.ok((await send(guest, room.token, 'leave')).error)
  assert.ok((await send(guest, room.token, 'chat', { text: '冒名消息' })).error)
  const renamed = identity(101, '神谕')
  const chat = await send(renamed, room.token, 'chat', { text: '准备好了吗' })
  assert.equal(chat.chat.length, 1)
  assert.equal(chat.chat[0].name, '神谕')
  assert.equal(chat.state.me.name, '神谕')
  const left = await send(guest, second.token, 'leave')
  assert.ok(left.left)
  assert.equal((await me(guest)).resume, undefined)
  const started = await send(renamed, room.token, 'start', { fill: true })
  assert.equal(started.state.phase, 'prep')
  await stop()
  await launch()
  assert.deepEqual((await me(renamed)).resume, key)
  const restored = await post({ route: 'join', code }, renamed)
  assert.equal(restored.token, room.token)
  assert.equal(restored.state.me.id, room.state.me.id)
  assert.equal(restored.state.phase, 'prep')
  assert.ok((await post({ route: 'join', code }, guest)).error)
  const trial = await post({ route: 'create', mode: 'quick' }, renamed)
  const trialKey = { code: trial.state.code, token: trial.token }
  assert.deepEqual((await me(renamed)).resume, trialKey)
  assert.ok((await post({ route: 'join', code: trialKey.code }, guest)).error)
  assert.equal((await post({ route: 'join', code: trialKey.code }, renamed)).token, trial.token)
})

test('OpenPlayYard 纯真人终局自动上报 athens 胜率且排除含 AI 对局', { timeout: 15000 }, async (t) => {
  const reports = []
  const collector = createServer((req, res) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      try { reports.push(JSON.parse(body)) } catch {}
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end('{"ok":true}')
    })
  })
  await new Promise((r) => collector.listen(0, '127.0.0.1', r))
  t.after(() => new Promise((r) => collector.close(r)))
  const opyUrl = `http://127.0.0.1:${collector.address().port}/api/internal/match-result`

  const { dir, launch, post, stop } = roomServer(t, true, { OPY_INTERNAL_URL: opyUrl })
  await launch()
  const p1 = identity(101, '甲')
  const p2 = identity(102, '乙')
  const p3 = identity(103, '丙')
  const p4 = identity(104, '丁')
  const r1 = await post({ route: 'create' }, p1)
  const code = r1.state.code
  const r2 = await post({ route: 'join', code }, p2)
  const r3 = await post({ route: 'join', code }, p3)
  const r4 = await post({ route: 'join', code }, p4)
  for (const [r, h] of [[r2, p2], [r3, p3], [r4, p4]]) {
    await post({ route: 'action', code, token: r.token, revision: 0, move: { type: 'ready' } }, h)
  }
  await post({ route: 'action', code, token: r1.token, revision: 0, move: { type: 'start', compact: true } }, p1)
  await stop()

  // Simulate an active pure-human match finishing cleanly on reload + final save
  const snapPath = join(dir, code + '.json')
  const snap = JSON.parse(readFileSync(snapPath, 'utf8'))
  snap.game.phase = 'end'
  snap.game.champion = 0
  snap.game.placements = [0, 1, 2, 3]
  snap.game.players.forEach((pl, idx) => { pl.stage = 'end'; pl.score = 10 - idx })
  snap.statsRecorded = false
  writeFileSync(snapPath, JSON.stringify(snap))

  await launch()
  // Trigger a chat save on the finished room -> reports exactly once
  const after = await post({ route: 'action', code, token: r1.token, revision: 1, move: { type: 'chat', text: 'gg' } }, p1)
  assert.equal(after.state.phase, 'end')
  for (let i = 0; i < 20 && reports.length === 0; i++) await new Promise((r) => setTimeout(r, 40))
  assert.equal(reports.length, 1)
  assert.equal(reports[0].game_slug, 'athens')
  assert.equal(reports[0].has_ai, false)
  assert.equal(reports[0].players.length, 4)
  assert.equal(reports[0].players.find((x) => x.user_id === '101').is_winner, true)
  assert.equal(reports[0].players.filter((x) => x.is_winner).length, 1)

  // Second save does NOT double-report
  await post({ route: 'action', code, token: r1.token, revision: 1, move: { type: 'chat', text: 'gg2' } }, p1)
  await new Promise((r) => setTimeout(r, 80))
  assert.equal(reports.length, 1)

  // Match with 2 humans + 4 AI bots (fill: true) MUST still report both humans
  const m1 = await post({ route: 'create' }, p1)
  const mCode = m1.state.code
  const m2 = await post({ route: 'join', code: mCode }, p2)
  await post({ route: 'action', code: mCode, token: m2.token, revision: 0, move: { type: 'ready' } }, p2)
  await post({ route: 'action', code: mCode, token: m1.token, revision: 0, move: { type: 'start', fill: true } }, p1)
  await stop()

  const mSnapPath = join(dir, mCode + '.json')
  const mSnap = JSON.parse(readFileSync(mSnapPath, 'utf8'))
  mSnap.game.phase = 'end'
  mSnap.game.champion = 0
  mSnap.game.placements = [0, 1, 2, 3, 4, 5]
  mSnap.game.players.forEach((pl, idx) => { pl.stage = 'end'; pl.score = 12 - idx })
  mSnap.statsRecorded = false
  writeFileSync(mSnapPath, JSON.stringify(mSnap))

  await launch()
  await post({ route: 'action', code: mCode, token: m1.token, revision: 1, move: { type: 'chat', text: 'gg-ai' } }, p1)
  for (let i = 0; i < 20 && reports.length < 2; i++) await new Promise((r) => setTimeout(r, 40))
  assert.equal(reports.length, 2)
  assert.equal(reports[1].game_slug, 'athens')
  assert.equal(reports[1].has_ai, true)
  assert.equal(reports[1].players.length, 2)
})
