// 앱 전역 스토어. db 는 모든 창이 공유(sync.ts), me 와 markers 는 창마다 따로.
//
// 화면 코드 사용법:
//   const db = useDB(s => s.db)               // 읽기 (필요하면 useMemo 로 셀렉터 계산)
//   const me = useMe()                          // 이 창의 내 테이블(Group) 또는 undefined
//   const r = actions.requestChat(me.id, target.id)   // 쓰기 → Result
//   if (!r.ok) toast(r.error)
//
// 새 상태 변경이 필요하면 domain/logic.ts 에 순수 함수를 추가하고 여기서 apply 로 감싼다.

import { produce } from 'immer'
import { create } from 'zustand'
import * as L from '../domain/logic'
import type { CouponKind, CouponTemplate, DB, Group, GroupId, MenuItem, NotePaper, OrderLine, Policy, Result, StoreEvent, StoreId } from '../domain/types'
import { createSeed } from '../data/seed'
import { loadDB, loadMarkers, loadMe, saveMarkers, saveMe } from './persist'

interface State {
  db: DB
  /** 이 창에서 "나"인 테이블(그룹) id */
  me?: GroupId
  /** 기획자 마커 표시 여부 */
  markers: boolean
}

export const useDB = create<State>(() => ({
  db: loadDB() ?? createSeed(),
  me: loadMe(),
  markers: loadMarkers(),
}))

/** immer draft 로 DB 를 바꾸고 결과를 돌려준다. 바뀐 게 없으면 상태를 건드리지 않는다. */
export function apply<T>(fn: (d: DB, now: number) => T): T {
  let out!: T
  const prev = useDB.getState().db
  const next = produce(prev, (d) => {
    out = fn(d as DB, Date.now())
  })
  if (next !== prev) useDB.setState({ db: next })
  return out
}

export function setMe(id: GroupId | undefined) {
  saveMe(id)
  useDB.setState({ me: id })
}

export function setMarkers(on: boolean) {
  saveMarkers(on)
  useDB.setState({ markers: on })
}

export function resetDemo() {
  setMe(undefined)
  useDB.setState({ db: createSeed() })
}

/** 이 창의 내 테이블. 퇴장했거나 없으면 undefined. */
export function useMe(): Group | undefined {
  return useDB((s) => {
    const g = s.me ? s.db.groups[s.me] : undefined
    return g && g.active ? g : undefined
  })
}

export function getMe(): Group | undefined {
  const s = useDB.getState()
  const g = s.me ? s.db.groups[s.me] : undefined
  return g && g.active ? g : undefined
}

export function useStore(storeId: StoreId | undefined) {
  return useDB((s) => (storeId ? s.db.stores[storeId] : undefined))
}

export function useMarkers() {
  return useDB((s) => s.markers)
}

/** 화면에서 호출하는 액션. 모두 Result 를 돌려준다. */
export const actions = {
  joinTable(storeId: StoreId, tableNo: number, profile: L.GroupProfile): Result<GroupId> {
    const r = apply((d, now) => L.joinTable(d, { storeId, tableNo, profile }, now))
    if (r.ok) setMe(r.value)
    return r
  },
  updateGroup(groupId: GroupId, patch: Partial<L.GroupProfile>): Result {
    return apply((d) => L.updateGroup(d, groupId, patch))
  },
  leaveTable(groupId: GroupId): Result {
    const r = apply((d, now) => L.leaveTable(d, groupId, now))
    if (r.ok && useDB.getState().me === groupId) setMe(undefined)
    return r
  },
  postNote(groupId: GroupId, text: string, opts: { showTable: boolean; toTable?: number; paper: NotePaper }): Result<string> {
    return apply((d, now) => L.postNote(d, { groupId, text, ...opts }, now))
  },
  hideNote(noteId: string, hidden: boolean): Result {
    return apply((d) => L.hideNote(d, noteId, hidden))
  },
  reportNote(noteId: string): Result {
    return apply((d) => L.reportNote(d, noteId))
  },
  requestChat(from: GroupId, to: GroupId): Result<string> {
    return apply((d, now) => L.requestChat(d, { from, to }, now))
  },
  cancelRequest(requestId: string, by: GroupId): Result {
    return apply((d, now) => L.cancelRequest(d, { requestId, by }, now))
  },
  respondRequest(requestId: string, by: GroupId, accept: boolean): Result<string | undefined> {
    return apply((d, now) => L.respondRequest(d, { requestId, by, accept }, now))
  },
  sendMessage(roomId: string, from: GroupId, text: string): Result<string> {
    return apply((d, now) => L.sendMessage(d, { roomId, from, text }, now))
  },
  pressJoin(roomId: string, by: GroupId): Result<{ matched: boolean; matchId?: string }> {
    return apply((d, now) => L.pressJoin(d, { roomId, by }, now))
  },
  chooseSecondStore(matchId: string, by: GroupId, storeId: StoreId): Result {
    return apply((d, now) => L.chooseSecondStore(d, { matchId, by, storeId }, now))
  },
  redeemCoupon(code: string, storeId: StoreId) {
    return apply((d, now) => L.redeemCoupon(d, { code, storeId }, now))
  },
  staffOrder(storeId: StoreId, tableNo: number, items: OrderLine[]) {
    return apply((d, now) => L.staffOrder(d, { storeId, tableNo, items }, now))
  },
  updatePolicy(storeId: StoreId, patch: Partial<Policy>): Result {
    return apply((d) => L.updatePolicy(d, storeId, patch))
  },
  updateMenuItem(storeId: StoreId, menuId: string, patch: Partial<Omit<MenuItem, 'id'>>): Result {
    return apply((d) => L.updateMenuItem(d, storeId, menuId, patch))
  },
  addMenuItem(storeId: StoreId, item: Omit<MenuItem, 'id'>): Result<string> {
    return apply((d) => L.addMenuItem(d, storeId, item))
  },
  removeMenuItem(storeId: StoreId, menuId: string): Result {
    return apply((d) => L.removeMenuItem(d, storeId, menuId))
  },
  updateCouponTemplate(storeId: StoreId, kind: CouponKind, patch: Partial<CouponTemplate>): Result {
    return apply((d) => L.updateCouponTemplate(d, storeId, kind, patch))
  },
  updatePromo(storeId: StoreId, promo: string): Result {
    return apply((d) => L.updatePromo(d, storeId, promo))
  },
  updateEvent(storeId: StoreId, patch: Partial<StoreEvent>): Result {
    return apply((d, now) => L.updateEvent(d, storeId, patch, now))
  },
  markRead(notiId: string) {
    apply((d) => L.markRead(d, notiId))
  },
  markAllRead(groupId: GroupId) {
    apply((d) => L.markAllRead(d, groupId))
  },
  fastForwardRoom(roomId: string, secondsLeft: number): Result {
    return apply((d, now) => L.fastForwardRoom(d, roomId, secondsLeft, now))
  },
}
