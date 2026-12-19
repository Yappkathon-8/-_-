import type { CouponTemplate, Policy, Scope } from './types'

/** 정책 기본값 — 설계 문서 6절. 매장마다 관리자 화면에서 바꿀 수 있다. */
export const DEFAULT_POLICY: Policy = {
  entryCredits: 3,
  chatCost: 1,
  chatMinutes: 5,
  requestTimeoutSec: 60,
}

export const POLICY_LIMITS: Record<keyof Policy, { min: number; max: number; step: number; unit: string; label: string }> = {
  entryCredits: { min: 0, max: 20, step: 1, unit: '크레딧', label: '입장 시 무료 크레딧' },
  chatCost: { min: 1, max: 10, step: 1, unit: '크레딧', label: '채팅 1회 비용' },
  chatMinutes: { min: 1, max: 30, step: 1, unit: '분', label: '1회 채팅 시간' },
  requestTimeoutSec: { min: 15, max: 300, step: 15, unit: '초', label: '채팅 신청 응답 대기' },
}

export const DEFAULT_MATCH_COUPON: CouponTemplate = {
  title: '합석 축하 쿠폰',
  benefit: '감자튀김 1개 서비스',
  validMinutes: 120,
  enabled: true,
}

export const DEFAULT_WELCOME_COUPON: CouponTemplate = {
  title: '2차 웰컴 쿠폰',
  benefit: '웰컴 드링크 1잔',
  validMinutes: 180,
  enabled: true,
}

/** 공개 범위 이름 (시우: 공개 범위 직접 설정) */
export const SCOPE_LABEL: Record<Scope, string> = {
  public: '전체 공개',
  chat: '채팅 상대에게',
  matched: '합석 후 공개',
  private: '비공개',
}

export const SCOPE_ORDER: Scope[] = ['public', 'chat', 'matched', 'private']

/** 트리 쪽지 최대 글자 수 */
export const NOTE_MAX = 80
/** 채팅 메시지 최대 글자 수 */
export const MESSAGE_MAX = 200
