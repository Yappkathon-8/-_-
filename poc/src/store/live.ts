// 라이브 모드 연결 — 얍식당의 모든 폰이 서버(/api/live) 하나의 데이터를 본다.
// - 받기: 롱폴링. GET /state?since=버전 은 데이터가 바뀌면 바로, 아니면 25초 뒤 204 로 돌아온다.
//   (WebSocket 이 아니라서 nginx 리버스 프록시 설정을 따로 바꿀 필요가 없다)
// - 보내기: POST /op { op, args, ids } — 화면에서 먼저 실행한 op 를 순서대로 보낸다.
// - 서버가 다시 켜지거나 데이터를 지우면 epoch 가 바뀌어 받은 데이터로 통째로 바꾼다.

import { create } from 'zustand'
import type { DB, Result } from '../domain/types'
import { setClockSkew } from '../lib/time'
import { toast } from '../lib/toast'
import { setOpSender, useDB } from './useDB'

export const LIVE_API = '/api/live'

export type LiveStatus = 'connecting' | 'online' | 'offline'
export const useLive = create<{ status: LiveStatus; ready: boolean }>(() => ({ status: 'connecting', ready: false }))

interface Snapshot {
  v: number
  epoch: string
  now: number
  db: DB
}

let version = -1
let epoch = ''
let started = false
let queue: Promise<void> = Promise.resolve()

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

function adopt(j: Snapshot, sentAt: number) {
  setClockSkew(j.now - (sentAt + Date.now()) / 2)
  if (j.epoch !== epoch || j.v > version) {
    epoch = j.epoch
    version = j.v
    useDB.setState({ db: j.db })
  }
  if (!useLive.getState().ready) useLive.setState({ ready: true })
}

function setStatus(status: LiveStatus) {
  if (useLive.getState().status !== status) useLive.setState({ status })
}

async function poll() {
  for (;;) {
    const sentAt = Date.now()
    try {
      const res = await fetch(`${LIVE_API}/state?since=${version}&epoch=${encodeURIComponent(epoch)}`, { cache: 'no-store' })
      if (res.status === 200) {
        adopt((await res.json()) as Snapshot, sentAt)
        setStatus('online')
      } else if (res.status === 204) {
        setStatus('online')
      } else {
        setStatus('offline')
        await sleep(2000)
      }
    } catch {
      setStatus('offline')
      await sleep(2000)
    }
  }
}

function sendOp(op: string, args: unknown, ids: string[]) {
  queue = queue.then(async () => {
    const sentAt = Date.now()
    try {
      const res = await fetch(`${LIVE_API}/op`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ op, args, ids }),
      })
      const j = (await res.json()) as Snapshot & { result?: { ok?: boolean; error?: string } }
      if (j.db) adopt(j, sentAt)
      if (j.result && j.result.ok === false) toast(j.result.error ?? '요청을 처리하지 못했어요.', 'error')
    } catch {
      setStatus('offline')
      toast('서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.', 'error')
    }
  })
}

export function startLive() {
  if (started) return
  started = true
  setOpSender(sendOp)
  void poll()
}

/** 관리자: 테스트 데이터 지우기. 서버에 RESET_PIN 이 정해져 있으면 pin 이 맞아야 한다. */
export async function resetLive(pin?: string, keepSettings = true): Promise<Result> {
  const sentAt = Date.now()
  try {
    const res = await fetch(`${LIVE_API}/reset`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pin, keepSettings }),
    })
    const j = (await res.json()) as Partial<Snapshot> & { ok: boolean; error?: string }
    if (!j.ok) return { ok: false, code: 'reset', error: j.error ?? '지우지 못했어요.' }
    if (j.db && j.epoch !== undefined && j.v !== undefined && j.now !== undefined) adopt(j as Snapshot, sentAt)
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, code: 'network', error: '서버에 연결하지 못했어요.' }
  }
}

/** 사진 올리기 (이미 줄인 JPEG). 돌려주는 값은 사진 주소. */
export async function uploadPhoto(blob: Blob): Promise<Result<string>> {
  try {
    const res = await fetch(`${LIVE_API}/photo`, { method: 'POST', headers: { 'content-type': blob.type || 'image/jpeg' }, body: blob })
    const j = (await res.json()) as { ok: boolean; url?: string; error?: string }
    if (!j.ok || !j.url) return { ok: false, code: 'upload', error: j.error ?? '사진을 올리지 못했어요.' }
    return { ok: true, value: j.url }
  } catch {
    return { ok: false, code: 'network', error: '서버에 연결하지 못했어요.' }
  }
}
