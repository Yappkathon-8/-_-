// 저장소 접근. 아티팩트 같은 샌드박스에서는 storage 가 없거나 예외를 던질 수 있어 모두 try/catch.

import type { DB } from '../domain/types'

export const KEYS = {
  db: 'tabletree:db:v1',
  me: 'tabletree:me',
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
  return safeSession()?.getItem(KEYS.me) ?? undefined
}

export function saveMe(id: string | undefined) {
  const s = safeSession()
  if (!s) return
  if (id) s.setItem(KEYS.me, id)
  else s.removeItem(KEYS.me)
}

export function loadMarkers(): boolean {
  return safeLocal()?.getItem(KEYS.markers) !== '0'
}

export function saveMarkers(on: boolean) {
  try {
    safeLocal()?.setItem(KEYS.markers, on ? '1' : '0')
  } catch {
    /* noop */
  }
}
