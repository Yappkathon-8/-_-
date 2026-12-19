// 앱 전역 스토어. db 는 모두가 보는 데이터, me 는 이 기기(데모에서는 이 창)의 내 테이블.
//
// 화면 코드 사용법:
//   const db = useDB(s => s.db)               // 읽기 (필요하면 useMemo 로 셀렉터 계산)
//   const me = useMe()                          // 내 테이블(Group) 또는 undefined
//   const r = actions.requestChat(me.id, target.id)   // 쓰기 → Result (화면에 바로 반영)
//   if (!r.ok) toast(r.error)
//
// 모든 쓰기는 domain/ops.ts 의 이름 붙은 작업(op)으로 실행한다.
// - 데모: 이 브라우저 안에서만 바꾸고 창끼리 동기화(sync.ts)
// - 라이브: 화면에 먼저 반영하고 같은 op 를 서버로 보내, 서버가 돌려준 기록으로 맞춘다(live.ts)

import { produce } from 'immer'
import { create } from 'zustand'
import { IS_LIVE } from '../app/mode'
import { createLiveSeed } from '../data/liveSeed'
import { createSeed } from '../data/seed'
import { recordIds } from '../domain/ids'
import type * as L from '../domain/logic'
import { OPS, type OpArgs, type OpName, type OpResult } from '../domain/ops'
import type { CouponKind, CouponTemplate, DB, Group, GroupId, MenuItem, NotePaper, OrderLine, Policy, Result, Store, StoreEvent, StoreId } from '../domain/types'
import { nowMs } from '../lib/time'
import { loadDB, loadMarkers, loadMe, saveMarkers, saveMe } from './persist'

interface State {
  db: DB
  /** 이 기기(데모: 이 창)에서 "나"인 테이블(그룹) id */
  me?: GroupId
  /** 기획자 마커 표시 여부 (라이브에서는 항상 끔) */
  markers: boolean
}

export const useDB = create<State>(() => ({
  db: IS_LIVE ? createLiveSeed() : (loadDB() ?? createSeed()),
  me: loadMe(),
  markers: IS_LIVE ? false : loadMarkers(),
}))

/** immer draft 로 DB 를 바꾸고 결과를 돌려준다. 바뀐 게 없으면 상태를 건드리지 않는다. (데모·시뮬레이션용) */
export function apply<T>(fn: (d: DB, now: number) => T): T {
  let out!: T
  const prev = useDB.getState().db
  const now = nowMs()
  const next = produce(prev, (d) => {
    out = fn(d as DB, now)
  })
  if (next !== prev) useDB.setState({ db: next })
  return out
}

type Sender = (op: string, args: unknown, ids: string[]) => void
let sender: Sender | null = null

/** 라이브 연결(live.ts)이 서버로 op 를 보내는 함수를 등록한다 */
export function setOpSender(fn: Sender | null) {
  sender = fn
}

/** 이름 붙은 op 실행. 라이브면 화면에 먼저 반영하고 서버로도 보낸다. */
export function run<K extends OpName>(op: K, args: OpArgs<K>): OpResult<K> {
  const fn = OPS[op] as unknown as (d: DB, a: OpArgs<K>, now: number) => OpResult<K>
  if (!IS_LIVE || !sender) return apply((d, now) => fn(d, args, now))
  const now = nowMs()
  let out!: OpResult<K>
  let ids: string[] = []
  const prev = useDB.getState().db
  const next = produce(prev, (d) => {
    const r = recordIds(() => fn(d as DB, args, now))
    out = r.value
    ids = r.ids
  })
  if (next !== prev) useDB.setState({ db: next })
  const res = out as unknown as { ok?: boolean } | undefined
  // 화면에서 이미 실패한 요청은 서버에 보내지 않는다
  if (!res || res.ok !== false) sender(op, args, ids)
  return out
}

export function setMe(id: GroupId | undefined) {
  saveMe(id)
  useDB.setState({ me: id })
}

export function setMarkers(on: boolean) {
  if (IS_LIVE) return
  saveMarkers(on)
  useDB.setState({ markers: on })
}

/** 데모 데이터를 처음 상태로 (라이브는 live.ts 의 resetLive) */
export function resetDemo() {
  if (IS_LIVE) return
  setMe(undefined)
  useDB.setState({ db: createSeed() })
}

/** 내 테이블. 퇴장했거나 없으면 undefined. */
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
    const r = run('joinTable', { storeId, tableNo, profile })
    if (r.ok) setMe(r.value)
    return r
  },
  /** 같은 테이블 일행이 다른 폰으로 들어올 때: 이미 등록된 테이블을 내 테이블로 쓴다 */
  joinAsTeammate(groupId: GroupId): Result {
    const g = useDB.getState().db.groups[groupId]
    if (!g || !g.active) return { ok: false, code: 'no-group', error: '이 테이블은 지금 참여 중이 아니에요.' }
    setMe(groupId)
    return { ok: true, value: undefined }
  },
  updateGroup(groupId: GroupId, patch: L.GroupPatch): Result {
    return run('updateGroup', { groupId, patch })
  },
  leaveTable(groupId: GroupId): Result {
    const r = run('leaveTable', { groupId })
    if (r.ok && useDB.getState().me === groupId) setMe(undefined)
    return r
  },
  /** 매장용: 계산이 끝난 테이블 자리 정리 (그 테이블 손님 폰은 등록이 끝났다고 안내된다) */
  clearTable(groupId: GroupId): Result {
    return run('clearTable', { groupId })
  },
  postNote(groupId: GroupId, text: string, opts: { showTable: boolean; toTable?: number; paper: NotePaper }): Result<string> {
    return run('postNote', { groupId, text, ...opts })
  },
  hideNote(noteId: string, hidden: boolean): Result {
    return run('hideNote', { noteId, hidden })
  },
  reportNote(noteId: string): Result {
    return run('reportNote', { noteId })
  },
  /** 채팅 신청 = 크레딧을 쓰고 바로 채팅방이 열린다(거절·환불 없음). 값은 채팅방 id. */
  requestChat(from: GroupId, to: GroupId): Result<string> {
    return run('requestChat', { from, to })
  },
  cancelRequest(requestId: string, by: GroupId): Result {
    return run('cancelRequest', { requestId, by })
  },
  respondRequest(requestId: string, by: GroupId, accept: boolean): Result<string | undefined> {
    return run('respondRequest', { requestId, by, accept })
  },
  sendMessage(roomId: string, from: GroupId, text: string): Result<string> {
    return run('sendMessage', { roomId, from, text })
  },
  pressJoin(roomId: string, by: GroupId): Result<{ matched: boolean; matchId?: string }> {
    return run('pressJoin', { roomId, by })
  },
  chooseSecondStore(matchId: string, by: GroupId, storeId: StoreId): Result {
    return run('chooseSecondStore', { matchId, by, storeId })
  },
  /** 합석 끝내기 — 끝나면 두 테이블 모두 다시 다른 테이블과 채팅할 수 있다 */
  endMatch(matchId: string, by: GroupId): Result {
    return run('endMatch', { matchId, by })
  },
  redeemCoupon(code: string, storeId: StoreId) {
    return run('redeemCoupon', { code, storeId })
  },
  staffOrder(storeId: StoreId, tableNo: number, items: OrderLine[]) {
    return run('staffOrder', { storeId, tableNo, items })
  },
  updatePolicy(storeId: StoreId, patch: Partial<Policy>): Result {
    return run('updatePolicy', { storeId, patch })
  },
  updateMenuItem(storeId: StoreId, menuId: string, patch: Partial<Omit<MenuItem, 'id'>>): Result {
    return run('updateMenuItem', { storeId, menuId, patch })
  },
  addMenuItem(storeId: StoreId, item: Omit<MenuItem, 'id'>): Result<string> {
    return run('addMenuItem', { storeId, item })
  },
  removeMenuItem(storeId: StoreId, menuId: string): Result {
    return run('removeMenuItem', { storeId, menuId })
  },
  updateCouponTemplate(storeId: StoreId, kind: CouponKind, patch: Partial<CouponTemplate>): Result {
    return run('updateCouponTemplate', { storeId, kind, patch })
  },
  updatePromo(storeId: StoreId, promo: string): Result {
    return run('updatePromo', { storeId, promo })
  },
  updateEvent(storeId: StoreId, patch: Partial<StoreEvent>): Result {
    return run('updateEvent', { storeId, patch })
  },
  /** 매장 이름·주소·지도 좌표 등 */
  updateStoreInfo(storeId: StoreId, patch: Partial<Pick<Store, 'name' | 'category' | 'area' | 'address' | 'hours' | 'signature' | 'geo'>>): Result {
    return run('updateStoreInfo', { storeId, patch })
  },
  setTableCount(storeId: StoreId, count: number): Result {
    return run('setTableCount', { storeId, count })
  },
  markRead(notiId: string) {
    run('markRead', { notiId })
  },
  markAllRead(groupId: GroupId) {
    run('markAllRead', { groupId })
  },
  fastForwardRoom(roomId: string, secondsLeft: number): Result {
    return run('fastForwardRoom', { roomId, secondsLeft })
  },
}
