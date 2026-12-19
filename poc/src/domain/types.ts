// 테이블 트리 PoC 도메인 타입.
// 모든 상태는 DB 하나에 들어 있고, 변경은 domain/logic.ts 의 순수 함수로만 한다.

export type Proposer = '초안' | '예원' | '성빈' | '대현' | '시우' | '보완'

export type StoreId = string
export type GroupId = string

/** 매장별 운영 정책. B2B 관리자 > 크레딧·주문 화면에서 바꾼다. (대현 + 결정 3·7) */
export interface Policy {
  /** 입장 시 무료 크레딧 */
  entryCredits: number
  /** 채팅 1회 신청 비용 */
  chatCost: number
  /** 1회성 채팅 시간(분) */
  chatMinutes: number
  /** 채팅 신청 응답 대기 시간(초). 지나면 만료 + 환불 */
  requestTimeoutSec: number
}

export type MenuKind = '술' | '안주'
export interface MenuItem {
  id: string
  name: string
  kind: MenuKind
  price: number
  /** 주문 1개당 지급 크레딧 (결정 3: 관리자에서 설정) */
  credit: number
}

export interface CouponTemplate {
  title: string
  benefit: string
  validMinutes: number
  enabled: boolean
}

export type TableShape = 'round' | 'square' | 'bar'
/** 3D 매장 평면 위 테이블 자리. x, z 는 매장 중심 기준 미터 단위(대략 -7 ~ 7). */
export interface TableSpot {
  no: number
  x: number
  z: number
  seats: 2 | 4 | 6
  shape: TableShape
}

export type TreeTheme = 'classic' | 'snow' | 'gold'

export interface StoreEvent {
  name: string
  active: boolean
  startedAt: number
  theme: TreeTheme
}

/** 대시보드·지도용 시드 기준값. 실시간 수치는 여기에 DB 기록을 더해 계산한다. */
export interface StoreBase {
  matchesToday: number
  matchesTotal: number
  /** 오늘 방문한 테이블 수(참여율 분모) */
  tableVisitsToday: number
  /** 오늘 이벤트에 참여한 테이블 수(현재 참여 중인 그룹 제외 누적분) */
  joinedToday: number
  /** 다른 매장에서 2차로 들어온 팀 수 */
  inflow: number
  /** 이 매장에서 매칭 후 2차로 나간 팀 수 */
  outflow: number
  couponsIssued: number
  couponsUsed: number
  /** 크레딧이 지급된 주문 수와 금액 */
  creditOrders: number
  creditOrderAmount: number
  /** 이벤트로 처음 온 손님 비율(0~1) — 예원: 신규 고객 유입 */
  newGuestRate: number
}

export interface Store {
  id: StoreId
  name: string
  category: string
  area: string
  address: string
  /** 일러스트 지도 좌표 (viewBox 0 0 1000 700) — 데모의 그림 지도용 */
  map: { x: number; y: number }
  /** 실제 지도 좌표 (매장 밖 지도 마커) */
  geo: { lat: number; lng: number }
  hours: string
  /** 분위기 태그 — AI 2차 추천에 쓰인다 */
  mood: string[]
  /** 1 저렴 ~ 3 비쌈 */
  priceLevel: 1 | 2 | 3
  signature: string
  /** 시우: 매장 홍보 문구 */
  promo: string
  event: StoreEvent
  policy: Policy
  menu: MenuItem[]
  coupons: { match: CouponTemplate; welcome: CouponTemplate }
  tables: TableSpot[]
  /** 3D 매장에서 트리가 서 있는 자리 */
  treeSpot: { x: number; z: number }
  base: StoreBase
}

export type Gender = '남' | '여'
export type TopType = '니트' | '반팔' | '코트'
export type Accessory = '없음' | '머플러' | '볼캡'

/** 성빈: 착장 아바타. 상의와 모자/머플러만 허용. */
export interface Outfit {
  top: TopType
  topColor: string
  acc: Accessory
  accColor: string
  skin: string
  hair: string
}

/** 공개 범위 (시우: 선택적 연락처 공개 / 성빈: 최소한의 재미 정보) */
export type Scope = 'public' | 'chat' | 'matched' | 'private'
export type MetaKey = 'instagram' | 'blog' | 'age' | 'phone'
export interface MetaField {
  value: string
  scope: Scope
}

export interface Member {
  id: string
  nickname: string
  gender: Gender
  outfit: Outfit
  meta: Partial<Record<MetaKey, MetaField>>
}

export type OrnamentShape = 'ball' | 'star' | 'bell' | 'gift' | 'candy' | 'heart'

/** 대현: 백지 대신 질문지에 답하는 자기 어필 */
export interface Answer {
  qid: string
  answer: string
}

/** 참여 단위 = 테이블 (결정 2) */
export interface Group {
  id: GroupId
  storeId: StoreId
  tableNo: number
  createdAt: number
  active: boolean
  isBot: boolean
  members: Member[]
  ornament: { shape: OrnamentShape; color: string }
  answers: Answer[]
  /** 시우: 관심사 */
  interests: string[]
  /** 시우: 선호 분위기 */
  mood: string
  /** 시우: 자기소개(오너먼트 소개글) */
  intro: string
  /** 시우: 2차 예산 1 가볍게 ~ 3 넉넉하게 */
  budget: 1 | 2 | 3
  /** 예원: 오늘의 목표 (연애 목적이 아니어도 된다) */
  goal: string
  credits: number
  /** 예원: 어필 모달 — 우리 테이블 사진 (URL 또는 data URL) */
  photo?: string
  /** 예원·시우: 어필 모달 — 인스타 같은 SNS 와 공개 범위 */
  sns?: MetaField
}

export type NotePaper = 'kraft' | 'snow' | 'berry' | 'pine'

/** 트리에 거는 공개 쪽지 (결정 3·4·8: 무료, 전체 공개, 작성자가 익명/공개 선택, 지목 시 알림) */
export interface TreeNote {
  id: string
  storeId: StoreId
  /** 작성 그룹. showTable 이 false 면 화면에 절대 드러내지 않는다. */
  groupId: GroupId
  fromTable: number
  showTable: boolean
  toTable?: number
  text: string
  paper: NotePaper
  createdAt: number
  hidden: boolean
  reports: number
}

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'cancelled'

/** 크레딧 채팅 신청 기록. 수정사항(사용자 결정): 거절 단계 없이 신청하면 바로 채팅방이 열리고, 크레딧은 환불하지 않는다.
 *  지금은 status 'accepted' 로만 만들어진다 (pending 등은 예전 데이터 호환용). */
export interface ChatRequest {
  id: string
  storeId: StoreId
  from: GroupId
  to: GroupId
  createdAt: number
  expiresAt: number
  status: RequestStatus
  cost: number
  refunded: boolean
  roomId?: string
}

export interface ChatMessage {
  id: string
  from: GroupId | 'system'
  text: string
  at: number
}

/** 두 테이블만 보는 1회성 채팅방 (결정 4) */
export interface ChatRoom {
  id: string
  storeId: StoreId
  requestId: string
  /** 신청한 테이블 */
  a: GroupId
  /** 신청받은 테이블 */
  b: GroupId
  startedAt: number
  endsAt: number
  status: 'open' | 'ended'
  /** 합석하기를 누른 그룹 */
  join: Record<GroupId, boolean>
  messages: ChatMessage[]
  matchId?: string
}

export interface Match {
  id: string
  storeId: StoreId
  a: GroupId
  b: GroupId
  roomId: string
  at: number
  /** 2차 가게 선택 (초안·시우) */
  second?: { storeId: StoreId; by: GroupId; at: number }
  /** 2차 수정사항: 합석이 끝난 시각 (합석 끝내기 또는 한쪽 테이블 나가기). 없으면 합석 중 */
  endedAt?: number
}

export type CouponKind = 'match' | 'welcome'
export interface Coupon {
  id: string
  code: string
  kind: CouponKind
  /** 쿠폰을 쓸 수 있는 매장 */
  storeId: StoreId
  /** 매칭이 일어난 매장 */
  originStoreId: StoreId
  groupId: GroupId
  matchId: string
  title: string
  benefit: string
  issuedAt: number
  expiresAt: number
  usedAt?: number
}

export type CreditReason = 'entry' | 'chat' | 'refund' | 'order'
export interface CreditTx {
  id: string
  groupId: GroupId
  storeId: StoreId
  delta: number
  reason: CreditReason
  at: number
  note?: string
}

export interface OrderLine {
  menuId: string
  qty: number
}
export interface Order {
  id: string
  storeId: StoreId
  tableNo: number
  groupId?: GroupId
  items: OrderLine[]
  credits: number
  amount: number
  at: number
}

export type NotiKind =
  | 'note-tag'
  | 'chat-request'
  | 'chat-accepted'
  | 'chat-declined'
  | 'chat-expired'
  | 'chat-cancelled'
  | 'chat-ended'
  | 'join-pressed'
  | 'matched'
  | 'coupon'
  | 'credit'

export interface Notification {
  id: string
  groupId: GroupId
  kind: NotiKind
  title: string
  body: string
  at: number
  read: boolean
  /** 진동 + 푸시형 배너로 띄울지 (성빈: 말 걸면 진동·푸시) */
  buzz: boolean
  ref?: { roomId?: string; requestId?: string; noteId?: string; matchId?: string; couponId?: string }
}

export type ActivityKind =
  | 'join'
  | 'leave'
  | 'note'
  | 'chat'
  | 'match'
  | 'coupon-issued'
  | 'coupon-used'
  | 'order'
  | 'second'

export interface ActivityEvent {
  id: string
  storeId: StoreId
  kind: ActivityKind
  text: string
  at: number
}

export interface DB {
  v: 1
  stores: Record<StoreId, Store>
  groups: Record<GroupId, Group>
  notes: Record<string, TreeNote>
  requests: Record<string, ChatRequest>
  rooms: Record<string, ChatRoom>
  matches: Record<string, Match>
  coupons: Record<string, Coupon>
  txs: CreditTx[]
  orders: Order[]
  notis: Record<string, Notification>
  /** 최근 활동 (최대 200개, 최신이 앞) */
  events: ActivityEvent[]
}

/** 로직 함수의 결과. 실패하면 화면에 보여줄 한국어 메시지를 담는다. */
export type Result<T = undefined> =
  | { ok: true; value: T }
  | { ok: false; error: string; code: string }
