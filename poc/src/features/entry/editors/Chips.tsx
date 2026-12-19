// 편집기들이 같이 쓰는 작은 조각: 털실 칩, 털실 뭉치 색 스와치, 소제목.

import { Check } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { cx } from '../../../components/ui'
import { isLight } from './colors'
import s from './editors.module.css'

export function Chip({
  selected,
  onClick,
  children,
  dim,
  className,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  /** 더 고를 수 없을 때 흐리게 (누르면 이유를 알려줄 수 있게 disabled 는 쓰지 않는다) */
  dim?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      className={cx(s.chip, dim && !selected && s.chipDim, className)}
      aria-pressed={selected}
      onClick={onClick}
    >
      {selected && <Check aria-hidden />}
      {children}
    </button>
  )
}

export function Swatch({
  color,
  label,
  selected,
  onClick,
}: {
  color: string
  label: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={cx(s.swatch, isLight(color) && s.swatchLight)}
      style={{ '--sw': color } as CSSProperties}
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {selected && <Check aria-hidden />}
    </button>
  )
}

/** 편집기 안의 소제목 줄. 오른쪽에 상태(몇 개 골랐는지)나 마커를 붙인다. */
export function SubHead({ id, title, aside, children }: { id?: string; title: ReactNode; aside?: ReactNode; children?: ReactNode }) {
  return (
    <div className={s.subHead}>
      <h3 className={s.subTitle} id={id}>
        {title}
      </h3>
      {children}
      {aside && <span className={s.subAside}>{aside}</span>}
    </div>
  )
}
