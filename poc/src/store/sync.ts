// 창 간 동기화 (PoC 보완 P3: 같은 브라우저 창 두 개로 2기기 시연).
// - 내 창에서 db 가 바뀌면 localStorage 에 저장하고 BroadcastChannel 로 전체 db 를 보낸다.
// - 다른 창의 db 를 받으면 그대로 교체한다(마지막 쓰기 우선).
// - 리더 창 하나만 만료 처리와 봇 시뮬레이션을 돌린다(isLeader).

import { IS_LIVE } from '../app/mode'
import type { DB } from '../domain/types'
import { KEYS, safeLocal, saveDBSoon } from './persist'
import { useDB } from './useDB'

export const WINDOW_ID = Math.random().toString(36).slice(2, 10)
/** 창끼리 주고받는 데이터 형식 버전. 형식이 바뀌면 올린다. */
const SYNC_VER = 2

let channel: BroadcastChannel | undefined
let applyingRemote = false
let leader = false

export function isLeader() {
  return leader
}

function electLeader() {
  const ls = safeLocal()
  if (!ls) {
    leader = true
    return
  }
  try {
    const now = Date.now()
    const cur = JSON.parse(ls.getItem(KEYS.leader) ?? 'null') as { id: string; ts: number } | null
    if (!cur || cur.id === WINDOW_ID || now - cur.ts > 4500) {
      ls.setItem(KEYS.leader, JSON.stringify({ id: WINDOW_ID, ts: now }))
      leader = true
    } else {
      leader = false
    }
  } catch {
    leader = true
  }
}

/** 데모 전용. 라이브는 서버가 동기화한다(live.ts). */
export function startSync() {
  if (IS_LIVE) return
  try {
    channel = new BroadcastChannel('tabletree')
    channel.onmessage = (e: MessageEvent<{ t: 'db'; db: DB; from: string; ver?: number }>) => {
      if (e.data?.t !== 'db' || e.data.from === WINDOW_ID) return
      // 예전 버전 화면이 열려 있는 창의 데이터는 받지 않는다 (형식이 달라 화면이 초기화될 수 있다)
      if (e.data.ver !== SYNC_VER || !Object.values(e.data.db?.stores ?? {}).every((st) => st.geo)) return
      applyingRemote = true
      useDB.setState({ db: e.data.db })
      applyingRemote = false
    }
  } catch {
    channel = undefined
  }

  useDB.subscribe((s, prev) => {
    if (s.db === prev.db) return
    saveDBSoon(s.db)
    if (!applyingRemote) {
      try {
        channel?.postMessage({ t: 'db', db: s.db, from: WINDOW_ID, ver: SYNC_VER })
      } catch {
        /* noop */
      }
    }
  })

  electLeader()
  window.setInterval(electLeader, 1500)
  window.addEventListener('beforeunload', () => {
    if (!leader) return
    try {
      safeLocal()?.removeItem(KEYS.leader)
    } catch {
      /* noop */
    }
  })
}

/** 열린 창이 여러 개인지 (시연 가이드 표시용) — BroadcastChannel 이 있으면 동기화 가능 */
export function canSyncWindows() {
  return !!channel
}
