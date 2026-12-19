// 홈·지도·매장 상세가 함께 쓰는 조각.
// - useLiveStores: 제휴 매장 + 실시간 수치 (솔로 그룹 수, 인원, 성비, 오늘 매칭) — 결정 5
// - DensityPom: 솔로 팀 수만큼 커지는 털뭉치 (초안 D5 솔로 밀도)
// - MiniRatio: 지도 핀용 작은 남녀 성비 막대 (대현 H11, 결정 5: 항상 표시)

import { useMemo, type CSSProperties } from 'react'
import { cx } from '../../components/ui'
import { storeLive, storesSorted, type StoreLive } from '../../domain/selectors'
import type { Store } from '../../domain/types'
import { useDB } from '../../store/useDB'
import s from './shared.module.css'

export interface LiveStore {
  store: Store
  live: StoreLive
}

/** 제휴 매장 목록과 실시간 수치. db 가 바뀔 때만 다시 계산한다. */
export function useLiveStores(): LiveStore[] {
  const db = useDB((st) => st.db)
  return useMemo(() => storesSorted(db).map((store) => ({ store, live: storeLive(db, store.id) })), [db])
}

/** 폼폼 지름(px). 면적이 팀 수에 비례하도록 제곱근으로 키운다. */
export const pomSize = (groups: number) => Math.round(26 + 10 * Math.sqrt(Math.max(0, groups)))

/** 지도 위 밀도 번짐 반지름(지도 단위) */
export const blobRadius = (groups: number) => Math.round(60 + 50 * Math.sqrt(Math.max(0, groups)))

export function DensityPom({ groups, scale = 1, className }: { groups: number; scale?: number; className?: string }) {
  return (
    <span
      className={cx(s.pom, groups === 0 && s.quiet, className)}
      style={{ '--size': `${Math.round(pomSize(groups) * scale)}px` } as CSSProperties}
      aria-hidden
    >
      {groups}
    </span>
  )
}

export function MiniRatio({ male, female, className }: { male: number; female: number; className?: string }) {
  const total = male + female
  return (
    <span className={cx(s.mini, className)} aria-hidden>
      {total === 0 ? (
        <span className={s.miniEmpty} />
      ) : (
        <>
          <span className={s.miniM} style={{ width: `${(male / total) * 100}%` }} />
          <span className={s.miniF} />
        </>
      )}
    </span>
  )
}

/** 실제 지도 좌표가 있는 매장인지 (예전에 저장된 데모 데이터에는 없을 수 있다) */
export const hasGeo = (store: Store) => Number.isFinite(store.geo?.lat) && Number.isFinite(store.geo?.lng)

/** 사용자가 움직임 줄이기를 켰는지 */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
