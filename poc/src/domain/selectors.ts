// 읽기 전용 계산. 화면에서는 useDB(s => sel(s.db, ...)) 대신 useMemo 와 함께 쓰는 것을 권장한다
// (셀렉터가 매번 새 배열을 만들기 때문).

import { normalizeCode } from './ids'
import type {
  ChatRequest,
  ChatRoom,
  Coupon,
  DB,
  Group,
  GroupId,
  Match,
  Member,
  MetaKey,
  Notification,
  Scope,
  Store,
  StoreId,
  TreeNote,
} from './types'

export function activeGroups(db: DB, storeId: StoreId): Group[] {
  return Object.values(db.groups)
    .filter((g) => g.active && g.storeId === storeId)
    .sort((a, b) => a.tableNo - b.tableNo)
}

export function groupAt(db: DB, storeId: StoreId, tableNo: number): Group | undefined {
  return Object.values(db.groups).find((g) => g.active && g.storeId === storeId && g.tableNo === tableNo)
}

export interface StoreLive {
  /** 지금 참여 중인 솔로 그룹(테이블) 수 */
  soloGroups: number
  people: number
  male: number
  female: number
  /** 오늘 합석 매칭 수 (시드 기준값 + 실시간) */
  matchesToday: number
  matchesTotal: number
  notes: number
  openChats: number
}

export function storeLive(db: DB, storeId: StoreId): StoreLive {
  const store = db.stores[storeId]
  const groups = activeGroups(db, storeId)
  let male = 0
  let female = 0
  for (const g of groups) for (const m of g.members) m.gender === '남' ? male++ : female++
  const live = Object.values(db.matches).filter((m) => m.storeId === storeId).length
  return {
    soloGroups: groups.length,
    people: male + female,
    male,
    female,
    matchesToday: (store?.base.matchesToday ?? 0) + live,
    matchesTotal: (store?.base.matchesTotal ?? 0) + live,
    notes: Object.values(db.notes).filter((n) => n.storeId === storeId && !n.hidden).length,
    openChats: Object.values(db.rooms).filter((r) => r.storeId === storeId && r.status === 'open').length,
  }
}

/** 홈: 오늘 전체 제휴 매장 매칭 수 (시우) */
export function globalMatchesToday(db: DB): number {
  return Object.keys(db.stores).reduce((sum, id) => sum + storeLive(db, id).matchesToday, 0)
}

export function storesSorted(db: DB): Store[] {
  return Object.values(db.stores).sort((a, b) => a.name.localeCompare(b.name, 'ko'))
}

export function notesOf(db: DB, storeId: StoreId, opts: { includeHidden?: boolean } = {}): TreeNote[] {
  return Object.values(db.notes)
    .filter((n) => n.storeId === storeId && (opts.includeHidden || !n.hidden))
    .sort((a, b) => a.createdAt - b.createdAt)
}

// ───────────────────────── 채팅 ─────────────────────────

export function roomsOf(db: DB, groupId: GroupId): ChatRoom[] {
  return Object.values(db.rooms)
    .filter((r) => r.a === groupId || r.b === groupId)
    .sort((a, b) => b.startedAt - a.startedAt)
}

export function otherSide(room: ChatRoom | Match, me: GroupId): GroupId {
  return room.a === me ? room.b : room.a
}

export function pendingIncoming(db: DB, groupId: GroupId): ChatRequest[] {
  return Object.values(db.requests)
    .filter((r) => r.to === groupId && r.status === 'pending')
    .sort((a, b) => a.createdAt - b.createdAt)
}

export function pendingOutgoing(db: DB, groupId: GroupId): ChatRequest[] {
  return Object.values(db.requests)
    .filter((r) => r.from === groupId && r.status === 'pending')
    .sort((a, b) => a.createdAt - b.createdAt)
}

export function requestsOf(db: DB, groupId: GroupId): ChatRequest[] {
  return Object.values(db.requests)
    .filter((r) => r.from === groupId || r.to === groupId)
    .sort((a, b) => b.createdAt - a.createdAt)
}

/** 두 테이블 사이의 열린 채팅방 */
export function openRoomWith(db: DB, a: GroupId, b: GroupId): ChatRoom | undefined {
  return Object.values(db.rooms).find(
    (r) => r.status === 'open' && ((r.a === a && r.b === b) || (r.a === b && r.b === a)),
  )
}

export function pendingBetween(db: DB, a: GroupId, b: GroupId): ChatRequest | undefined {
  return Object.values(db.requests).find(
    (r) => r.status === 'pending' && ((r.from === a && r.to === b) || (r.from === b && r.to === a)),
  )
}

export function matchesOf(db: DB, groupId: GroupId): Match[] {
  return Object.values(db.matches)
    .filter((m) => m.a === groupId || m.b === groupId)
    .sort((a, b) => b.at - a.at)
}

// ───────────────────────── 공개 범위 (시우 + 성빈) ─────────────────────────

export type Relation = 'self' | 'matched' | 'chat' | 'none'

/** viewer 테이블이 target 테이블과 어떤 관계인지. 채팅을 한 번이라도 했다면 'chat'. */
export function relation(db: DB, viewer: GroupId | undefined, target: GroupId): Relation {
  if (!viewer) return 'none'
  if (viewer === target) return 'self'
  const pair = (x: { a: GroupId; b: GroupId }) =>
    (x.a === viewer && x.b === target) || (x.a === target && x.b === viewer)
  if (Object.values(db.matches).some(pair)) return 'matched'
  if (Object.values(db.rooms).some(pair)) return 'chat'
  return 'none'
}

export function canSee(scope: Scope, rel: Relation): boolean {
  if (rel === 'self') return true
  switch (scope) {
    case 'public':
      return true
    case 'chat':
      return rel === 'chat' || rel === 'matched'
    case 'matched':
      return rel === 'matched'
    case 'private':
      return false
  }
}

export const META_LABEL: Record<MetaKey, string> = {
  instagram: '인스타그램',
  blog: '블로그',
  age: '나이',
  phone: '전화번호',
}

/** 보는 사람 기준으로 공개된 메타데이터만 돌려준다. */
export function visibleMeta(rel: Relation, member: Member): { key: MetaKey; label: string; value: string }[] {
  const out: { key: MetaKey; label: string; value: string }[] = []
  for (const key of Object.keys(META_LABEL) as MetaKey[]) {
    const f = member.meta[key]
    if (f && f.value.trim() && canSee(f.scope, rel)) out.push({ key, label: META_LABEL[key], value: f.value })
  }
  return out
}

// ───────────────────────── 쿠폰·크레딧·알림 ─────────────────────────

export function couponsOf(db: DB, groupId: GroupId): Coupon[] {
  return Object.values(db.coupons)
    .filter((c) => c.groupId === groupId)
    .sort((a, b) => b.issuedAt - a.issuedAt)
}

export type CouponState = 'ready' | 'used' | 'expired'
export function couponState(c: Coupon, now: number): CouponState {
  if (c.usedAt) return 'used'
  if (now >= c.expiresAt) return 'expired'
  return 'ready'
}

export function lookupCoupon(db: DB, code: string): Coupon | undefined {
  const n = normalizeCode(code)
  return Object.values(db.coupons).find((c) => c.code === n)
}

export function txsOf(db: DB, groupId: GroupId) {
  return db.txs.filter((x) => x.groupId === groupId)
}

export function notisOf(db: DB, groupId: GroupId): Notification[] {
  return Object.values(db.notis)
    .filter((n) => n.groupId === groupId)
    .sort((a, b) => b.at - a.at)
}

export function unreadCount(db: DB, groupId: GroupId): number {
  let n = 0
  for (const x of Object.values(db.notis)) if (x.groupId === groupId && !x.read) n++
  return n
}

// ───────────────────────── B2B 지표 (시우 성과 대시보드 + 예원 B2B 니즈) ─────────────────────────

export interface StoreKpis {
  joinedToday: number
  tableVisitsToday: number
  /** 이벤트 참여율 = 참여 테이블 / 방문 테이블 */
  participationRate: number
  matchesToday: number
  /** 매칭률 = 매칭된 테이블 / 참여 테이블 */
  matchRate: number
  couponsIssued: number
  couponsUsed: number
  couponUseRate: number
  inflow: number
  outflow: number
  creditOrders: number
  creditOrderAmount: number
  newGuestRate: number
}

export function storeKpis(db: DB, storeId: StoreId): StoreKpis {
  const s = db.stores[storeId]
  const groups = Object.values(db.groups).filter((g) => g.storeId === storeId)
  const joinedToday = s.base.joinedToday + groups.length
  const tableVisitsToday = Math.max(joinedToday, s.base.tableVisitsToday + groups.filter((g) => !g.isBot).length)
  const live = storeLive(db, storeId)
  const coupons = Object.values(db.coupons).filter((c) => c.storeId === storeId)
  const couponsIssued = s.base.couponsIssued + coupons.length
  const couponsUsed = s.base.couponsUsed + coupons.filter((c) => c.usedAt).length
  const matches = Object.values(db.matches)
  const orders = db.orders.filter((o) => o.storeId === storeId && o.credits > 0)
  return {
    joinedToday,
    tableVisitsToday,
    participationRate: tableVisitsToday ? joinedToday / tableVisitsToday : 0,
    matchesToday: live.matchesToday,
    matchRate: joinedToday ? Math.min(1, (live.matchesToday * 2) / joinedToday) : 0,
    couponsIssued,
    couponsUsed,
    couponUseRate: couponsIssued ? couponsUsed / couponsIssued : 0,
    inflow: s.base.inflow + matches.filter((m) => m.second?.storeId === storeId).length,
    outflow: s.base.outflow + matches.filter((m) => m.storeId === storeId && m.second).length,
    creditOrders: s.base.creditOrders + orders.length,
    creditOrderAmount: s.base.creditOrderAmount + orders.reduce((sum, o) => sum + o.amount, 0),
    newGuestRate: s.base.newGuestRate,
  }
}

/** 지도 좌표 거리 → 대략적인 도보 거리(m). 지도 1단위 ≈ 2.4m */
export function walkMeters(a: Store, b: Store | { map: { x: number; y: number } }): number {
  const dx = a.map.x - b.map.x
  const dy = a.map.y - b.map.y
  return Math.round(Math.hypot(dx, dy) * 2.4)
}

export function walkMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / 70))
}

/** 지금 합석 중인 매칭 (2차 수정사항). 합석 중인 테이블은 채팅을 걸거나 받을 수 없다. */
export function activeMatchOf(db: DB, groupId: GroupId): Match | undefined {
  for (const m of Object.values(db.matches)) {
    if (m.endedAt || (m.a !== groupId && m.b !== groupId)) continue
    if (db.groups[m.a]?.active && db.groups[m.b]?.active) return m
  }
  return undefined
}

export const isJoined = (db: DB, groupId: GroupId) => !!activeMatchOf(db, groupId)
