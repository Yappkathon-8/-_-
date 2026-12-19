// 이름 붙은 상태 변경(op) 목록. 화면의 actions 와 라이브 서버가 같은 표를 쓴다.
//   폰: run('requestChat', {...}) → 화면에 먼저 반영 + 서버로 { op, args, ids } 전송
//   서버: OPS[op](db, args, now) 를 같은 ids 로 다시 실행해 진짜 기록을 만든다
// args 는 JSON 으로 오갈 수 있는 값만 쓴다.

import * as L from './logic'
import type { CouponKind, CouponTemplate, DB, GroupId, MenuItem, NotePaper, OrderLine, Policy, Store, StoreEvent, StoreId } from './types'

export const OPS = {
  joinTable: (d: DB, a: { storeId: StoreId; tableNo: number; profile: L.GroupProfile; id?: string }, now: number) => L.joinTable(d, a, now),
  updateGroup: (d: DB, a: { groupId: GroupId; patch: L.GroupPatch }) => L.updateGroup(d, a.groupId, a.patch),
  leaveTable: (d: DB, a: { groupId: GroupId }, now: number) => L.leaveTable(d, a.groupId, now),
  clearTable: (d: DB, a: { groupId: GroupId }, now: number) => L.leaveTable(d, a.groupId, now, 'staff'),
  postNote: (d: DB, a: { groupId: GroupId; text: string; showTable: boolean; toTable?: number; paper: NotePaper }, now: number) =>
    L.postNote(d, a, now),
  hideNote: (d: DB, a: { noteId: string; hidden: boolean }) => L.hideNote(d, a.noteId, a.hidden),
  reportNote: (d: DB, a: { noteId: string }) => L.reportNote(d, a.noteId),
  requestChat: (d: DB, a: { from: GroupId; to: GroupId }, now: number) => L.requestChat(d, a, now),
  cancelRequest: (d: DB, a: { requestId: string; by: GroupId }, now: number) => L.cancelRequest(d, a, now),
  respondRequest: (d: DB, a: { requestId: string; by: GroupId; accept: boolean }, now: number) => L.respondRequest(d, a, now),
  sendMessage: (d: DB, a: { roomId: string; from: GroupId; text: string }, now: number) => L.sendMessage(d, a, now),
  pressJoin: (d: DB, a: { roomId: string; by: GroupId }, now: number) => L.pressJoin(d, a, now),
  chooseSecondStore: (d: DB, a: { matchId: string; by: GroupId; storeId: StoreId }, now: number) => L.chooseSecondStore(d, a, now),
  endMatch: (d: DB, a: { matchId: string; by: GroupId }, now: number) => L.endMatch(d, a, now),
  redeemCoupon: (d: DB, a: { code: string; storeId: StoreId }, now: number) => L.redeemCoupon(d, a, now),
  staffOrder: (d: DB, a: { storeId: StoreId; tableNo: number; items: OrderLine[] }, now: number) => L.staffOrder(d, a, now),
  updatePolicy: (d: DB, a: { storeId: StoreId; patch: Partial<Policy> }) => L.updatePolicy(d, a.storeId, a.patch),
  updateMenuItem: (d: DB, a: { storeId: StoreId; menuId: string; patch: Partial<Omit<MenuItem, 'id'>> }) =>
    L.updateMenuItem(d, a.storeId, a.menuId, a.patch),
  addMenuItem: (d: DB, a: { storeId: StoreId; item: Omit<MenuItem, 'id'> }) => L.addMenuItem(d, a.storeId, a.item),
  removeMenuItem: (d: DB, a: { storeId: StoreId; menuId: string }) => L.removeMenuItem(d, a.storeId, a.menuId),
  updateCouponTemplate: (d: DB, a: { storeId: StoreId; kind: CouponKind; patch: Partial<CouponTemplate> }) =>
    L.updateCouponTemplate(d, a.storeId, a.kind, a.patch),
  updatePromo: (d: DB, a: { storeId: StoreId; promo: string }) => L.updatePromo(d, a.storeId, a.promo),
  updateEvent: (d: DB, a: { storeId: StoreId; patch: Partial<StoreEvent> }, now: number) => L.updateEvent(d, a.storeId, a.patch, now),
  updateStoreInfo: (d: DB, a: { storeId: StoreId; patch: Partial<Pick<Store, 'name' | 'category' | 'area' | 'address' | 'hours' | 'signature' | 'geo'>> }) =>
    L.updateStoreInfo(d, a.storeId, a.patch),
  setTableCount: (d: DB, a: { storeId: StoreId; count: number }) => L.setTableCount(d, a.storeId, a.count),
  markRead: (d: DB, a: { notiId: string }) => L.markRead(d, a.notiId),
  markAllRead: (d: DB, a: { groupId: GroupId }) => L.markAllRead(d, a.groupId),
  fastForwardRoom: (d: DB, a: { roomId: string; secondsLeft: number }, now: number) => L.fastForwardRoom(d, a.roomId, a.secondsLeft, now),
}

export type OpName = keyof typeof OPS
export type OpArgs<K extends OpName> = Parameters<(typeof OPS)[K]>[1]
export type OpResult<K extends OpName> = ReturnType<(typeof OPS)[K]>

/** 서버에서 쓰는 동적 호출 */
export function runOp(d: DB, op: string, args: unknown, now: number): unknown {
  const fn = (OPS as Record<string, (d: DB, a: unknown, now: number) => unknown>)[op]
  if (!fn) return { ok: false, code: 'unknown-op', error: '알 수 없는 요청이에요.' }
  return fn(d, args, now)
}
