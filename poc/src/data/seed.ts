// 데모 시드 — 초안 '리스크' 항목: 제휴 매장 5~6곳 + 가상 유저(봇 테이블)를 미리 넣는다.
// 매장 이름과 주소는 모두 가상이다.

import type { GroupProfile } from '../domain/logic'
import { DEFAULT_POLICY } from '../domain/policy'
import type { DB, Gender, Group, Member, MenuItem, NotePaper, Outfit, Store, TableSpot, TreeNote } from '../domain/types'
import { int, pick, pickN, rngFor, type Rng } from '../lib/random'
import {
  ACCESSORIES,
  colorName,
  GOALS,
  HAIR_COLORS,
  INTERESTS,
  MOODS,
  ORNAMENT_COLORS,
  ORNAMENT_SHAPES,
  OUTFIT_COLORS,
  QUESTIONS,
  SKIN_TONES,
  TOP_TYPES,
} from './catalog'

/** 시연 기본 매장과 내 테이블 (시연 가이드 기준) */
export const DEMO_STORE_ID = 'st-rudolph'
export const DEMO_TABLES = [3, 7] as const

// 매장 평면(가로 14m × 세로 10m)의 테이블 자리. 트리는 (0, -3.6)에 선다.
const SLOTS: [number, number][] = [
  [-5.2, -3.0], [5.2, -3.0], [-5.2, -0.2], [-2.6, 0.3], [0, 0.6], [2.6, 0.3], [5.2, -0.2],
  [-5.2, 2.8], [-2.6, 3.1], [0, 3.4], [2.6, 3.1], [5.2, 2.8], [-2.6, -2.4], [2.6, -2.4],
]

function tables(n: number): TableSpot[] {
  return SLOTS.slice(0, n).map(([x, z], i) => {
    const seats = (i % 3 === 0 ? 2 : i % 3 === 1 ? 4 : 6) as 2 | 4 | 6
    return { no: i + 1, x, z, seats, shape: seats === 2 ? 'round' : i % 5 === 4 ? 'bar' : 'square' }
  })
}

function menu(items: [string, '술' | '안주', number][]): MenuItem[] {
  return items.map(([name, kind, price], i) => ({ id: `m${i + 1}`, name, kind, price, credit: kind === '술' ? 1 : 2 }))
}

interface StoreDef {
  id: string
  name: string
  category: string
  area: string
  map: [number, number]
  hours: string
  mood: string[]
  priceLevel: 1 | 2 | 3
  signature: string
  promo: string
  tableCount: number
  menu: [string, '술' | '안주', number][]
  matchBenefit: string
  welcomeBenefit: string
  matchesToday: number
  matchesTotal: number
  tableVisitsToday: number
  joinedToday: number
  inflow: number
  outflow: number
  creditOrders: number
  creditOrderAmount: number
  newGuestRate: number
  /** 봇 테이블 번호 (비워 둔 번호는 시연·신규 입장용) */
  botTables: number[]
}

const STORE_DEFS: StoreDef[] = [
  {
    id: 'st-rudolph',
    name: '펍 루돌프',
    category: '펍',
    area: '연남동',
    map: [250, 190],
    hours: '18:00 – 02:00',
    mood: ['왁자지껄', '게임하며'],
    priceLevel: 2,
    signature: '수제 IPA, 피시앤칩스',
    promo: '크리스마스 주간, 트리 참여 테이블은 19~21시 생맥주 1+1',
    tableCount: 12,
    menu: [['생맥주', '술', 6500], ['수제 IPA', '술', 9000], ['하이볼', '술', 8500], ['소주', '술', 6000], ['피시앤칩스', '안주', 19000], ['감자튀김', '안주', 9000], ['나초', '안주', 12000]],
    matchBenefit: '감자튀김 1개 서비스',
    welcomeBenefit: '웰컴 생맥주 2잔',
    matchesToday: 12, matchesTotal: 86, tableVisitsToday: 41, joinedToday: 19, inflow: 6, outflow: 5,
    creditOrders: 23, creditOrderAmount: 412000, newGuestRate: 0.38,
    botTables: [1, 2, 4, 5, 6, 8, 9, 10],
  },
  {
    id: 'st-mistletoe',
    name: '와인바 미슬토',
    category: '와인바',
    area: '연남동',
    map: [385, 118],
    hours: '19:00 – 01:00',
    mood: ['조용히 대화', '음악 들으며'],
    priceLevel: 3,
    signature: '뱅쇼, 치즈 플래터',
    promo: '트리에 오너먼트를 건 테이블에 뱅쇼 한 잔',
    tableCount: 8,
    menu: [['하우스 와인 (잔)', '술', 11000], ['뱅쇼', '술', 12000], ['보틀 와인', '술', 58000], ['치즈 플래터', '안주', 24000], ['감바스', '안주', 21000]],
    matchBenefit: '하우스 와인 1잔',
    welcomeBenefit: '웰컴 뱅쇼 2잔',
    matchesToday: 17, matchesTotal: 104, tableVisitsToday: 33, joinedToday: 21, inflow: 9, outflow: 4,
    creditOrders: 19, creditOrderAmount: 688000, newGuestRate: 0.31,
    botTables: [1, 3, 4, 6, 8],
  },
  {
    id: 'st-ginger',
    name: '하이볼바 진저',
    category: '하이볼 바',
    area: '홍대',
    map: [520, 335],
    hours: '17:00 – 03:00',
    mood: ['음악 들으며', '왁자지껄'],
    priceLevel: 1,
    signature: '진저 하이볼, 가라아게',
    promo: '하이볼 3잔 시키면 가라아게 반 접시',
    tableCount: 10,
    menu: [['진저 하이볼', '술', 7500], ['레몬 하이볼', '술', 7500], ['생맥주', '술', 5500], ['가라아게', '안주', 13000], ['타코와사비', '안주', 8000]],
    matchBenefit: '하이볼 1잔 50% 할인',
    welcomeBenefit: '웰컴 하이볼 2잔',
    matchesToday: 26, matchesTotal: 173, tableVisitsToday: 58, joinedToday: 35, inflow: 11, outflow: 8,
    creditOrders: 41, creditOrderAmount: 529000, newGuestRate: 0.44,
    botTables: [1, 2, 3, 5, 6, 8, 9],
  },
  {
    id: 'st-snowman',
    name: '포차 눈사람',
    category: '포차',
    area: '홍대',
    map: [645, 245],
    hours: '18:00 – 05:00',
    mood: ['왁자지껄', '게임하며'],
    priceLevel: 1,
    signature: '어묵탕, 소맥',
    promo: '어묵탕 주문 시 계란말이 반 접시',
    tableCount: 14,
    menu: [['소주', '술', 5000], ['맥주', '술', 5000], ['막걸리', '술', 6000], ['어묵탕', '안주', 15000], ['계란말이', '안주', 11000], ['닭발', '안주', 17000]],
    matchBenefit: '계란말이 서비스',
    welcomeBenefit: '웰컴 소주 1병',
    matchesToday: 31, matchesTotal: 240, tableVisitsToday: 72, joinedToday: 44, inflow: 7, outflow: 13,
    creditOrders: 52, creditOrderAmount: 731000, newGuestRate: 0.29,
    botTables: [1, 2, 3, 4, 6, 7, 9, 10, 12, 13],
  },
  {
    id: 'st-holly',
    name: '이자카야 홀리',
    category: '이자카야',
    area: '합정',
    map: [290, 522],
    hours: '18:00 – 02:00',
    mood: ['조용히 대화', '게임하며'],
    priceLevel: 2,
    signature: '사케, 꼬치 모둠',
    promo: '꼬치 모둠 주문 시 하이볼 한 잔',
    tableCount: 10,
    menu: [['사케 (도쿠리)', '술', 16000], ['하이볼', '술', 8000], ['생맥주', '술', 6000], ['꼬치 모둠', '안주', 22000], ['오코노미야키', '안주', 18000]],
    matchBenefit: '꼬치 2개 서비스',
    welcomeBenefit: '웰컴 사케 한 잔씩',
    matchesToday: 22, matchesTotal: 131, tableVisitsToday: 47, joinedToday: 28, inflow: 8, outflow: 6,
    creditOrders: 30, creditOrderAmount: 596000, newGuestRate: 0.35,
    botTables: [2, 3, 5, 6, 8, 10],
  },
  {
    id: 'st-ornament',
    name: '칵테일바 오너먼트',
    category: '칵테일 바',
    area: '상수',
    map: [742, 545],
    hours: '19:00 – 03:00',
    mood: ['음악 들으며', '조용히 대화'],
    priceLevel: 3,
    signature: '시그니처 칵테일 6종',
    promo: '오늘만 시그니처 ‘루돌프 네그로니’ 20% 할인',
    tableCount: 8,
    menu: [['시그니처 칵테일', '술', 17000], ['클래식 칵테일', '술', 15000], ['위스키 (잔)', '술', 19000], ['초콜릿 플레이트', '안주', 14000], ['올리브 & 치즈', '안주', 16000]],
    matchBenefit: '샷 1잔 서비스',
    welcomeBenefit: '웰컴 칵테일 10% 할인',
    matchesToday: 20, matchesTotal: 97, tableVisitsToday: 30, joinedToday: 18, inflow: 12, outflow: 3,
    creditOrders: 15, creditOrderAmount: 402000, newGuestRate: 0.47,
    botTables: [2, 3, 5, 7],
  },
]

function makeStore(def: StoreDef, now: number): Store {
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    area: def.area,
    address: `서울 마포구 ${def.area} (가상 주소)`,
    map: { x: def.map[0], y: def.map[1] },
    hours: def.hours,
    mood: def.mood,
    priceLevel: def.priceLevel,
    signature: def.signature,
    promo: def.promo,
    event: { name: `${def.name} 크리스마스 트리`, active: true, startedAt: now - 3 * 3600_000, theme: 'classic' },
    policy: { ...DEFAULT_POLICY },
    menu: menu(def.menu),
    coupons: {
      match: { title: '합석 축하 쿠폰', benefit: def.matchBenefit, validMinutes: 120, enabled: true },
      welcome: { title: '2차 웰컴 쿠폰', benefit: def.welcomeBenefit, validMinutes: 180, enabled: true },
    },
    tables: tables(def.tableCount),
    treeSpot: { x: 0, z: -3.6 },
    base: {
      matchesToday: def.matchesToday,
      matchesTotal: def.matchesTotal,
      tableVisitsToday: def.tableVisitsToday,
      joinedToday: def.joinedToday,
      inflow: def.inflow,
      outflow: def.outflow,
      couponsIssued: def.matchesToday * 2 + def.inflow * 2,
      couponsUsed: Math.round((def.matchesToday * 2 + def.inflow * 2) * 0.62),
      creditOrders: def.creditOrders,
      creditOrderAmount: def.creditOrderAmount,
      newGuestRate: def.newGuestRate,
    },
  }
}

// ───────────────────────── 봇 테이블 ─────────────────────────

const FUN_NICKS = [
  '산타지망생', '루돌프코', '캐롤장인', '뱅쇼러버', '하이볼요정', '보드게임왕', '드립장인', '리액션봇',
  '분위기메이커', '총무', '막내', '눈사람', '귤까는사람', '야근탈출', '첫눈기다림', '양말수집가',
]

const INTROS = [
  '{interest} 좋아하는 {n}명이에요. 오늘은 {goal} 하러 왔어요!',
  '퇴근하고 바로 온 {n}명! {mood} 분위기 좋아해요.',
  '크리스마스에 집에만 있기 싫어서 나왔어요. {interest} 얘기 환영',
  '{n}명이서 {drink} 마시는 중. 합석하면 {game} 해요',
  '연애 말고 친구 구해요. {interest} 같이 할 사람!',
  '오늘 처음 와봤는데 트리 예쁘네요. 말 걸어주세요',
  '동네 친구 {n}명. 2차 어디 갈지 고민 중이에요',
  '{mood} 좋아하는 테이블입니다. 편하게 인사해요',
]

function makeOutfit(rng: Rng): Outfit {
  const top = pick(rng, TOP_TYPES)
  const acc = rng() < 0.45 ? '없음' : pick(rng, ACCESSORIES.slice(1))
  return {
    top,
    topColor: pick(rng, OUTFIT_COLORS).hex,
    acc,
    accColor: pick(rng, OUTFIT_COLORS).hex,
    skin: pick(rng, SKIN_TONES),
    hair: pick(rng, HAIR_COLORS),
  }
}

function makeMember(rng: Rng, key: string, gender: Gender): Member {
  const outfit = makeOutfit(rng)
  const nick = rng() < 0.5 ? `${colorName(outfit.topColor)}${outfit.top}` : pick(rng, FUN_NICKS)
  const m: Member = { id: `${key}-m${int(rng, 100, 999)}`, nickname: nick, gender, outfit, meta: {} }
  if (rng() < 0.7) m.meta.age = { value: String(int(rng, 24, 34)), scope: 'public' }
  if (rng() < 0.6) m.meta.instagram = { value: `@${pick(rng, ['xmas', 'snow', 'pine', 'jingle', 'cozy'])}_${int(rng, 10, 99)}`, scope: 'matched' }
  if (rng() < 0.2) m.meta.blog = { value: `blog.example/${pick(rng, ['daily', 'film', 'run', 'cook'])}${int(rng, 1, 9)}`, scope: 'chat' }
  return m
}

/** 봇 테이블 프로필 — 시드와 시뮬레이션(새 테이블 입장)이 같이 쓴다. */
export function makeBotProfile(rng: Rng, key: string): GroupProfile {
  const n = pick(rng, [1, 2, 2, 2, 3, 3, 4])
  const lean = rng()
  const members = Array.from({ length: n }, (_, i) =>
    makeMember(rng, `${key}-${i}`, rng() < 0.35 + lean * 0.3 ? '여' : '남'),
  )
  const interests = pickN(rng, INTERESTS, int(rng, 2, 4))
  const mood = pick(rng, MOODS)
  const goal = pick(rng, GOALS)
  const answers = pickN(rng, QUESTIONS, 3).map((q) => ({ qid: q.id, answer: pick(rng, q.options) }))
  const drink = answers.find((a) => a.qid === 'first-drink')?.answer ?? '하이볼'
  const game = answers.find((a) => a.qid === 'game')?.answer ?? '밸런스 게임'
  const intro = pick(rng, INTROS)
    .replace('{interest}', interests[0])
    .replace('{n}', String(n))
    .replace('{goal}', goal)
    .replace('{mood}', mood)
    .replace('{drink}', drink)
    .replace('{game}', game)
  const shape = pick(rng, ORNAMENT_SHAPES).shape
  return {
    members,
    ornament: { shape, color: pick(rng, ORNAMENT_COLORS) },
    answers,
    interests,
    mood,
    intro,
    budget: pick(rng, [1, 2, 2, 3] as const),
    goal,
  }
}

const NOTE_TEXTS = [
  '{table}번 테이블 {color} {top} 입으신 분, 오늘 분위기 최고예요',
  '{table}번 테이블 웃음소리 덕분에 여기까지 따뜻해요',
  '합석하실 분! 저희 {mine}번 테이블은 {game} 준비돼 있어요',
  '산타 할아버지, 오늘은 꼭 좋은 인연 주세요',
  '{table}번 테이블 {acc} 너무 잘 어울려요',
  '메리 크리스마스! 오늘 여기 온 사람들 다 행복하길',
  '혼술하러 왔다가 트리 보고 기분 좋아졌어요',
  '{table}번 테이블 건배 소리 우렁차서 좋아요',
]

function makeNotes(rng: Rng, store: Store, groups: Group[], now: number): TreeNote[] {
  const count = int(rng, 3, 6)
  const out: TreeNote[] = []
  const papers: NotePaper[] = ['kraft', 'snow', 'berry', 'pine']
  for (let i = 0; i < count && groups.length > 1; i++) {
    const author = pick(rng, groups)
    const target = pick(
      rng,
      groups.filter((g) => g.id !== author.id),
    )
    const tm = target.members[0]
    let text = pick(rng, NOTE_TEXTS)
    const needsTarget = text.includes('{table}')
    if (text.includes('{acc}') && tm.outfit.acc === '없음') text = NOTE_TEXTS[0]
    text = text
      .replace('{table}', String(target.tableNo))
      .replace('{color}', colorName(tm.outfit.topColor))
      .replace('{top}', tm.outfit.top)
      .replace('{acc}', tm.outfit.acc)
      .replace('{mine}', String(author.tableNo))
      .replace('{game}', author.answers.find((a) => a.qid === 'game')?.answer ?? '밸런스 게임')
    const showTable = text.includes('저희') || rng() < 0.3
    out.push({
      id: `${store.id}-note-${i}`,
      storeId: store.id,
      groupId: author.id,
      fromTable: author.tableNo,
      showTable,
      toTable: needsTarget ? target.tableNo : undefined,
      text,
      paper: pick(rng, papers),
      createdAt: now - int(rng, 3, 80) * 60_000,
      hidden: false,
      reports: 0,
    })
  }
  return out
}

export function createSeed(now: number = Date.now()): DB {
  const db: DB = {
    v: 1,
    stores: {},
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
  for (const def of STORE_DEFS) {
    const store = makeStore(def, now)
    db.stores[store.id] = store
    const rng = rngFor(def.id)
    const groups: Group[] = def.botTables.map((tableNo) => {
      const id = `${def.id}-bot-${tableNo}`
      return {
        id,
        storeId: def.id,
        tableNo,
        createdAt: now - int(rng, 5, 95) * 60_000,
        active: true,
        isBot: true,
        credits: int(rng, 2, 6),
        ...makeBotProfile(rng, id),
      }
    })
    for (const g of groups) db.groups[g.id] = g
    for (const n of makeNotes(rng, store, groups, now)) db.notes[n.id] = n
    const recent = groups.slice(0, 4).map((g, i) => ({
      id: `${def.id}-ev-${i}`,
      storeId: def.id,
      kind: 'join' as const,
      text: `${g.tableNo}번 테이블이 트리에 오너먼트를 걸었어요`,
      at: g.createdAt,
    }))
    db.events.push(...recent)
  }
  db.events.sort((a, b) => b.at - a.at)
  return db
}
