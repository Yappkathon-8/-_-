// 상태 전이 순수 함수 모음. 모두 immer draft(DB)를 받아 직접 수정하고 Result 를 돌려준다.
// 화면은 이 함수들을 store/useDB 의 액션으로만 호출한다.
// 반환값에는 draft 객체를 넣지 않는다(produce 가 끝나면 무효화된다). 문자열·숫자·복사본만 돌려준다.

import { newCouponCode, newId, normalizeCode } from './ids'
import { MESSAGE_MAX, NOTE_MAX, POLICY_LIMITS } from './policy'
import type {
  ActivityKind,
  ChatRoom,
  Coupon,
  CouponKind,
  CouponTemplate,
  CreditReason,
  DB,
  Group,
  GroupId,
  MenuItem,
  NotePaper,
  NotiKind,
  Notification,
  OrderLine,
  Policy,
  Result,
  StoreEvent,
  StoreId,
} from './types'

// ───────────────────────── 공통 도우미 ─────────────────────────

const ok = <T>(value: T): Result<T> => ({ ok: true, value })
const fail = (code: string, error: string): Result<never> => ({ ok: false, code, error })

const MAX_EVENTS = 200

export function pushEvent(d: DB, storeId: StoreId, kind: ActivityKind, text: string, now: number) {
  d.events.unshift({ id: newId('ev'), storeId, kind, text, at: now })
  if (d.events.length > MAX_EVENTS) d.events.length = MAX_EVENTS
}

export function notify(
  d: DB,
  groupId: GroupId,
  kind: NotiKind,
  title: string,
  body: string,
  now: number,
  buzz: boolean,
  ref?: Notification['ref'],
) {
  const g = d.groups[groupId]
  if (!g || g.isBot) return // 봇 테이블은 알림을 볼 사람이 없다
  const id = newId('n')
  d.notis[id] = { id, groupId, kind, title, body, at: now, read: false, buzz, ref }
}

function addTx(d: DB, groupId: GroupId, delta: number, reason: CreditReason, now: number, note?: string) {
  const g = d.groups[groupId]
  if (!g) return
  g.credits += delta
  d.txs.unshift({ id: newId('tx'), groupId, storeId: g.storeId, delta, reason, at: now, note })
}

export function activeGroupAt(d: DB, storeId: StoreId, tableNo: number): Group | undefined {
  for (const g of Object.values(d.groups)) {
    if (g.active && g.storeId === storeId && g.tableNo === tableNo) return g
  }
  return undefined
}

const t = (no: number) => `${no}번 테이블`

function pairKey(a: GroupId, b: GroupId) {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

function openRoomBetween(d: DB, a: GroupId, b: GroupId): ChatRoom | undefined {
  const k = pairKey(a, b)
  return Object.values(d.rooms).find((r) => r.status === 'open' && pairKey(r.a, r.b) === k)
}

function systemMessage(room: ChatRoom, text: string, now: number) {
  room.messages.push({ id: newId('m'), from: 'system', text, at: now })
}

// ───────────────────────── 입장·프로필 ─────────────────────────

export type GroupProfile = Pick<
  Group,
  'members' | 'ornament' | 'answers' | 'interests' | 'mood' | 'intro' | 'budget' | 'goal'
>

/** 테이블 QR 로 들어와 그룹 등록 (초안 QR 진입 + 대현 어필 + 시우 어필 + 성빈 아바타) */
export function joinTable(
  d: DB,
  args: { storeId: StoreId; tableNo: number; profile: GroupProfile; isBot?: boolean; id?: string },
  now: number,
): Result<GroupId> {
  const store = d.stores[args.storeId]
  if (!store) return fail('no-store', '없는 매장이에요.')
  if (!store.tables.some((s) => s.no === args.tableNo)) return fail('no-table', '이 매장에 없는 테이블 번호예요.')
  if (!store.event.active) return fail('no-event', '지금은 이 매장의 트리 이벤트가 열려 있지 않아요.')
  if (activeGroupAt(d, args.storeId, args.tableNo))
    return fail('occupied', `${t(args.tableNo)}은 이미 참여 중이에요.`)
  if (args.profile.members.length === 0) return fail('no-members', '인원을 1명 이상 입력해주세요.')
  const id = args.id ?? newId('g')
  d.groups[id] = {
    id,
    storeId: args.storeId,
    tableNo: args.tableNo,
    createdAt: now,
    active: true,
    isBot: !!args.isBot,
    ...args.profile,
    credits: 0,
  }
  if (store.policy.entryCredits > 0) addTx(d, id, store.policy.entryCredits, 'entry', now, '입장 무료 크레딧')
  pushEvent(d, args.storeId, 'join', `${t(args.tableNo)}이 트리에 오너먼트를 걸었어요`, now)
  return ok(id)
}

export function updateGroup(d: DB, groupId: GroupId, patch: Partial<GroupProfile>): Result {
  const g = d.groups[groupId]
  if (!g) return fail('no-group', '테이블 정보를 찾을 수 없어요.')
  Object.assign(g, patch)
  return ok(undefined)
}

/** 퇴장. 대기 중인 신청은 취소·환불하고 열린 채팅은 닫는다. */
export function leaveTable(d: DB, groupId: GroupId, now: number): Result {
  const g = d.groups[groupId]
  if (!g || !g.active) return fail('no-group', '이미 퇴장한 테이블이에요.')
  g.active = false
  for (const r of Object.values(d.requests)) {
    if (r.status === 'pending' && (r.from === groupId || r.to === groupId)) {
      r.status = 'cancelled'
      if (!r.refunded) {
        addTx(d, r.from, r.cost, 'refund', now, '상대 테이블 퇴장으로 환불')
        r.refunded = true
      }
    }
  }
  for (const room of Object.values(d.rooms)) {
    if (room.status === 'open' && (room.a === groupId || room.b === groupId)) {
      room.status = 'ended'
      systemMessage(room, `${t(g.tableNo)}이 퇴장해서 대화가 끝났어요.`, now)
    }
  }
  pushEvent(d, g.storeId, 'leave', `${t(g.tableNo)}이 퇴장했어요`, now)
  return ok(undefined)
}

// ───────────────────────── 트리 쪽지 (결정 3·4·8) ─────────────────────────

export function postNote(
  d: DB,
  args: { groupId: GroupId; text: string; showTable: boolean; toTable?: number; paper: NotePaper },
  now: number,
): Result<string> {
  const g = d.groups[args.groupId]
  if (!g || !g.active) return fail('no-group', '테이블 등록 후에 쪽지를 걸 수 있어요.')
  const text = args.text.trim()
  if (!text) return fail('empty', '쪽지 내용을 적어주세요.')
  if (text.length > NOTE_MAX) return fail('long', `쪽지는 ${NOTE_MAX}자까지 쓸 수 있어요.`)
  const store = d.stores[g.storeId]
  if (args.toTable !== undefined) {
    if (!store.tables.some((s) => s.no === args.toTable)) return fail('no-table', '없는 테이블을 지목했어요.')
    if (args.toTable === g.tableNo) return fail('self', '우리 테이블은 지목할 수 없어요.')
  }
  const id = newId('note')
  d.notes[id] = {
    id,
    storeId: g.storeId,
    groupId: g.id,
    fromTable: g.tableNo,
    showTable: args.showTable,
    toTable: args.toTable,
    text,
    paper: args.paper,
    createdAt: now,
    hidden: false,
    reports: 0,
  }
  const who = args.showTable ? `${t(g.tableNo)}이` : '누군가가'
  pushEvent(d, g.storeId, 'note', `${who} 트리에 쪽지를 걸었어요`, now)
  if (args.toTable !== undefined) {
    const target = activeGroupAt(d, g.storeId, args.toTable)
    if (target) {
      notify(
        d,
        target.id,
        'note-tag',
        '트리에 우리 테이블을 지목한 쪽지가 걸렸어요',
        `“${text}” ${args.showTable ? `— ${t(g.tableNo)}` : '— 익명'}`,
        now,
        true,
        { noteId: id },
      )
    }
  }
  return ok(id)
}

export function hideNote(d: DB, noteId: string, hidden: boolean): Result {
  const n = d.notes[noteId]
  if (!n) return fail('no-note', '없는 쪽지예요.')
  n.hidden = hidden
  return ok(undefined)
}

export function reportNote(d: DB, noteId: string): Result {
  const n = d.notes[noteId]
  if (!n) return fail('no-note', '없는 쪽지예요.')
  n.reports += 1
  return ok(undefined)
}

// ───────────────────────── 크레딧 채팅 (결정 3·4·7) ─────────────────────────

export function requestChat(d: DB, args: { from: GroupId; to: GroupId }, now: number): Result<string> {
  const a = d.groups[args.from]
  const b = d.groups[args.to]
  if (!a || !a.active) return fail('no-group', '테이블 등록 후에 채팅을 신청할 수 있어요.')
  if (!b || !b.active) return fail('no-target', '상대 테이블이 지금 참여 중이 아니에요.')
  if (a.id === b.id) return fail('self', '우리 테이블에는 신청할 수 없어요.')
  if (a.storeId !== b.storeId) return fail('other-store', '같은 매장 안의 테이블에만 신청할 수 있어요.')
  const k = pairKey(a.id, b.id)
  const pending = Object.values(d.requests).find((r) => r.status === 'pending' && pairKey(r.from, r.to) === k)
  if (pending)
    return fail('pending', pending.from === a.id ? '이미 답을 기다리는 신청이 있어요.' : `${t(b.tableNo)}이 먼저 채팅을 신청했어요. 채팅 탭에서 수락해보세요.`)
  if (openRoomBetween(d, a.id, b.id)) return fail('open', '이미 대화 중인 테이블이에요.')
  const policy = d.stores[a.storeId].policy
  if (a.credits < policy.chatCost)
    return fail('credits', `크레딧이 부족해요. 채팅 1회에 ${policy.chatCost}크레딧이 필요해요.`)
  addTx(d, a.id, -policy.chatCost, 'chat', now, `${t(b.tableNo)}에 채팅 신청`)
  const id = newId('req')
  d.requests[id] = {
    id,
    storeId: a.storeId,
    from: a.id,
    to: b.id,
    createdAt: now,
    expiresAt: now + policy.requestTimeoutSec * 1000,
    status: 'pending',
    cost: policy.chatCost,
    refunded: false,
  }
  notify(
    d,
    b.id,
    'chat-request',
    `${t(a.tableNo)}이 채팅을 신청했어요`,
    `${policy.chatMinutes}분 동안 두 테이블만 보는 채팅이에요. ${policy.requestTimeoutSec}초 안에 수락하거나 거절해주세요.`,
    now,
    true,
    { requestId: id },
  )
  pushEvent(d, a.storeId, 'chat', `${t(a.tableNo)}이 ${t(b.tableNo)}에 채팅을 신청했어요`, now)
  return ok(id)
}

function refund(d: DB, requestId: string, now: number, note: string) {
  const r = d.requests[requestId]
  if (!r || r.refunded) return
  addTx(d, r.from, r.cost, 'refund', now, note)
  r.refunded = true
}

/** 신청자가 대기 중인 신청을 취소 (PoC 보완: 취소도 환불) */
export function cancelRequest(d: DB, args: { requestId: string; by: GroupId }, now: number): Result {
  const r = d.requests[args.requestId]
  if (!r || r.status !== 'pending') return fail('not-pending', '이미 처리된 신청이에요.')
  if (r.from !== args.by) return fail('forbidden', '신청한 테이블만 취소할 수 있어요.')
  r.status = 'cancelled'
  refund(d, r.id, now, '신청 취소 환불')
  const from = d.groups[r.from]
  notify(d, r.to, 'chat-cancelled', `${t(from.tableNo)}이 채팅 신청을 취소했어요`, '', now, false, { requestId: r.id })
  return ok(undefined)
}

export function respondRequest(
  d: DB,
  args: { requestId: string; by: GroupId; accept: boolean },
  now: number,
): Result<string | undefined> {
  const r = d.requests[args.requestId]
  if (!r || r.status !== 'pending') return fail('not-pending', '이미 처리된 신청이에요.')
  if (r.to !== args.by) return fail('forbidden', '신청받은 테이블만 답할 수 있어요.')
  const from = d.groups[r.from]
  const to = d.groups[r.to]
  if (now >= r.expiresAt) {
    expireRequest(d, r.id, now)
    return fail('expired', '응답 시간이 지나서 신청이 만료됐어요.')
  }
  if (!from?.active) {
    r.status = 'cancelled'
    refund(d, r.id, now, '상대 테이블 퇴장으로 환불')
    return fail('gone', '신청한 테이블이 퇴장했어요.')
  }
  if (!args.accept) {
    r.status = 'declined'
    refund(d, r.id, now, '거절되어 환불')
    notify(
      d,
      r.from,
      'chat-declined',
      `${t(to.tableNo)}이 이번엔 거절했어요`,
      `크레딧 ${r.cost}개를 돌려드렸어요.`,
      now,
      false,
      { requestId: r.id },
    )
    return ok(undefined)
  }
  const minutes = d.stores[r.storeId].policy.chatMinutes
  const roomId = newId('room')
  const room: ChatRoom = {
    id: roomId,
    storeId: r.storeId,
    requestId: r.id,
    a: r.from,
    b: r.to,
    startedAt: now,
    endsAt: now + minutes * 60_000,
    status: 'open',
    join: {},
    messages: [],
  }
  systemMessage(
    room,
    `${t(from.tableNo)}과 ${t(to.tableNo)}의 ${minutes}분 채팅이 시작됐어요. 서로 마음에 들면 둘 다 ‘합석하기’를 눌러주세요.`,
    now,
  )
  d.rooms[roomId] = room
  r.status = 'accepted'
  r.roomId = roomId
  notify(
    d,
    r.from,
    'chat-accepted',
    `${t(to.tableNo)}이 채팅을 수락했어요`,
    `지금부터 ${minutes}분 동안 대화할 수 있어요.`,
    now,
    true,
    { roomId, requestId: r.id },
  )
  return ok(roomId)
}

function expireRequest(d: DB, requestId: string, now: number) {
  const r = d.requests[requestId]
  if (!r || r.status !== 'pending') return
  r.status = 'expired'
  refund(d, r.id, now, '응답이 없어 환불')
  const to = d.groups[r.to]
  notify(
    d,
    r.from,
    'chat-expired',
    `${t(to?.tableNo ?? 0)}의 응답이 없었어요`,
    `크레딧 ${r.cost}개를 돌려드렸어요.`,
    now,
    false,
    { requestId: r.id },
  )
}

/** 만료된 신청(환불)과 시간이 다 된 채팅방을 정리한다. 바뀐 개수를 돌려준다. */
export function expireDue(d: DB, now: number): number {
  let n = 0
  for (const r of Object.values(d.requests)) {
    if (r.status === 'pending' && now >= r.expiresAt) {
      expireRequest(d, r.id, now)
      n++
    }
  }
  for (const room of Object.values(d.rooms)) {
    if (room.status === 'open' && now >= room.endsAt) {
      room.status = 'ended'
      systemMessage(room, room.matchId ? '대화 시간이 끝났어요. 즐거운 합석 되세요!' : '대화 시간이 끝났어요.', now)
      for (const g of [room.a, room.b]) {
        const other = d.groups[g === room.a ? room.b : room.a]
        notify(d, g, 'chat-ended', `${t(other?.tableNo ?? 0)}과의 채팅이 끝났어요`, '', now, false, { roomId: room.id })
      }
      n++
    }
  }
  return n
}

export function sendMessage(d: DB, args: { roomId: string; from: GroupId; text: string }, now: number): Result<string> {
  const room = d.rooms[args.roomId]
  if (!room) return fail('no-room', '없는 채팅방이에요.')
  if (room.a !== args.from && room.b !== args.from) return fail('forbidden', '이 채팅방의 테이블이 아니에요.')
  if (room.status !== 'open' || now >= room.endsAt) {
    expireDue(d, now)
    return fail('ended', '대화 시간이 끝났어요.')
  }
  const text = args.text.trim()
  if (!text) return fail('empty', '메시지를 입력해주세요.')
  if (text.length > MESSAGE_MAX) return fail('long', `메시지는 ${MESSAGE_MAX}자까지 보낼 수 있어요.`)
  const id = newId('m')
  room.messages.push({ id, from: args.from, text, at: now })
  return ok(id)
}

/** 합석하기 (결정 7). 양쪽 모두 누르면 매칭 + 양쪽 쿠폰. */
export function pressJoin(
  d: DB,
  args: { roomId: string; by: GroupId },
  now: number,
): Result<{ matched: boolean; matchId?: string }> {
  const room = d.rooms[args.roomId]
  if (!room) return fail('no-room', '없는 채팅방이에요.')
  if (room.a !== args.by && room.b !== args.by) return fail('forbidden', '이 채팅방의 테이블이 아니에요.')
  if (room.matchId) return ok({ matched: true, matchId: room.matchId })
  if (room.status !== 'open' || now >= room.endsAt) {
    expireDue(d, now)
    return fail('ended', '대화 시간이 끝나서 합석하기를 누를 수 없어요.')
  }
  if (room.join[args.by]) return ok({ matched: false })
  room.join[args.by] = true
  const me = d.groups[args.by]
  const otherId = args.by === room.a ? room.b : room.a
  systemMessage(room, `${t(me.tableNo)}이 합석하기를 눌렀어요.`, now)
  if (!room.join[otherId]) {
    notify(d, otherId, 'join-pressed', `${t(me.tableNo)}이 합석하기를 눌렀어요`, '같이 누르면 매칭돼요.', now, true, {
      roomId: room.id,
    })
    return ok({ matched: false })
  }
  const matchId = createMatch(d, room, now)
  return ok({ matched: true, matchId })
}

function createMatch(d: DB, room: ChatRoom, now: number): string {
  const id = newId('match')
  d.matches[id] = { id, storeId: room.storeId, a: room.a, b: room.b, roomId: room.id, at: now }
  room.matchId = id
  const ga = d.groups[room.a]
  const gb = d.groups[room.b]
  const issued = [room.a, room.b].map((g) =>
    issueCoupon(d, { kind: 'match', storeId: room.storeId, originStoreId: room.storeId, groupId: g, matchId: id }, now),
  )
  systemMessage(
    room,
    issued[0]
      ? '매칭 성공! 서로의 테이블로 합석해보세요. 두 테이블 모두에 합석 축하 쿠폰이 나왔어요.'
      : '매칭 성공! 서로의 테이블로 합석해보세요.',
    now,
  )
  for (const [g, other] of [
    [ga, gb],
    [gb, ga],
  ] as const) {
    notify(d, g.id, 'matched', '합석 매칭 성공!', `${t(other.tableNo)}과 매칭됐어요. 쿠폰함을 확인하세요.`, now, true, {
      roomId: room.id,
      matchId: id,
    })
  }
  pushEvent(d, room.storeId, 'match', `${t(ga.tableNo)}과 ${t(gb.tableNo)}이 합석 매칭됐어요`, now)
  return id
}

function issueCoupon(
  d: DB,
  args: { kind: CouponKind; storeId: StoreId; originStoreId: StoreId; groupId: GroupId; matchId: string },
  now: number,
): string | undefined {
  const tpl = d.stores[args.storeId]?.coupons[args.kind]
  if (!tpl || !tpl.enabled) return undefined
  const codes = new Set(Object.values(d.coupons).map((c) => c.code))
  const id = newId('cp')
  const coupon: Coupon = {
    id,
    code: newCouponCode(codes),
    kind: args.kind,
    storeId: args.storeId,
    originStoreId: args.originStoreId,
    groupId: args.groupId,
    matchId: args.matchId,
    title: tpl.title,
    benefit: tpl.benefit,
    issuedAt: now,
    expiresAt: now + tpl.validMinutes * 60_000,
  }
  d.coupons[id] = coupon
  pushEvent(d, args.storeId, 'coupon-issued', `${tpl.title} 발급: ${tpl.benefit}`, now)
  return id
}

// ───────────────────────── 2차 송객 (초안·시우) ─────────────────────────

export function chooseSecondStore(
  d: DB,
  args: { matchId: string; by: GroupId; storeId: StoreId },
  now: number,
): Result {
  const m = d.matches[args.matchId]
  if (!m) return fail('no-match', '매칭 정보를 찾을 수 없어요.')
  if (m.a !== args.by && m.b !== args.by) return fail('forbidden', '매칭된 테이블만 2차 가게를 고를 수 있어요.')
  if (m.second) return fail('chosen', `이미 ${d.stores[m.second.storeId]?.name ?? '2차 가게'}로 정했어요.`)
  if (args.storeId === m.storeId) return fail('same-store', '지금 있는 매장이 아닌 다른 제휴 매장을 골라주세요.')
  const dest = d.stores[args.storeId]
  if (!dest) return fail('no-store', '없는 매장이에요.')
  m.second = { storeId: args.storeId, by: args.by, at: now }
  for (const g of [m.a, m.b]) {
    const cid = issueCoupon(
      d,
      { kind: 'welcome', storeId: args.storeId, originStoreId: m.storeId, groupId: g, matchId: m.id },
      now,
    )
    notify(
      d,
      g,
      'coupon',
      '2차 웰컴 쿠폰이 도착했어요',
      `${dest.name}에서 쓸 수 있어요: ${dest.coupons.welcome.benefit}`,
      now,
      g !== args.by,
      { matchId: m.id, couponId: cid },
    )
  }
  const origin = d.stores[m.storeId]
  const ta = d.groups[m.a]?.tableNo ?? 0
  const tb = d.groups[m.b]?.tableNo ?? 0
  pushEvent(d, m.storeId, 'second', `${t(ta)}과 ${t(tb)}이 2차로 ${dest.name}에 가요`, now)
  pushEvent(d, args.storeId, 'second', `${origin.name}에서 2차 손님 두 팀이 오고 있어요`, now)
  return ok(undefined)
}

// ───────────────────────── 쿠폰 확인 (초안: 매장 관리자용 쿠폰 확인 페이지) ─────────────────────────

export function redeemCoupon(d: DB, args: { code: string; storeId: StoreId }, now: number): Result<Coupon> {
  const code = normalizeCode(args.code)
  const c = Object.values(d.coupons).find((x) => x.code === code)
  if (!c) return fail('not-found', '없는 쿠폰 코드예요. 손님 화면의 코드를 다시 확인해주세요.')
  if (c.storeId !== args.storeId)
    return fail('other-store', `${d.stores[c.storeId]?.name ?? '다른 매장'}에서만 쓸 수 있는 쿠폰이에요.`)
  if (c.usedAt) return fail('used', '이미 사용 처리된 쿠폰이에요.')
  if (now >= c.expiresAt) return fail('expired', '유효시간이 지난 쿠폰이에요.')
  c.usedAt = now
  pushEvent(d, c.storeId, 'coupon-used', `${c.title} 사용: ${c.benefit}`, now)
  return ok({ ...c })
}

// ───────────────────────── 주문 → 크레딧 (대현 + 결정 3) ─────────────────────────

export function staffOrder(
  d: DB,
  args: { storeId: StoreId; tableNo: number; items: OrderLine[] },
  now: number,
): Result<{ credits: number; amount: number }> {
  const store = d.stores[args.storeId]
  if (!store) return fail('no-store', '없는 매장이에요.')
  const lines = args.items.filter((l) => l.qty > 0)
  if (lines.length === 0) return fail('empty', '주문한 메뉴를 1개 이상 골라주세요.')
  const g = activeGroupAt(d, args.storeId, args.tableNo)
  if (!g) return fail('no-group', `${t(args.tableNo)}은 지금 참여 중이 아니라 크레딧을 줄 수 없어요.`)
  let credits = 0
  let amount = 0
  const names: string[] = []
  for (const l of lines) {
    const m = store.menu.find((x) => x.id === l.menuId)
    if (!m) continue
    credits += m.credit * l.qty
    amount += m.price * l.qty
    names.push(`${m.name} ${l.qty}`)
  }
  d.orders.unshift({ id: newId('ord'), storeId: store.id, tableNo: args.tableNo, groupId: g.id, items: lines, credits, amount, at: now })
  if (credits > 0) {
    addTx(d, g.id, credits, 'order', now, names.join(', '))
    notify(d, g.id, 'credit', `주문 감사합니다! 크레딧 +${credits}`, names.join(', '), now, false)
  }
  pushEvent(d, store.id, 'order', `${t(args.tableNo)} 주문 ${amount.toLocaleString('ko-KR')}원, 크레딧 +${credits}`, now)
  return ok({ credits, amount })
}

// ───────────────────────── B2B 설정 ─────────────────────────

export function updatePolicy(d: DB, storeId: StoreId, patch: Partial<Policy>): Result {
  const s = d.stores[storeId]
  if (!s) return fail('no-store', '없는 매장이에요.')
  for (const [k, v] of Object.entries(patch) as [keyof Policy, number][]) {
    const lim = POLICY_LIMITS[k]
    if (!Number.isFinite(v)) return fail('nan', `${lim.label} 값을 숫자로 입력해주세요.`)
    s.policy[k] = Math.min(lim.max, Math.max(lim.min, Math.round(v)))
  }
  return ok(undefined)
}

export function updateMenuItem(d: DB, storeId: StoreId, menuId: string, patch: Partial<Omit<MenuItem, 'id'>>): Result {
  const m = d.stores[storeId]?.menu.find((x) => x.id === menuId)
  if (!m) return fail('no-menu', '없는 메뉴예요.')
  Object.assign(m, patch)
  if (m.credit < 0) m.credit = 0
  if (m.price < 0) m.price = 0
  return ok(undefined)
}

export function addMenuItem(d: DB, storeId: StoreId, item: Omit<MenuItem, 'id'>): Result<string> {
  const s = d.stores[storeId]
  if (!s) return fail('no-store', '없는 매장이에요.')
  if (!item.name.trim()) return fail('empty', '메뉴 이름을 입력해주세요.')
  const id = newId('menu')
  s.menu.push({ ...item, id, name: item.name.trim() })
  return ok(id)
}

export function removeMenuItem(d: DB, storeId: StoreId, menuId: string): Result {
  const s = d.stores[storeId]
  if (!s) return fail('no-store', '없는 매장이에요.')
  s.menu = s.menu.filter((m) => m.id !== menuId)
  return ok(undefined)
}

export function updateCouponTemplate(
  d: DB,
  storeId: StoreId,
  kind: CouponKind,
  patch: Partial<CouponTemplate>,
): Result {
  const s = d.stores[storeId]
  if (!s) return fail('no-store', '없는 매장이에요.')
  Object.assign(s.coupons[kind], patch)
  return ok(undefined)
}

export function updatePromo(d: DB, storeId: StoreId, promo: string): Result {
  const s = d.stores[storeId]
  if (!s) return fail('no-store', '없는 매장이에요.')
  s.promo = promo.trim()
  return ok(undefined)
}

export function updateEvent(d: DB, storeId: StoreId, patch: Partial<StoreEvent>, now: number): Result {
  const s = d.stores[storeId]
  if (!s) return fail('no-store', '없는 매장이에요.')
  const wasActive = s.event.active
  Object.assign(s.event, patch)
  if (!wasActive && s.event.active) s.event.startedAt = now
  return ok(undefined)
}

// ───────────────────────── 알림 ─────────────────────────

export function markRead(d: DB, notiId: string) {
  const n = d.notis[notiId]
  if (n) n.read = true
}

export function markAllRead(d: DB, groupId: GroupId) {
  for (const n of Object.values(d.notis)) if (n.groupId === groupId) n.read = true
}

// ───────────────────────── 시뮬레이션·데모 전용 ─────────────────────────

/** 다른 매장에서 매칭이 일어난 것처럼 기준값을 올린다 (홈 카운터 실시간 증가용). */
export function bumpStoreMatches(d: DB, storeId: StoreId, now: number) {
  const s = d.stores[storeId]
  if (!s) return
  s.base.matchesToday += 1
  s.base.matchesTotal += 1
  s.base.couponsIssued += 2
  s.base.joinedToday += 1
  pushEvent(d, storeId, 'match', '두 테이블이 합석 매칭됐어요', now)
}

/** 봇 두 테이블을 바로 매칭시킨다 (매장 안 '오늘 합석 N팟'이 실제로 움직이게). */
export function quickMatch(d: DB, args: { a: GroupId; b: GroupId }, now: number): Result<string> {
  const a = d.groups[args.a]
  const b = d.groups[args.b]
  if (!a?.active || !b?.active || a.storeId !== b.storeId || a.id === b.id) return fail('invalid', '매칭할 수 없는 조합이에요.')
  const roomId = newId('room')
  const room: ChatRoom = {
    id: roomId,
    storeId: a.storeId,
    requestId: '',
    a: a.id,
    b: b.id,
    startedAt: now,
    endsAt: now,
    status: 'ended',
    join: { [a.id]: true, [b.id]: true },
    messages: [],
  }
  d.rooms[roomId] = room
  const matchId = createMatch(d, room, now)
  return ok(matchId)
}

/** 시연용: 열린 채팅방의 남은 시간을 줄인다. */
export function fastForwardRoom(d: DB, roomId: string, secondsLeft: number, now: number): Result {
  const room = d.rooms[roomId]
  if (!room || room.status !== 'open') return fail('no-room', '열린 채팅방이 없어요.')
  room.endsAt = Math.min(room.endsAt, now + secondsLeft * 1000)
  return ok(undefined)
}
