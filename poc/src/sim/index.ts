// 봇 시뮬레이션 (PoC 보완 P2). 리더 창에서만 돈다.
// 1) 매초: 만료된 채팅 신청 환불, 끝난 채팅방 정리
// 2) 봇 테이블이 받은 채팅 신청에 수락/거절, 채팅방에서 첫마디·답장·합석하기
// 3) 7~13초마다 주변 활동: 다른 매장 매칭, 봇 쪽지, 봇 입장/퇴장, 봇끼리 합석

import { IS_LIVE } from '../app/mode'
import { botOpener, botReply } from '../ai'
import * as L from '../domain/logic'
import { activeGroups } from '../domain/selectors'
import type { DB, Group } from '../domain/types'
import { makeBotProfile } from '../data/seed'
import { rand, rngFor } from '../lib/random'
import { apply, useDB } from '../store/useDB'
import { isLeader } from '../store/sync'

const scheduled = new Set<string>()

function later(key: string, ms: number, fn: () => void) {
  if (scheduled.has(key)) return
  scheduled.add(key)
  window.setTimeout(() => {
    try {
      if (isLeader()) fn()
    } finally {
      // 키는 남겨 둔다 — 같은 일을 두 번 하지 않도록
    }
  }, ms)
}

/** 봇 수락 확률 (데모 컨트롤에서 바꿀 수 있다) */
export const botConfig = { acceptRate: 0.85 }

function userGroups(db: DB): Group[] {
  return Object.values(db.groups).filter((g) => g.active && !g.isBot)
}

function reactBots(db: DB) {
  // 봇이 받은 채팅 신청
  for (const r of Object.values(db.requests)) {
    if (r.status !== 'pending') continue
    const to = db.groups[r.to]
    if (!to?.isBot) continue
    later(`req:${r.id}`, rand.int(2500, 5500), () => {
      apply((d, now) => L.respondRequest(d, { requestId: r.id, by: r.to, accept: rand.chance(botConfig.acceptRate) }, now))
    })
  }
  // 봇이 있는 채팅방
  for (const room of Object.values(db.rooms)) {
    if (room.status !== 'open') continue
    for (const side of [room.a, room.b]) {
      const bot = db.groups[side]
      if (!bot?.isBot) continue
      const otherId = side === room.a ? room.b : room.a
      const other = db.groups[otherId]
      if (other?.isBot) continue // 봇끼리는 quickMatch 로만
      const botMsgs = room.messages.filter((m) => m.from === side)
      if (botMsgs.length === 0) {
        later(`open:${room.id}`, rand.int(1500, 3000), () => {
          apply((d, now) => L.sendMessage(d, { roomId: room.id, from: side, text: botOpener(bot, other) }, now))
        })
      }
      const lastBotAt = botMsgs.length ? botMsgs[botMsgs.length - 1].at : 0
      const userMsgs = room.messages.filter((m) => m.from === otherId && m.at > lastBotAt)
      const lastUser = userMsgs[userMsgs.length - 1]
      if (lastUser) {
        later(`reply:${room.id}:${lastUser.id}`, rand.int(1500, 3500), () => {
          apply((d, now) => L.sendMessage(d, { roomId: room.id, from: side, text: botReply(bot, lastUser.text, botMsgs.length) }, now))
        })
      }
      if (room.join[otherId] && !room.join[side]) {
        later(`join:${room.id}`, rand.int(2000, 4000), () => {
          if (rand.chance(0.9)) apply((d, now) => L.pressJoin(d, { roomId: room.id, by: side }, now))
          else apply((d, now) => L.sendMessage(d, { roomId: room.id, from: side, text: '조금만 더 얘기해보고 정할게요!' }, now))
        })
      }
      const userCount = room.messages.filter((m) => m.from === otherId).length
      if (userCount >= 3 && !room.join[side] && !room.join[otherId]) {
        later(`propose:${room.id}`, rand.int(3000, 6000), () => {
          apply((d, now) => {
            L.sendMessage(d, { roomId: room.id, from: side, text: '저희 쪽으로 오실래요? 합석하기 눌러둘게요!' }, now)
            return L.pressJoin(d, { roomId: room.id, by: side }, now)
          })
        })
      }
    }
  }
}

function ambient() {
  const db = useDB.getState().db
  const users = userGroups(db)
  const userStores = new Set(users.map((g) => g.storeId))
  const stores = Object.values(db.stores).filter((s) => s.event.active)
  const roll = Math.random()
  if (roll < 0.32) {
    // 다른 매장 매칭 → 홈 카운터가 실시간으로 오른다 (시우 W1)
    const pool = stores.filter((s) => !userStores.has(s.id))
    const s = rand.pick(pool.length ? pool : stores)
    apply((d, now) => L.bumpStoreMatches(d, s.id, now))
    return
  }
  if (roll < 0.62) {
    // 봇 쪽지 — 사용자가 있는 매장이면 그 매장에 더 자주
    const target = userStores.size && rand.chance(0.6) ? rand.pick([...userStores]) : rand.pick(stores).id
    const bots = activeGroups(db, target).filter((g) => g.isBot)
    if (!bots.length) return
    const author = rand.pick(bots)
    const others = activeGroups(db, target).filter((g) => g.id !== author.id)
    const tagged = others.length && rand.chance(0.5) ? rand.pick(others) : undefined
    const texts = tagged
      ? [
          `${tagged.tableNo}번 테이블 분위기 너무 좋아 보여요`,
          `${tagged.tableNo}번 테이블 건배 소리 최고!`,
          `${tagged.tableNo}번 테이블 오너먼트 예쁘다`,
        ]
      : ['메리 크리스마스!', '합석하실 분 손!', '오늘 여기 트리 맛집이네요', '다들 2차 어디 가요?']
    apply((d, now) =>
      L.postNote(d, { groupId: author.id, text: rand.pick(texts), showTable: rand.chance(0.4), toTable: tagged?.tableNo, paper: rand.pick(['kraft', 'snow', 'berry', 'pine'] as const) }, now),
    )
    return
  }
  if (roll < 0.8) {
    // 봇 입장 (자리가 남은 매장)
    const s = rand.pick(stores)
    const used = new Set(activeGroups(db, s.id).map((g) => g.tableNo))
    const free = s.tables.filter((t) => !used.has(t.no))
    if (free.length <= 2) return
    const table = rand.pick(free.slice(2)) // 앞 번호 몇 개는 시연용으로 비워 둔다
    if (!table) return
    const key = `${s.id}-bot-${table.no}-${Date.now().toString(36)}`
    apply((d, now) => L.joinTable(d, { storeId: s.id, tableNo: table.no, profile: makeBotProfile(rngFor(key), key), isBot: true, id: key }, now))
    return
  }
  if (roll < 0.9) {
    // 봇 퇴장 (대화 중이 아닌 봇)
    const s = rand.pick(stores)
    const bots = activeGroups(db, s.id).filter((g) => g.isBot)
    if (bots.length <= 3) return
    const busy = new Set(Object.values(db.rooms).filter((r) => r.status === 'open').flatMap((r) => [r.a, r.b]))
    const pending = new Set(Object.values(db.requests).filter((r) => r.status === 'pending').flatMap((r) => [r.from, r.to]))
    const idle = bots.filter((b) => !busy.has(b.id) && !pending.has(b.id))
    if (!idle.length) return
    const b = rand.pick(idle)
    apply((d, now) => L.leaveTable(d, b.id, now))
    return
  }
  // 봇끼리 합석 매칭 — 사용자가 있는 매장의 '오늘 합석 N팟'이 움직이게 (성빈 S4)
  const target = userStores.size ? rand.pick([...userStores]) : rand.pick(stores).id
  const bots = activeGroups(db, target).filter((g) => g.isBot)
  if (bots.length < 4) return
  const a = rand.pick(bots)
  const b = rand.pick(bots.filter((x) => x.id !== a.id))
  apply((d, now) => L.quickMatch(d, { a: a.id, b: b.id }, now))
}

let started = false

/** 데모 전용. 라이브(얍식당)에는 봇이 없고, 채팅방 만료는 서버가 처리한다. */
export function startSim() {
  if (started || IS_LIVE) return
  started = true
  window.setInterval(() => {
    if (!isLeader()) return
    apply((d, now) => L.expireDue(d, now))
    reactBots(useDB.getState().db)
  }, 1000)
  useDB.subscribe((s, prev) => {
    if (s.db !== prev.db && isLeader()) reactBots(s.db)
  })
  const loop = () => {
    window.setTimeout(() => {
      if (isLeader() && document.visibilityState !== 'hidden') ambient()
      loop()
    }, rand.int(7000, 13000))
  }
  loop()
}
