// 기획 반영표 계산 — data/planItems.ts 하나만 읽는다 (마커와 같은 출처).

import { DECISIONS, PLAN_ITEMS, PROPOSERS, type PlanItem, type PlanStatus } from '../../data/planItems'
import type { Proposer } from '../../domain/types'

export const STATUSES: PlanStatus[] = ['반영', '조정', '제외']

/** 상태 칩 옆에 붙는 쉬운 설명 */
export const STATUS_MEANING: Record<PlanStatus, string> = {
  반영: '기획대로 넣었어요',
  조정: '기획끼리 부딪혀서, 결정에 맞게 바꿔 넣었어요',
  제외: '이번 PoC에서는 뺐어요',
}

/** 항목 메모 앞에 붙는 이름 */
export const NOTE_LABEL: Record<PlanStatus, string> = {
  반영: '구현 메모',
  조정: '바뀐 점',
  제외: '뺀 이유',
}

/** 기획자별 한 줄 소개 (항목을 묶어 읽은 요약) */
export const PROPOSER_BLURB: Record<Proposer, string> = {
  초안: 'QR 트리, 익명 쪽지, 쿠폰, 솔로 밀도 지도, 2차 송객',
  예원: '손님이 오는 이유와 사장님이 얻는 것',
  성빈: '3D 트리와 매장, 아바타, 지목 쪽지, 진동 알림',
  대현: 'QR 진입, 질문지 어필, 크레딧 5분 채팅, 남녀 성비',
  시우: '서비스 정의, AI 산타, 사장님 관리자',
  보완: '어느 기획에도 없지만 PoC 흐름을 잇기 위해 더했어요',
}

/**
 * planItems.ts 에 화면 위치(where)가 없는 반영 항목의 위치 안내.
 * planItems.ts 에 where 가 생기면 그쪽이 먼저 쓰인다.
 */
export const EXTRA_WHERE: Record<string, { label: string; to?: string }[]> = {
  P1: [{ label: '상단 PoC 바' }],
  P2: [{ label: '상단 바의 데모' }, { label: '시연 가이드', to: '/guide' }],
  P4: [{ label: '채팅', to: '/s/:storeId/chats' }],
  P6: [{ label: '알림 센터', to: '/s/:storeId/tree' }],
}

export type StatusCounts = Record<PlanStatus, number>

const countOf = (items: PlanItem[]): StatusCounts => ({
  반영: items.filter((i) => i.status === '반영').length,
  조정: items.filter((i) => i.status === '조정').length,
  제외: items.filter((i) => i.status === '제외').length,
})

export const TOTAL = PLAN_ITEMS.length
export const COUNTS = countOf(PLAN_ITEMS)

export interface ProposerGroup {
  id: Proposer
  label: string
  items: PlanItem[]
  counts: StatusCounts
}

export const BY_PROPOSER: ProposerGroup[] = PROPOSERS.map((p) => {
  const items = PLAN_ITEMS.filter((i) => i.by === p.id)
  return { id: p.id, label: p.label, items, counts: countOf(items) }
})

export const MAX_PER_PROPOSER = Math.max(1, ...BY_PROPOSER.map((g) => g.items.length))

/** 결정 번호 → 그 결정과 이어진 항목 */
export const ITEMS_BY_DECISION: Record<number, PlanItem[]> = Object.fromEntries(
  DECISIONS.map((d) => [d.no, PLAN_ITEMS.filter((i) => i.decisions?.includes(d.no))]),
)

export const decisionTopic = (no: number) => DECISIONS.find((d) => d.no === no)?.topic

/** 화면 안 요소 id */
export const itemDomId = (id: string) => `plan-item-${id}`
export const decisionDomId = (no: number) => `plan-decision-${no}`
export const groupDomId = (who: Proposer) => `plan-group-${who === '보완' ? 'poc' : PROPOSERS.findIndex((p) => p.id === who)}`
