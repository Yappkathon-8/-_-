// 저장소 접근. 샌드박스에서는 storage 가 없거나 예외를 던질 수 있어 모두 try/catch.
// - 데모: db 는 localStorage(창끼리 공유), 내 테이블은 sessionStorage(창마다 다른 테이블 = 2기기 시연)
// - 라이브: db 는 서버에서 받는다. 내 테이블은 localStorage(이 폰에서 다시 열어도 이어지게)

import { IS_LIVE } from '../app/mode'
import type { DB } from '../domain/types'

export const KEYS = {
  db: 'tabletree:db:v2',
  me: 'tabletree:me',
  liveMe: 'tabletree:live:me',
  markers: 'tabletree:markers',
  leader: 'tabletree:leader',
} as const

export function safeLocal(): Storage | undefined {
  try {
    const s = window.localStorage
    s.getItem('x')
    return s
  } catch {
    return undefined
  }
}

export function safeSession(): Storage | undefined {
  try {
    const s = window.sessionStorage
    s.getItem('x')
    return s
  } catch {
    return undefined
  }
}

export function loadDB(): DB | undefined {
  try {
    const raw = safeLocal()?.getItem(KEYS.db)
    if (!raw) return undefined
    const db = JSON.parse(raw) as DB
    if (db?.v !== 1 || !db.stores || !db.groups) return undefined
    if (!Object.values(db.stores).every((s) => s.geo)) return undefined
    return db
  } catch {
    return undefined
  }
}

let saveTimer: number | undefined
export function saveDBSoon(db: DB) {
  if (saveTimer) window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    try {
      safeLocal()?.setItem(KEYS.db, JSON.stringify(db))
    } catch {
      /* 용량 초과 등은 무시 — 데모 데이터일 뿐 */
    }
  }, 250)
}

export function clearDB() {
  try {
    safeLocal()?.removeItem(KEYS.db)
  } catch {
    /* noop */
  }
}

export function loadMe(): string | undefined {
  try {
    return (IS_LIVE ? safeLocal()?.getItem(KEYS.liveMe) : safeSession()?.getItem(KEYS.me)) ?? undefined
  } catch {
    return undefined
  }
}

export function saveMe(id: string | undefined) {
  try {
    const s = IS_LIVE ? safeLocal() : safeSession()
    const key = IS_LIVE ? KEYS.liveMe : KEYS.me
    if (!s) return
    if (id) s.setItem(key, id)
    else s.removeItem(key)
  } catch {
    /* noop */
  }
}

/** 기획자 마커는 기본으로 숨긴다 (데모의 상단 바에서만 켤 수 있다) */
export function loadMarkers(): boolean {
  return safeLocal()?.getItem(KEYS.markers) === '1'
}

export function saveMarkers(on: boolean) {
  try {
    safeLocal()?.setItem(KEYS.markers, on ? '1' : '0')
  } catch {
    /* noop */
  }
}
