import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

test('HTTP 实机房间的独立席位、越权拒绝、重复操作与重启恢复', { timeout: 15000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'athens-test-'))
  let proc, url
  async function launch() {
    proc = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], {
      env: { ...process.env, ROOMS_DIR: dir, HOST: '127.0.0.1', PORT: '0' },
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
  const post = async (body) =>
    (
      await fetch(url + '/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    ).json()
  const oldFile = join(dir, '654321.json')
  const oldRoom = JSON.stringify({ game: { code: '654321', phase: 'battle' }, updated: Date.now() })
  writeFileSync(oldFile, oldRoom)
  await launch()
  assert.equal((await (await fetch(url + '/catalog')).json()).version, '3.1.0')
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
  const quick = await post({ ...trial, rival: 1 })
  assert.equal(quick.state.players[1].hero, 1)
  assert.ok(quick.state.players.every((p) => p.hex.length === 3))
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
})
