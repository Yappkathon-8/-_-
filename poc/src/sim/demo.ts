// 데모 컨트롤 (PoC 보완 P2) — 발표 중에 원하는 장면을 바로 만들기 위한 버튼들.

import * as L from '../domain/logic'
import { activeGroups, openRoomWith, pendingBetween, roomsOf } from '../domain/selectors'
import type { Result } from '../domain/types'
import { makeBotProfile } from '../data/seed'
import { rand, rngFor } from '../lib/random'
import { actions, apply, getMe, useDB } from '../store/useDB'
import { botConfig } from './index'

const noMe: Result<never> = { ok: false, code: 'no-me', error: '먼저 테이블 QR로 입장해주세요.' }

function freeBot() {
  const me = getMe()
  if (!me) return undefined
  const db = useDB.getState().db
  const bots = activeGroups(db, me.storeId).filter(
    (g) => g.isBot && !openRoomWith(db, g.id, me.id) && !pendingBetween(db, g.id, me.id),
  )
  return bots.length ? rand.pick(bots) : undefined
}

/** 봇 테이블이 내 테이블에 채팅을 신청한다 → 내 폰 진동·알림 (성빈 S12) */
export function demoBotRequestsMe(): Result<string> {
  const me = getMe()
  if (!me) return noMe
  const bot = freeBot()
  if (!bot) return { ok: false, code: 'no-bot', error: '신청할 수 있는 봇 테이블이 없어요.' }
  return apply((d, now) => {
    const cost = d.stores[me.storeId].policy.chatCost
    const g = d.groups[bot.id]
    if (g.credits < cost) g.credits = cost
    return L.requestChat(d, { from: bot.id, to: me.id }, now)
  })
}

/** 봇이 내 테이블을 지목한 쪽지를 건다 (결정 8) */
export function demoBotTagsMe(): Result<string> {
  const me = getMe()
  if (!me) return noMe
  const db = useDB.getState().db
  const bots = activeGroups(db, me.storeId).filter((g) => g.isBot)
  if (!bots.length) return { ok: false, code: 'no-bot', error: '이 매장에 봇 테이블이 없어요.' }
  const bot = rand.pick(bots)
  const look = me.members[0] ? `${me.members[0].outfit.top} 입으신 분` : '분들'
  const text = rand.pick([
    `${me.tableNo}번 테이블 ${look}, 오늘 분위기 최고예요`,
    `${me.tableNo}번 테이블 웃음소리 덕분에 따뜻해요`,
    `${me.tableNo}번 테이블이랑 건배하고 싶어요!`,
  ])
  return apply((d, now) => L.postNote(d, { groupId: bot.id, text, showTable: rand.chance(0.5), toTable: me.tableNo, paper: 'berry' }, now))
}

/** 직원이 내 테이블 주문을 입력한다 → 메뉴별 크레딧 지급 (대현 H8) */
export function demoStaffOrder(): Result<{ credits: number; amount: number }> {
  const me = getMe()
  if (!me) return noMe
  const store = useDB.getState().db.stores[me.storeId]
  const drink = store.menu.find((m) => m.kind === '술')
  const food = store.menu.find((m) => m.kind === '안주')
  const items = [drink, food].filter(Boolean).map((m) => ({ menuId: m!.id, qty: 1 }))
  return apply((d, now) => L.staffOrder(d, { storeId: me.storeId, tableNo: me.tableNo, items }, now))
}

/** 다른 매장에서 매칭이 생긴다 → 홈 카운터 증가 (시우 W1) */
export function demoOtherStoreMatch() {
  const db = useDB.getState().db
  const me = getMe()
  const stores = Object.values(db.stores).filter((s) => s.id !== me?.storeId)
  apply((d, now) => L.bumpStoreMatches(d, rand.pick(stores).id, now))
}

/** 열린 내 채팅방의 남은 시간을 15초로 줄인다 */
export function demoSpeedUpChat(): Result {
  const me = getMe()
  if (!me) return noMe
  const room = roomsOf(useDB.getState().db, me.id).find((r) => r.status === 'open')
  if (!room) return { ok: false, code: 'no-room', error: '열린 채팅방이 없어요.' }
  return apply((d, now) => L.fastForwardRoom(d, room.id, 15, now))
}

export function setBotAcceptRate(rate: number) {
  botConfig.acceptRate = rate
}

/** 빠른 입장 — 등록 화면을 건너뛰고 예시 프로필로 테이블에 앉는다 (시연·자동 스크린샷용) */
export function demoQuickJoin(storeId: string, tableNo: number): Result<string> {
  const key = `quick-${storeId}-${tableNo}`
  const profile = makeBotProfile(rngFor(key), key)
  profile.intro = '크리스마스라 친구랑 나왔어요. 편하게 말 걸어주세요!'
  profile.goal = '새 친구 만들기'
  return actions.joinTable(storeId, tableNo, profile)
}
