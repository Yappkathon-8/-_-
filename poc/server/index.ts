// 테이블 트리 서버 — 빌드된 화면(dist) + 얍식당 라이브 API.
//
//   /            라이브 앱 (얍식당)
//   /demo/       데모 앱 (가상 매장 6곳 + 봇, 같은 빌드를 다른 경로로)
//   /api/live/*  라이브 데이터
//     GET  state?since=버전&epoch=  롱폴링. 바뀌면 바로, 아니면 25초 뒤 204
//     POST op     { op, args, ids }  화면에서 먼저 실행한 작업을 같은 ids 로 다시 실행해 기록
//     POST reset  { pin, keepSettings } 테스트 데이터 지우기 (RESET_PIN 이 있으면 맞아야 함)
//     POST photo  (image/jpeg 본문)   어필 사진 저장 → { url }
//     GET  photos/<파일>
//
// 환경 변수: PORT(8787) DATA_DIR(./data) STATIC_DIR(./dist) RESET_PIN(없음)

import { randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { createGzip } from 'node:zlib'
import { produce } from 'immer'
import { LIVE_STORE_ID } from '../src/app/mode'
import { createLiveSeed } from '../src/data/liveSeed'
import { replayIds } from '../src/domain/ids'
import { expireDue } from '../src/domain/logic'
import { runOp } from '../src/domain/ops'
import type { DB } from '../src/domain/types'

const PORT = Number(process.env.PORT ?? 8787)
const DATA_DIR = resolve(process.env.DATA_DIR ?? 'data')
const STATIC_DIR = resolve(process.env.STATIC_DIR ?? 'dist')
const RESET_PIN = process.env.RESET_PIN ?? ''
const DB_FILE = join(DATA_DIR, 'live.json')
const PHOTO_DIR = join(DATA_DIR, 'photos')
const POLL_MS = 25_000

let db: DB = createLiveSeed()
let version = 0
let epoch = randomBytes(6).toString('hex')
const waiters = new Set<{ res: ServerResponse; timer: NodeJS.Timeout }>()

// ───────────────────────── 저장 ─────────────────────────

async function load() {
  await mkdir(PHOTO_DIR, { recursive: true })
  try {
    const j = JSON.parse(await readFile(DB_FILE, 'utf8')) as DB
    if (j?.v === 1 && j.stores?.[LIVE_STORE_ID]) db = j
  } catch {
    db = createLiveSeed()
  }
}

let saveTimer: NodeJS.Timeout | null = null
function saveSoon() {
  if (saveTimer) return
  saveTimer = setTimeout(async () => {
    saveTimer = null
    try {
      const tmp = `${DB_FILE}.tmp`
      await writeFile(tmp, JSON.stringify(db))
      await rename(tmp, DB_FILE)
    } catch (e) {
      console.error('[live] save failed', e)
    }
  }, 300)
}

// ───────────────────────── 응답 도우미 ─────────────────────────

function snapshot() {
  return { v: version, epoch, now: Date.now(), db }
}

function send(res: ServerResponse, status: number, body: string | Buffer, type = 'application/json; charset=utf-8') {
  if (res.writableEnded) return
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' })
  res.end(body)
}

const json = (res: ServerResponse, status: number, obj: unknown) => send(res, status, JSON.stringify(obj))

function bump() {
  version++
  saveSoon()
  const body = JSON.stringify(snapshot())
  for (const w of waiters) {
    clearTimeout(w.timer)
    send(w.res, 200, body)
  }
  waiters.clear()
}

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > limit) throw new Error('too-large')
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks)
}

// ───────────────────────── 라이브 API ─────────────────────────

function change(fn: (d: DB) => void) {
  const next = produce(db, (d) => {
    fn(d as DB)
  })
  if (next !== db) {
    db = next
    bump()
  }
}

async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL) {
  const path = url.pathname.slice('/api/live'.length)

  if (req.method === 'GET' && path === '/state') {
    const since = Number(url.searchParams.get('since') ?? -1)
    const theirEpoch = url.searchParams.get('epoch') ?? ''
    if (theirEpoch !== epoch || since < version) return json(res, 200, snapshot())
    const w = {
      res,
      timer: setTimeout(() => {
        waiters.delete(w)
        send(res, 204, '')
      }, POLL_MS),
    }
    waiters.add(w)
    req.on('close', () => {
      clearTimeout(w.timer)
      waiters.delete(w)
    })
    return
  }

  if (req.method === 'POST' && path === '/op') {
    let body: { op?: unknown; args?: unknown; ids?: unknown }
    try {
      body = JSON.parse((await readBody(req, 256 * 1024)).toString('utf8'))
    } catch {
      return json(res, 400, { ok: false, error: '요청 형식이 올바르지 않아요.' })
    }
    const op = typeof body.op === 'string' ? body.op : ''
    const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === 'string').slice(0, 64) : []
    let result: unknown
    try {
      change((d) => {
        result = replayIds(ids, () => runOp(d, op, body.args, Date.now()))
      })
    } catch (e) {
      console.error('[live] op failed', op, e)
      result = { ok: false, code: 'server', error: '서버에서 처리하지 못했어요.' }
    }
    return json(res, 200, { ...snapshot(), result })
  }

  if (req.method === 'POST' && path === '/reset') {
    let body: { pin?: unknown; keepSettings?: unknown } = {}
    try {
      body = JSON.parse((await readBody(req, 8 * 1024)).toString('utf8') || '{}')
    } catch {
      /* 빈 본문 허용 */
    }
    if (RESET_PIN && body.pin !== RESET_PIN) return json(res, 403, { ok: false, error: 'PIN이 맞지 않아요.' })
    const now = Date.now()
    const fresh = createLiveSeed(now)
    const cur = db.stores[LIVE_STORE_ID]
    if (body.keepSettings !== false && cur) {
      // 매장 설정(이름·위치·테이블 수·메뉴·쿠폰·정책)은 테스트 데이터가 아니라서 남긴다
      fresh.stores[LIVE_STORE_ID] = { ...cur, base: fresh.stores[LIVE_STORE_ID].base, event: { ...cur.event, startedAt: now } }
    }
    db = fresh
    epoch = randomBytes(6).toString('hex')
    try {
      for (const f of await readdir(PHOTO_DIR)) await unlink(join(PHOTO_DIR, f))
    } catch {
      /* noop */
    }
    bump()
    console.log('[live] test data reset')
    return json(res, 200, { ok: true, ...snapshot() })
  }

  if (req.method === 'POST' && path === '/photo') {
    const type = String(req.headers['content-type'] ?? '')
    if (!type.startsWith('image/')) return json(res, 400, { ok: false, error: '사진 파일만 올릴 수 있어요.' })
    let buf: Buffer
    try {
      buf = await readBody(req, 3 * 1024 * 1024)
    } catch {
      return json(res, 413, { ok: false, error: '사진이 너무 커요. 3MB 아래로 올려주세요.' })
    }
    const name = `${Date.now().toString(36)}${randomBytes(4).toString('hex')}.jpg`
    await writeFile(join(PHOTO_DIR, name), buf)
    return json(res, 200, { ok: true, url: `/api/live/photos/${name}` })
  }

  if (req.method === 'GET' && path.startsWith('/photos/')) {
    const name = path.slice('/photos/'.length)
    if (!/^[a-z0-9]+\.jpg$/.test(name)) return send(res, 404, 'not found', 'text/plain')
    try {
      const buf = await readFile(join(PHOTO_DIR, name))
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' })
      return res.end(buf)
    } catch {
      return send(res, 404, 'not found', 'text/plain')
    }
  }

  return json(res, 404, { ok: false, error: '없는 주소예요.' })
}

// ───────────────────────── 정적 파일 (라이브 / 와 데모 /demo/) ─────────────────────────

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.gif': 'image/gif',
}
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt'])

async function serveStatic(req: IncomingMessage, res: ServerResponse, url: URL) {
  let p = decodeURIComponent(url.pathname)
  if (p === '/demo') {
    res.writeHead(301, { location: '/demo/' })
    return res.end()
  }
  if (p.startsWith('/demo/')) p = p.slice('/demo'.length)
  let file = resolve(STATIC_DIR, `.${normalize(p)}`)
  if (file !== STATIC_DIR && !file.startsWith(STATIC_DIR + sep)) return send(res, 403, 'forbidden', 'text/plain')
  let info = await stat(file).catch(() => null)
  if (!info || info.isDirectory()) {
    // 확장자가 없는 주소는 앱(index.html)으로
    if (extname(p) && !info?.isDirectory()) return send(res, 404, 'not found', 'text/plain')
    file = join(STATIC_DIR, 'index.html')
    info = await stat(file).catch(() => null)
    if (!info) return send(res, 500, 'dist/index.html 이 없어요. 먼저 빌드해 주세요.', 'text/plain; charset=utf-8')
  }
  const ext = extname(file)
  const headers: Record<string, string> = {
    'content-type': TYPES[ext] ?? 'application/octet-stream',
    'cache-control': file.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
  }
  const gzip = COMPRESS.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))
  // 영상은 부분 요청(Range)으로 받는다 (iOS Safari 는 이게 없으면 mp4 를 재생하지 않는다)
  const range = !gzip ? /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? '')) : null
  if (!gzip) headers['accept-ranges'] = 'bytes'
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : info.size - Number(range[2])
    let end = range[1] && range[2] ? Number(range[2]) : info.size - 1
    start = Math.max(0, start)
    end = Math.min(info.size - 1, end)
    if (start > end) {
      res.writeHead(416, { 'content-range': `bytes */${info.size}` })
      return res.end()
    }
    headers['content-range'] = `bytes ${start}-${end}/${info.size}`
    headers['content-length'] = String(end - start + 1)
    res.writeHead(206, headers)
    if (req.method === 'HEAD') return res.end()
    return createReadStream(file, { start, end }).pipe(res)
  }
  if (gzip) headers['content-encoding'] = 'gzip'
  else headers['content-length'] = String(info.size)
  res.writeHead(200, headers)
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(file)
  if (gzip) stream.pipe(createGzip()).pipe(res)
  else stream.pipe(res)
}

// ───────────────────────── 시작 ─────────────────────────

await load()

// 시간이 다 된 채팅방 닫기
setInterval(() => change((d) => void expireDue(d, Date.now())), 1000)

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname === '/api/health') return json(res, 200, { ok: true, version, epoch })
    if (url.pathname.startsWith('/api/live/')) return await handleApi(req, res, url)
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed', 'text/plain')
    return await serveStatic(req, res, url)
  } catch (e) {
    console.error('[server]', e)
    send(res, 500, JSON.stringify({ ok: false, error: '서버 오류가 났어요.' }))
  }
}).listen(PORT, () => {
  console.log(`[server] http://localhost:${PORT}  (live: /, demo: /demo/)  data: ${DATA_DIR}${RESET_PIN ? '  reset PIN on' : ''}`)
})
