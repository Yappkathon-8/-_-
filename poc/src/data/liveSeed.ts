// 라이브 시드 — 얍식당 한 곳만. 봇·가상 손님 없이 비어 있는 상태로 시작한다.
// 서버(server/index.ts)가 처음 켜질 때와 관리자가 '테스트 데이터 지우기'를 누를 때 이 상태로 돌아간다.

import { LIVE_STORE_ID } from '../app/mode'
import { makeTables } from '../domain/layout'
import { DEFAULT_POLICY } from '../domain/policy'
import type { DB, Store } from '../domain/types'
import { menu } from './seed'

export function createLiveStore(now: number, keep?: Partial<Pick<Store, 'name' | 'address' | 'area' | 'category' | 'hours' | 'geo' | 'tables'>>): Store {
  return {
    id: LIVE_STORE_ID,
    name: '술로지옥',
    category: '해커톤 식당',
    area: '행사장',
    address: '얍 해커톤 행사장',
    map: { x: 500, y: 350 },
    geo: { lat: 37.5563, lng: 126.9236 },
    hours: '18:00 – 24:00',
    mood: ['왁자지껄', '게임하며'],
    priceLevel: 2,
    signature: '얍 하이볼',
    promo: '오늘 밤 술로지옥 트리에 쪽지를 걸어보세요. 합석하면 두 테이블 모두 안주 쿠폰!',
    event: { name: '술로지옥 크리스마스 트리', active: true, startedAt: now, theme: 'classic' },
    policy: { ...DEFAULT_POLICY },
    menu: menu([
      ['생맥주', '술', 5000],
      ['얍 하이볼', '술', 7000],
      ['소주', '술', 5000],
      ['감자튀김', '안주', 9000],
      ['치킨 반 마리', '안주', 13000],
      ['떡볶이', '안주', 11000],
    ]),
    coupons: {
      match: { title: '합석 축하 쿠폰', benefit: '감자튀김 하나 서비스', validMinutes: 120, enabled: true },
      welcome: { title: '2차 웰컴 쿠폰', benefit: '첫 잔 1,000원 할인', validMinutes: 180, enabled: true },
    },
    tables: makeTables(12),
    treeSpot: { x: 0, z: -3.6 },
    base: {
      matchesToday: 0,
      matchesTotal: 0,
      tableVisitsToday: 0,
      joinedToday: 0,
      inflow: 0,
      outflow: 0,
      couponsIssued: 0,
      couponsUsed: 0,
      creditOrders: 0,
      creditOrderAmount: 0,
      newGuestRate: 0,
    },
    ...keep,
  }
}

/** 빈 얍식당. keep 으로 관리자가 정한 이름·주소·좌표·테이블 수는 남길 수 있다. */
export function createLiveSeed(now: number = Date.now(), keep?: Parameters<typeof createLiveStore>[1]): DB {
  return {
    v: 1,
    stores: { [LIVE_STORE_ID]: createLiveStore(now, keep) },
    groups: {},
    notes: {},
    requests: {},
    rooms: {},
    matches: {},
    coupons: {},
    txs: [],
    orders: [],
    notis: {},
    events: [],
  }
}
