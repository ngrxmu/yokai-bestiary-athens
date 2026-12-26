import { createServer, request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { createHash, randomBytes, randomInt } from 'node:crypto'
import {
  createReadStream,
  statSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
  existsSync,
} from 'node:fs'
import { join, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { networkInterfaces } from 'node:os'
import { catalog, check } from './engine/catalog.mjs'
import { createGame, seatPlayer, view, action, tick } from './engine/game.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const port = Number(process.env.PORT || 4173)
const platform = process.env.OPENPLAYYARD_SSO === '1'
// Only the local gateway can supply verified OpenPlayYard headers.
const host = platform ? '127.0.0.1' : process.env.HOST || '0.0.0.0'

function reportOpenPlayYardMatch(payload) {
  const endpoint = process.env.OPY_INTERNAL_URL || 'http://127.0.0.1:8080/api/internal/match-result'
  if (!endpoint || process.env.OPY_DISABLE_REPORT === '1') return
  try {
    const url = new URL(endpoint)
    const reqFn = url.protocol === 'https:' ? httpsRequest : httpRequest
    const body = JSON.stringify(payload)
    const req = reqFn(
      {
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: 2500,
      },
      (res) => {
        if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
          console.warn('[athens-opy] match report HTTP', res.statusCode)
        }
        res.resume()
      },
    )
    req.on('error', (err) => {
      console.warn('[athens-opy] match report failed:', err?.message || err)
    })
    req.on('timeout', () => req.destroy())
    req.write(body)
    req.end()
  } catch {
    // Non-blocking best-effort stats report
  }
}

function reportAthensMatchIfEligible(room) {
  const g = room?.game
  if (!g || g.phase !== 'end' || g.mode !== 'online') return
  const accounts = room.initialAccounts || room.accounts
  if (!accounts) return
  const hasAi = Boolean(room.aiParticipated) || g.players.some((p) => p.bot)
  const players = []
  for (const p of g.players) {
    const uid = String(accounts[p.id] || '').trim()
    if (/^\d+$/.test(uid)) {
      players.push({
        user_id: uid,
        is_winner: p.id === g.champion,
        score: Number(p.score) || 0,
        is_bot: false,
      })
    }
  }
  if (players.length < 2) return
  reportOpenPlayYardMatch({
    match_id: `athens:${g.code}:${room.createdAt || room.updated || Date.now()}`,
    game_slug: 'athens',
    has_ai: hasAi,
    players,
  })
}
const lan = Object.values(networkInterfaces())
  .flat()
  .find((info) => info.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(info.address))
// Move lists encode the exact decision order. Isolate incompatible rulesets.
const dir = process.env.ROOMS_DIR || join(root, '.rooms', 'v' + catalog.build)
mkdirSync(dir, { recursive: true, mode: 0o700 })
const rooms = new Map(),
  online = new Map()
const file = (code) => join(dir, code + '.json')
// An overridden ROOMS_DIR can contain older saves. Never replay or expire them.
const compatible = (g) => g.rulesVersion === catalog.version && g.rulesBuild === catalog.build
function save(room) {
  const { game: g } = room
  if (!g.players.some((p) => !p.bot)) {
    rooms.delete(g.code)
    if (existsSync(file(g.code))) unlinkSync(file(g.code))
    return
  }
  if (g.phase === 'end' && !room.statsRecorded) {
    room.statsRecorded = true
    reportAthensMatchIfEligible(room)
  }
  g.version++
  room.updated = Date.now()
  writeFileSync(file(g.code) + '.tmp', JSON.stringify(room), { mode: 0o600 })
  renameSync(file(g.code) + '.tmp', file(g.code))
  rooms.set(g.code, room)
}
for (const f of readdirSync(dir).filter((x) => /^\d{6}\.json$/.test(x))) {
  const room = JSON.parse(readFileSync(join(dir, f)))
  rooms.set(room.game.code, room)
}
function recent(token) {
  return (online.get(token) || 0) > Date.now() - 20000
}
setInterval(() => {
  for (const room of rooms.values()) {
    const g = room.game
    if (
      !compatible(g) ||
      g.phase !== 'battle' ||
      !Object.values(room.tokens).some(recent)
    )
      continue
    if (
      !g.matches.some(
        (m) => m.state.prompt?.actor === 6 || g.players.some((p) => p.bot && p.id === m.state.prompt?.actor),
      )
    )
      continue
    try {
      const copy = structuredClone(room)
      if (tick(copy.game)) save(copy)
    } catch (e) {
      console.error('对局结算错误', e)
    }
  }
}, 850).unref()
setInterval(() => {
  for (const [key, room] of rooms)
    if (compatible(room.game) && Date.now() - room.updated > 7 * 86400000) {
      rooms.delete(key)
      unlinkSync(file(key))
    }
  for (const t of online.keys()) if (!recent(t)) online.delete(t)
}, 60000).unref()
const json = (res, data, code = 200) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}
function platformUser(headers) {
  const id = headers['x-opy-user-id']
  const username = headers['x-opy-username']
  if (!/^[1-9]\d*$/.test(id) || !username || !/^[\w-]{3,32}$/.test(username)) return null
  try {
    const nickname = decodeURIComponent(headers['x-opy-nickname'] || '').trim() || username
    return { id, username, nickname }
  } catch {
    return null
  }
}
// Bindings live alongside the private room tokens, never in the public game view.
function accountSeat(room, user) {
  return Object.keys(room.accounts).find((seat) => room.accounts[seat] === user.id)
}
function lastSeat(user) {
  let latest, seat
  for (const room of rooms.values()) {
    const g = room.game
    if (!room.accounts || !compatible(g) || g.phase === 'end') continue
    if (latest && latest.updated >= room.updated) continue
    const id = accountSeat(room, user)
    if (id !== undefined) {
      latest = room
      seat = { code: g.code, token: room.tokens[id] }
    }
  }
  return seat
}
function handle(res, a, user) {
  // An old tab must not create or join a room as a newly signed-in account.
  if (user && a.accountId != null && a.accountId !== user.id)
    return json(res, { error: '平台账号已切换，请刷新页面' }, 409)
  const creating = a.route === 'create',
    enter = creating || a.route === 'join'
  let room,
    token = a.token,
    id
  if (creating) {
    let code
    do code = String(randomInt(100000, 1000000))
    while (rooms.has(code))
    const mode = ['quick', 'solo'].includes(a.mode) ? a.mode : 'online'
    room = {
      game: createGame(code, mode),
      tokens: {},
      chat: [],
      createdAt: Date.now(),
      aiParticipated: false,
      statsRecorded: false,
    }
    if (user) {
      room.accounts = {}
      room.usernames = {}
    }
  } else {
    check(typeof a.code === 'string' && rooms.has(a.code), '找不到房间，请核对房间号')
    room = rooms.get(a.code)
    if (a.route !== 'state') room = structuredClone(room)
  }
  const g = room.game
  check(compatible(g), '旧版房间无法用新规则重放，请新建房间')
  check(!!room.accounts === !!user, '房间登录方式不匹配')
  const existing = user && accountSeat(room, user)
  if (enter && existing == null) {
    check(creating || g.mode === 'online', '此房间为单人试炼')
    const name = user ? user.nickname : a.name
    check(
      typeof name === 'string' && name.trim().length > 0 && (user || name.trim().length <= 16),
      '请输入 1 至 16 字的昵称',
    )
    id = seatPlayer(g, name.trim(), a.hero).id
    token = randomBytes(24).toString('hex')
    room.tokens[id] = token
    if (user) {
      room.accounts[id] = user.id
      room.usernames = room.usernames || {}
      room.usernames[id] = user.username
    }
    if (g.mode !== 'online') {
      action(g, id, {
        type: 'start',
        fill: true,
        rival: a.rival,
        playerDeck: a.playerDeck,
        rivalDeck: a.rivalDeck,
      })
      room.aiParticipated = g.players.some((pl) => pl.bot)
    }
    save(room)
  } else {
    // A second device joining by room code recovers the same seat, even after kickoff.
    if (enter) token = room.tokens[existing]
    id = Number(user ? existing : Object.keys(room.tokens).find((i) => room.tokens[i] === token))
    check(Number.isInteger(id) && token && room.tokens[id] === token, '席位已失效')
    const p = g.players.find((p) => p.id === id)
    const renamed = user && p.name !== user.nickname
    if (renamed) p.name = user.nickname
    if (user) {
      room.usernames = room.usernames || {}
      room.usernames[id] = user.username
    }
    if (a.route === 'action') {
      if (a.move.type === 'chat') {
        const content = String(a.move.text ?? '')
          .trim()
          .slice(0, 120)
        check(content.length > 0)
        room.chat.push({ name: p.name, text: content, id: g.version })
        if (room.chat.length > 60) room.chat.shift()
      } else {
        check(a.revision === p.revision, '操作已更新，请重新选择')
        const phaseBefore = g.phase
        action(g, id, a.move)
        p.revision++
        if (a.move.type === 'start') {
          room.aiParticipated = g.players.some((pl) => pl.bot)
          if (room.accounts) room.initialAccounts = { ...room.accounts }
        }
        if (a.move.type === 'leave') {
          if (phaseBefore !== 'lobby') room.aiParticipated = true
          delete room.tokens[id]
          if (user) {
            delete room.accounts[id]
            delete room.usernames?.[id]
          }
          online.delete(token)
          save(room)
          return json(res, { left: true })
        }
      }
      save(room)
    } else {
      check(enter || a.route === 'state')
      if (renamed) save(room)
    }
  }
  online.set(token, Date.now())
  const live = g.players
    .filter((p) => !p.bot && recent(room.tokens[p.id]))
    .map((p) => p.id)
    .join(',')
  if (a.route === 'state' && g.version === a.version && live === a.live) return json(res, { same: true })
  const state = view(g, id)
  if (room.usernames) {
    for (const pl of state.players) {
      pl.opyUsername = pl.bot ? '' : room.usernames[pl.id] || ''
    }
  }
  json(res, { state, token, live, chat: room.chat })
}
const mime = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
}
const footage = new Map(
  ['video.mp4', 'poster.jpg'].map((name) => [
    '/tutorial/' + name,
    join(root, 'tutorial', 'output', name),
  ]),
)
const localFilm = [...footage.values()].every((path) => existsSync(path))
const catalogBody = JSON.stringify({ ...catalog, tutorial: localFilm })
const catalogTag = createHash('sha256').update(catalogBody).digest('hex')

// Only static, seat-independent responses may be reused. Weak validators work
// for both the uncompressed origin and gzip responses from the reverse proxy.
function cached(req, res, type, version, read, policy = 'no-cache') {
  const tag = 'W/"' + version + '"'
  res.setHeader('Cache-Control', policy)
  res.setHeader('ETag', tag)
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304)
    return res.end()
  }
  res.setHeader('Content-Type', type)
  return res.end(req.method === 'HEAD' ? undefined : read())
}
function staticFile(req, res, file, type, policy) {
  const { size, mtimeMs } = statSync(file)
  return cached(req, res, type, size + '-' + mtimeMs, () => readFileSync(file), policy)
}
// Serve only the tutorial and its poster. Seeking should never buffer the movie in
// the room server or hold up ongoing matches.
function streamFilm(req, res, file) {
  const { size } = statSync(file)
  res.setHeader('Content-Type', mime[extname(file)])
  res.setHeader('Accept-Ranges', 'bytes')
  let start = 0,
    end = size - 1
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  if (range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    if (range[1] && range[2]) end = Math.min(Number(range[2]), end)
    if (start > end) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + size })
      return res.end()
    }
    res.statusCode = 206
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
  }
  res.setHeader('Content-Length', end - start + 1)
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(file, { start, end })
  res.on('close', () => stream.destroy())
  stream.on('error', () => res.destroy()).pipe(res)
}
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://local').pathname
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const user = platform ? platformUser(req.headers) : null
    if (platform && !user) return json(res, { error: '请先登录 OpenPlayYard' }, 401)
    if (req.method === 'POST' && path === '/api') {
      check(req.headers['content-type']?.startsWith('application/json'))
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        check(body.length < 8192)
      }
      return handle(res, JSON.parse(body), user)
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, { error: '不支持的请求' }, 405)
    if (path === '/api/me') return json(res, { user, resume: user && lastSeat(user) })
    if (path === '/catalog')
      return cached(req, res, 'application/json; charset=utf-8', catalogTag, () => catalogBody)
    if (localFilm && footage.has(path))
      return streamFilm(req, res, footage.get(path))
    if (path === '/invite') {
      const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host)
      const suggested = local && lan ? 'http://' + lan.address + ':' + port : ''
      return json(res, { origin: process.env.PUBLIC_URL || suggested })
    }
    if (path === '/rules')
      return staticFile(req, res, join(root, '雅典篇规则手册.md'), 'text/plain; charset=utf-8')
    const f = path === '/' ? '/index.html' : path
    const file = join(root, 'public', f)
    if (!/^\/(?:art\/(?:web-\d+\/)?[\w-]+\.webp|[\w-]+\.(?:js|css|html|svg))$/.test(f) || !existsSync(file))
      return json(res, { error: '资源不存在' }, 404)
    const policy = f.startsWith('/art/web-') ? 'public, max-age=31536000, immutable'
      : f.startsWith('/art/') ? 'public, max-age=86400' : 'no-cache'
    return staticFile(req, res, file, mime[extname(f)], policy)
  } catch (e) {
    if (e instanceof TypeError || e.code) console.error(e)
    json(res, { error: e.code ? '房间存档异常' : e.message }, 400)
  }
})
server.listen(port, host, () => {
  console.log('妖怪图鉴 · 雅典篇  http://localhost:' + server.address().port)
  if (lan && host !== '127.0.0.1')
    console.log('局域网  http://' + lan.address + ':' + server.address().port)
})
