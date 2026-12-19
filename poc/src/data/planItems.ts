// 노션 「테이블 트리」의 모든 기획 항목 — 마커(Mark)와 기획 반영표(#/plan)의 단일 출처.
// text 는 노션 원문을 최대한 그대로 옮겼다.

import type { Proposer } from '../domain/types'

export type PlanStatus = '반영' | '조정' | '제외'

export interface PlanItem {
  id: string
  by: Proposer
  /** 노션 원문 */
  text: string
  status: PlanStatus
  /** 관련 결정 번호 (decisions) */
  decisions?: number[]
  /** 조정·제외 사유 또는 구현 메모 */
  note?: string
  /** 구현 위치 (해시 경로). :storeId 는 시연 매장으로 바뀐다. */
  where?: { label: string; to?: string }[]
}

export interface Decision {
  no: number
  topic: string
  between: string
  decided: string
}

export const DECISIONS: Decision[] = [
  {
    no: 1,
    topic: '테이블 번호 공개 시점',
    between: '초안·시우(상호 수락 후 공개) vs 성빈·대현(처음부터 공개)',
    decided: '처음부터 공개. 3D 매장에 솔로 테이블과 번호를 표시하고, 테이블 클릭·조이스틱으로 바로 말을 건다.',
  },
  {
    no: 2,
    topic: '참여 단위',
    between: '성빈(개인 아바타·프로필) vs 시우·대현(솔로 그룹·테이블)',
    decided: '테이블 = 그룹. 어필·채팅·매칭·크레딧·쿠폰은 그룹 단위, 아바타는 멤버마다 꾸민다.',
  },
  {
    no: 3,
    topic: '크레딧·채팅과 쪽지',
    between: '대현(크레딧 5분 채팅) vs 초안(익명 쪽지 → 상호 수락)',
    decided:
      '트리에 붙이는 쪽지는 무료. 테이블 간 대화는 쪽지 없이 채팅만, 채팅은 크레딧으로만. 채팅 비용과 메뉴 주문 시 지급 크레딧은 B2B 관리자에서 설정.',
  },
  {
    no: 4,
    topic: '쪽지 공개 범위',
    between: '성빈(트리 공개 플러팅) vs 시우(그룹에 1:1 쪽지)',
    decided: '트리는 전체 공개. 테이블 간 쪽지는 없고 채팅만 가능하며, 채팅은 두 테이블끼리만 본다.',
  },
  {
    no: 5,
    topic: '지도·매장 상세 정보',
    between: '대현(남녀 성비 + 빈자리) vs 초안(빈자리 말고 사람) · 예원·성빈(소개팅 앱처럼 보이지 않게)',
    decided: '솔로 그룹 수 + 오늘 매칭 수 + 남녀 성비(항상 표시). 빈자리는 표시하지 않는다.',
  },
  {
    no: 6,
    topic: '같이 술 마실 사람 게시판',
    between: '대현 B2C 기획 (별도 운영 정책 필요)',
    decided: '이번 PoC에서 제외하고 추후 기능으로 표기한다.',
  },
  {
    no: 7,
    topic: '채팅 시작과 매칭 기준',
    between: '대현(1회성 채팅 링크) + 초안(매칭되면 즉시 쿠폰)',
    decided:
      '(수정) 거절 단계 없이, 채팅을 걸면 크레딧이 들어가고 바로 5분 채팅이 열린다. 상대 폰에는 진동·알림. 크레딧은 환불하지 않는다. 채팅 중 양쪽이 ‘합석하기’를 누르면 매칭 1건 + 양쪽 쿠폰.',
  },
  {
    no: 8,
    topic: '트리 쪽지 작성자 표시',
    between: '초안(익명 쪽지) vs 성빈(지목 플러팅)',
    decided: '작성자가 익명/테이블 공개를 고른다. 받는 테이블을 지목하면 그 테이블에 진동·알림이 간다.',
  },
]

const S = ':storeId'

export const PLAN_ITEMS: PlanItem[] = [
  // ───────── 초안 ─────────
  { id: 'D1', by: '초안', text: '매장 안: 기존 테이블오더 QR로 진입 → 매장별 트리', status: '반영', where: [{ label: 'QR 입장', to: `/qr/${S}/3` }, { label: '트리', to: `/s/${S}/tree` }] },
  { id: 'D2', by: '초안', text: '익명 쪽지를 트리에 건다', status: '조정', decisions: [3, 4, 8], note: '트리 쪽지는 무료·전체 공개. 익명이 기본이지만 작성자가 테이블 번호 공개를 고를 수 있다. 테이블 간 1:1 쪽지는 없다.', where: [{ label: '트리 쪽지', to: `/s/${S}/tree` }] },
  { id: 'D3', by: '초안', text: '상호 수락 시 테이블 위치가 공개된다', status: '조정', decisions: [1, 7], note: '테이블 번호는 처음부터 공개. ‘상호 수락’은 양쪽이 모두 누르는 ‘합석하기’로 옮겨졌다.', where: [{ label: '채팅', to: `/s/${S}/chats` }] },
  { id: 'D4', by: '초안', text: '매칭되면 즉시 쓸 수 있는 쿠폰 발급', status: '반영', decisions: [7], note: '양쪽이 합석하기를 누르는 순간 두 테이블 모두에 쿠폰이 나온다.', where: [{ label: '쿠폰함', to: `/s/${S}/coupons` }] },
  { id: 'D5', by: '초안', text: '매장 밖: 솔로 밀도 지도 — 제휴 매장에 지금 솔로가 몇 명 있는지 실시간', status: '반영', where: [{ label: '지도', to: '/map' }] },
  { id: 'D6', by: '초안', text: '2차 송객: 매칭된 두 사람이 2차 가게를 고르면 그 가게 웰컴 쿠폰 발급', status: '반영', note: '매칭된 두 테이블 중 누구나 한 번 고르면 양쪽 모두 웰컴 쿠폰을 받는다 (PoC 판단).', where: [{ label: '2차 가게', to: `/s/${S}/chats` }] },
  { id: 'D7', by: '초안', text: '매장 관리자용 쿠폰 확인 페이지', status: '반영', where: [{ label: '쿠폰 관리', to: `/admin/${S}/coupons` }] },
  { id: 'D8', by: '초안', text: '뺄 것: POS/테이블오더 API 연동 → 직원 수기 확인으로 대체', status: '반영', note: '쿠폰은 직원이 코드를 확인하고, 주문 크레딧은 직원이 관리자 화면에 입력한다.', where: [{ label: '크레딧·주문', to: `/admin/${S}/credits` }] },
  { id: 'D9', by: '초안', text: '뺄 것: 자동 정산 → 사용 내역 집계까지만', status: '반영', where: [{ label: '쿠폰 집계', to: `/admin/${S}/coupons` }] },
  { id: 'D10', by: '초안', text: '뺄 것: 본인인증, 실제 제휴', status: '제외', note: '초안대로 PoC 범위 밖.' },
  { id: 'D11', by: '초안', text: '리스크 대응: 데모용 시드 매장 5~6곳과 가상 유저, 2기기 시연 시나리오 (목업)', status: '반영', note: '시드 매장 6곳과 봇 테이블. 같은 브라우저에서 창 두 개를 열면 서로 다른 테이블로 동기화된다.', where: [{ label: '시연 가이드', to: '/guide' }] },
  { id: 'D12', by: '초안', text: '차별점: 빈자리와 평점이 아니라 지금 거기 있는 사람을 보여준다', status: '반영', decisions: [5], where: [{ label: '지도', to: '/map' }] },

  // ───────── 예원 ─────────
  { id: 'Y1', by: '예원', text: 'B2C 페인포인트: 크리스마스를 특별하게 보내고 싶지만 새로운 경험·추억을 만들 기회가 부족', status: '반영', note: '크리스마스 트리·오너먼트·눈 내리는 3D 매장으로 경험 자체를 특별하게.', where: [{ label: '홈', to: '/' }] },
  { id: 'Y2', by: '예원', text: '기능적 니즈: 일반 술집에서도 자연스럽게 다른 사람과 교류', status: '반영', note: '질문지 어필, AI 첫마디 추천으로 첫 말 걸기를 쉽게.', where: [{ label: '채팅', to: `/s/${S}/chats` }] },
  { id: 'Y3', by: '예원', text: '정서적 니즈: 크리스마스만큼은 평소와 다른 특별한 시간', status: '반영', where: [{ label: '트리', to: `/s/${S}/tree` }] },
  { id: 'Y4', by: '예원', text: '사회적 니즈: 새로운 인연을 만나거나 함께 즐길 추억', status: '반영', where: [{ label: '합석·2차', to: `/s/${S}/chats` }] },
  { id: 'Y5', by: '예원', text: '연애 목적이 없는 솔로도 충분히 타깃', status: '반영', note: '등록할 때 ‘오늘의 목표’(새 친구 만들기 / 같이 신나게 놀기 / 설레는 인연 / 분위기만 즐기기)를 고르고, AI 산타가 목표가 같은 테이블을 추천한다.', where: [{ label: 'QR 입장', to: `/qr/${S}/3` }] },
  { id: 'Y6', by: '예원', text: 'B2B: 소인원 고객의 추가 주문 유도', status: '반영', note: '주문하면 크레딧이 쌓여 채팅을 더 할 수 있다. 대시보드에 크레딧 주문 지표.', where: [{ label: '대시보드', to: `/admin/${S}` }] },
  { id: 'Y7', by: '예원', text: 'B2B: 크리스마스 시즌 차별화된 경험 제공', status: '반영', where: [{ label: '이벤트 개설', to: `/admin/${S}/event` }] },
  { id: 'Y8', by: '예원', text: 'B2B: 이벤트를 통한 신규 고객 유입', status: '반영', note: '대시보드에 신규 손님 비율.', where: [{ label: '대시보드', to: `/admin/${S}` }] },
  { id: 'Y9', by: '예원', text: 'B2B: 주변 제휴 매장과의 고객 연계', status: '반영', where: [{ label: '교차 송객', to: `/admin/${S}/network` }] },

  // ───────── 성빈 ─────────
  { id: 'S1', by: '성빈', text: '술 매장 밖에 있다면: 근처 술집들에 솔로 그룹이 얼마나 있는지 표시', status: '반영', where: [{ label: '지도', to: '/map' }] },
  { id: 'S2', by: '성빈', text: '매장 안에 있다면: 현재 술집 안 어느 테이블이 솔로 그룹인지', status: '반영', decisions: [1], where: [{ label: '3D 매장', to: `/s/${S}/floor` }] },
  { id: 'S3', by: '성빈', text: '몇 테이블이 솔로 그룹인지 표시', status: '반영', where: [{ label: '3D 매장', to: `/s/${S}/floor` }] },
  { id: 'S4', by: '성빈', text: '오늘 매치(솔로그룹 → 다른 솔로그룹 합석)된 그룹이 몇 팟인지 표시', status: '반영', where: [{ label: '3D 매장', to: `/s/${S}/floor` }] },
  { id: 'S5', by: '성빈', text: '크리스마스 트리를 3D로 렌더링 (three.js 필수, 회전 등 인터랙션)', status: '반영', where: [{ label: '트리', to: `/s/${S}/tree` }] },
  { id: 'S6', by: '성빈', text: '트리를 클릭하면 쪽지 작성 — “몇 번 테이블 ~~ 입으신 분 멋져요” 같은 플러팅이나 합석 요청', status: '반영', decisions: [3, 4, 8], note: '무료·전체 공개 쪽지. 받는 테이블을 지목하면 그 테이블에 진동·알림.', where: [{ label: '트리 쪽지', to: `/s/${S}/tree` }] },
  { id: 'S7', by: '성빈', text: '크리스마스 한정으로 분위기 타서 적극적으로 플러팅 권장', status: '반영', note: '쪽지 쓰기 화면의 예시 문구.', where: [{ label: '트리 쪽지', to: `/s/${S}/tree` }] },
  { id: 'S8', by: '성빈', text: '특정 테이블을 지목해 쪽지 바로 전달 — 테이블 클릭하면 쪽지 작성', status: '조정', decisions: [3, 4], note: '테이블 간 쪽지가 없어져서, 테이블을 누르면 크레딧 채팅 신청이 열린다.', where: [{ label: '3D 매장', to: `/s/${S}/floor` }] },
  { id: 'S9', by: '성빈', text: '내 프로필(아바타) 꾸미기 — 상의(니트·반팔·코트)와 색상, 머플러·볼캡만. 3D로 렌더링', status: '반영', decisions: [2], note: '테이블 멤버마다 아바타를 꾸민다.', where: [{ label: '내 테이블', to: `/s/${S}/me` }] },
  { id: 'S10', by: '성빈', text: '프로필 추가 메타데이터 (인스타, 블로그, 나이) — 소개팅 앱처럼 보이지 않게 최소한만', status: '반영', note: '시우의 공개 범위 설정과 합쳐 항목마다 공개 범위를 고른다.', where: [{ label: '내 테이블', to: `/s/${S}/me` }] },
  { id: 'S11', by: '성빈', text: '조이스틱으로 내 아바타를 특정 테이블로 이동해 바로 말 걸기', status: '조정', decisions: [3, 7], note: '‘말 걸기’는 크레딧 채팅 신청이다.', where: [{ label: '3D 매장', to: `/s/${S}/floor` }] },
  { id: 'S12', by: '성빈', text: '말을 걸면 상대 핸드폰에 진동과 푸시 알림', status: '반영', note: '웹 PoC 한계로 진동 API + 앱 안 푸시형 배너로 보여준다.', where: [{ label: '알림', to: `/s/${S}/floor` }] },

  // ───────── 대현 ─────────
  { id: 'H1', by: '대현', text: '가게 테이블 오더에 우리 서비스로 들어오는 경로', status: '반영', note: '테이블 QR → 웹. 관리자에서 테이블별 QR 발급.', where: [{ label: 'QR 발급', to: `/admin/${S}/event` }] },
  { id: 'H2', by: '대현', text: '가게와 제휴, 가게별로 서비스 링크가 다름', status: '반영', where: [{ label: 'QR 발급', to: `/admin/${S}/event` }] },
  { id: 'H3', by: '대현', text: '가게 화면에 크리스마스 트리 + 트리에 자기 어필하는 트리 꾸미기', status: '반영', note: '오너먼트 = 테이블 어필. 매장 TV용 스크린 모드.', where: [{ label: '매장 스크린', to: `/screen/${S}` }, { label: '트리', to: `/s/${S}/tree` }] },
  { id: 'H4', by: '대현', text: '어필에 테이블 번호, 성별, 인원수를 함께 적기', status: '반영', decisions: [1], where: [{ label: 'QR 입장', to: `/qr/${S}/3` }] },
  { id: 'H5', by: '대현', text: '백지 대신 질문을 던지고 답하게 — 남녀가 서로 궁금한 것 위주', status: '반영', where: [{ label: 'QR 입장', to: `/qr/${S}/3` }] },
  { id: 'H6', by: '대현', text: '입장할 때 무료 크레딧', status: '반영', decisions: [3], where: [{ label: '크레딧·주문', to: `/admin/${S}/credits` }] },
  { id: 'H7', by: '대현', text: '특정 테이블과 대화 → 1회성 채팅 링크, 5분 동안 대화', status: '반영', decisions: [3, 4, 7], note: '(수정) 채팅을 걸면 바로 시작하고 크레딧은 돌려주지 않는다. 두 테이블만 본다.', where: [{ label: '채팅', to: `/s/${S}/chats` }] },
  { id: 'H8', by: '대현', text: '크레딧이 모자라면 술·안주 주문 → 직원이 그 테이블에 크레딧 추가', status: '반영', decisions: [3], note: '메뉴별 지급 크레딧을 관리자에서 설정.', where: [{ label: '크레딧·주문', to: `/admin/${S}/credits` }] },
  { id: 'H9', by: '대현', text: '트리는 예쁘게', status: '반영', where: [{ label: '트리', to: `/s/${S}/tree` }] },
  { id: 'H10', by: '대현', text: '지도로 어떤 술집이 서비스를 쓰는지 확인', status: '반영', where: [{ label: '지도', to: '/map' }] },
  { id: 'H11', by: '대현', text: '매장 안 남녀 성비 표기', status: '반영', decisions: [5], where: [{ label: '지도', to: '/map' }] },
  { id: 'H12', by: '대현', text: '술집 빈자리 여부', status: '제외', decisions: [5], note: '초안의 ‘빈자리가 아니라 사람’ 차별점을 지키기 위해 표시하지 않는다.' },
  { id: 'H13', by: '대현', text: '같이 술 마실 사람 구하는 게시판', status: '제외', decisions: [6], note: '운영 정책이 따로 필요해 추후 기능으로 미룬다.' },

  // ───────── 시우 ─────────
  { id: 'W0', by: '시우', text: '일반 술집·펍·와인바를 일시적으로 솔로들의 만남 공간으로 전환하는 서비스', status: '반영', note: '매장이 이벤트를 열고 닫는다.', where: [{ label: '이벤트 개설', to: `/admin/${S}/event` }] },
  { id: 'W1', by: '시우', text: '메인 화면: 오늘 전체 제휴 매장 매칭 성공 수 실시간', status: '반영', where: [{ label: '홈', to: '/' }] },
  { id: 'W2', by: '시우', text: '솔로 밀도 지도: 주변 제휴 술집별 실시간 솔로 그룹 수', status: '반영', where: [{ label: '지도', to: '/map' }] },
  { id: 'W3', by: '시우', text: '매장 상세: 오늘 매칭 수, 현재 참여 그룹 수, 매장 정보, 쿠폰 혜택', status: '반영', where: [{ label: '매장 상세', to: `/store/${S}` }] },
  { id: 'W4', by: '시우', text: '매장별 크리스마스 트리: 테이블 QR 입장, 매장 내 솔로 그룹 탐색', status: '반영', where: [{ label: '트리', to: `/s/${S}/tree` }] },
  { id: 'W5', by: '시우', text: '익명 어필: 그룹 인원, 관심사, 자기소개', status: '조정', decisions: [1], note: '테이블 번호가 공개되므로 ‘익명’은 연락처·실명을 드러내지 않는다는 뜻으로 남는다.', where: [{ label: '오너먼트', to: `/s/${S}/tree` }] },
  { id: 'W6', by: '시우', text: '선택적 연락처 공개: 인스타그램 ID·전화번호 선택 입력, 공개 범위 직접 설정', status: '반영', where: [{ label: '내 테이블', to: `/s/${S}/me` }] },
  { id: 'W7', by: '시우', text: '익명 매칭: 관심 그룹에 쪽지 전송, 상호 수락 후 테이블 위치 공개', status: '조정', decisions: [3, 4, 7], note: '쪽지 대신 크레딧으로 채팅을 걸고, 양쪽 합석하기로 매칭한다.', where: [{ label: '채팅', to: `/s/${S}/chats` }] },
  { id: 'W8', by: '시우', text: '2차 매장 연계: 주변 제휴 매장 추천, 웰컴 쿠폰 지급', status: '반영', where: [{ label: '2차 가게', to: `/s/${S}/chats` }] },
  { id: 'W9', by: '시우', text: 'AI 산타의 매칭 추천 — 관심사·인원·선호 분위기 분석, 추천 이유 제공. 3D 트리 꼭대기 별을 누르면 등장', status: '반영', note: '규칙 기반 목업 AI.', where: [{ label: '트리 별', to: `/s/${S}/tree` }] },
  { id: 'W10', by: '시우', text: 'AI 쪽지 도우미 — 상대 오너먼트 소개글로 자연스러운 첫 쪽지 추천', status: '조정', decisions: [3, 4], note: '테이블 간 쪽지가 없어져서 채팅 첫마디와 트리 쪽지 문구를 추천한다.', where: [{ label: '채팅', to: `/s/${S}/chats` }] },
  { id: 'W11', by: '시우', text: 'AI 2차 매장 추천 — 두 그룹의 취향·예산·거리를 종합', status: '반영', note: '규칙 기반 목업 AI.', where: [{ label: '2차 가게', to: `/s/${S}/chats` }] },
  { id: 'W12', by: '시우', text: 'B2B 이벤트 개설: 매장 전용 트리 생성, 테이블별 QR 발급', status: '반영', where: [{ label: '이벤트 개설', to: `/admin/${S}/event` }] },
  { id: 'W13', by: '시우', text: 'B2B 매장 홍보: 솔로 밀도 지도 안 매장 정보, 매칭 실적, 프로모션 노출', status: '반영', where: [{ label: '매장 홍보', to: `/admin/${S}/promo` }] },
  { id: 'W14', by: '시우', text: 'B2B 실시간 참여 관리: 참여 테이블, 솔로 그룹 수, 당일·누적 매칭', status: '반영', where: [{ label: '실시간 참여', to: `/admin/${S}/live` }] },
  { id: 'W15', by: '시우', text: 'B2B 쿠폰 관리: 쿠폰별 혜택 설정, 발급·사용 처리', status: '반영', where: [{ label: '쿠폰 관리', to: `/admin/${S}/coupons` }] },
  { id: 'W16', by: '시우', text: 'B2B 상권 내 교차 송객: 제휴 매장 간 2차 방문 고객 유치', status: '반영', where: [{ label: '교차 송객', to: `/admin/${S}/network` }] },
  { id: 'W17', by: '시우', text: 'B2B 성과 대시보드: 참여율, 매칭률, 쿠폰 사용률, 매장별 유입·유출', status: '반영', where: [{ label: '대시보드', to: `/admin/${S}` }] },
  { id: 'W18', by: '시우', text: '메인 카피: 🎄 오늘 산타가 이어준 인연 / 벌써 128쌍이 매칭됐어요!', status: '반영', where: [{ label: '홈', to: '/' }] },
  { id: 'W19', by: '시우', text: '매장 상세 카피: 💘 오늘 이곳에서 12쌍이 매칭됐어요! 현재 8팀의 솔로가 참여하고 있어요.', status: '반영', where: [{ label: '매장 상세', to: `/store/${S}` }] },

  // ───────── PoC 보완 (어느 기획에도 없지만 흐름을 잇기 위해 추가) ─────────
  { id: 'P1', by: '보완', text: '데모 툴바 — 손님 앱·사장님 관리자·매장 스크린 전환, 마커 켜고 끄기', status: '반영' },
  { id: 'P2', by: '보완', text: '봇 테이블 시뮬레이션과 데모 컨트롤 (봇이 채팅 신청·지목 쪽지·주문)', status: '반영' },
  { id: 'P3', by: '보완', text: '창 간 실시간 동기화 — 같은 브라우저에서 창 두 개로 2기기 시연', status: '반영', where: [{ label: '시연 가이드', to: '/guide' }] },
  { id: 'P4', by: '보완', text: '대기 중인 채팅 신청을 신청자가 취소하면 환불', status: '제외', decisions: [7], note: '(수정) 거절·대기 단계와 환불을 없애서 빠졌다.' },
  { id: 'P5', by: '보완', text: '관리자가 트리 쪽지를 숨김 처리', status: '반영', where: [{ label: '실시간 참여', to: `/admin/${S}/live` }] },
  { id: 'P6', by: '보완', text: '알림 센터 — 받은 진동·푸시 알림 모아보기', status: '반영' },
  { id: 'P7', by: '보완', text: '채팅 시간·응답 대기 시간도 관리자에서 설정 (시연 때 줄이기)', status: '반영', where: [{ label: '크레딧·주문', to: `/admin/${S}/credits` }] },
]

export const planItem = (id: string) => PLAN_ITEMS.find((p) => p.id === id)

export const PROPOSERS: { id: Proposer; label: string; bg: string; ink: string }[] = [
  { id: '초안', label: '초안', bg: '#EFE3D3', ink: '#4A2B22' },
  { id: '예원', label: '예원', bg: '#FFC9D6', ink: '#6B1830' },
  { id: '성빈', label: '성빈', bg: '#C4E2FF', ink: '#0F3A5C' },
  { id: '대현', label: '대현', bg: '#FFD49E', ink: '#5C3300' },
  { id: '시우', label: '시우', bg: '#E0D1FF', ink: '#33206B' },
  { id: '보완', label: 'PoC 보완', bg: 'transparent', ink: '#A5806F' },
]

export const proposerStyle = (p: Proposer) => PROPOSERS.find((x) => x.id === p) ?? PROPOSERS[0]

/** 경로 안의 :storeId 를 실제 매장으로 바꾼다. */
export const resolvePath = (to: string, storeId: string) => to.replace(':storeId', storeId)
