// 기획자 마커 (사용자 요청: "누구의 기획으로 추가된 기능인지 마커 추가").
//
//   <Mark items={['S6', 'D2']} />                  기능 옆에 인라인으로
//   <Mark items={['W9']} float style={{ top: 8, right: 8 }} />   부모(position: relative) 모서리에 띄우기
//
// items 는 data/planItems.ts 의 항목 ID. 기획자·조정 여부·원문은 거기서 가져온다.
// 상단 PoC 바에서 마커를 끄면 아무것도 그리지 않는다.

import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { DECISIONS, PROPOSERS, planItem, proposerStyle, type PlanItem } from '../../data/planItems'
import type { Proposer } from '../../domain/types'
import { useMarkers } from '../../store/useDB'
import s from './mark.module.css'

interface MarkProps {
  items: string[]
  /** 부모 모서리에 절대 위치로 띄운다 */
  float?: boolean
  style?: CSSProperties
  className?: string
}

export function Mark({ items, float, style, className }: MarkProps) {
  const on = useMarkers()
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  if (!on) return null
  const list = items.map(planItem).filter(Boolean) as PlanItem[]
  if (!list.length) return null
  const order = PROPOSERS.map((p) => p.id)
  const people = [...new Set(list.map((p) => p.by))].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  const adjusted = list.some((p) => p.status === '조정')
  const label = `기획 출처: ${people.map((p) => proposerStyle(p).label).join(', ')}${adjusted ? ' (조정됨)' : ''}. 눌러서 원문 보기`
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={[s.marks, float && s.float, className].filter(Boolean).join(' ')}
        style={style}
        aria-label={label}
        title={label}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((v) => !v)
        }}
      >
        {people.map((p) => (
          <Tag key={p} who={p} />
        ))}
        {adjusted && <span className={s.adjusted}>조정</span>}
      </button>
      {open && <MarkPopover anchor={btn.current} items={list} onClose={() => setOpen(false)} />}
    </>
  )
}

export function Tag({ who }: { who: Proposer }) {
  const st = proposerStyle(who)
  if (who === '보완') return <span className={`${s.tag} ${s.dashed}`}>{st.label}</span>
  return (
    <span className={s.tag} style={{ '--bg': st.bg, '--ink': st.ink } as CSSProperties}>
      {st.label}
    </span>
  )
}

function MarkPopover({ anchor, items, onClose }: { anchor: HTMLElement | null; items: PlanItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: -9999, left: -9999 })

  useLayoutEffect(() => {
    if (!anchor || !ref.current) return
    const a = anchor.getBoundingClientRect()
    const w = ref.current.offsetWidth
    const h = ref.current.offsetHeight
    const vw = window.innerWidth
    const vh = window.innerHeight
    let top = a.bottom + 8
    if (top + h > vh - 12) top = Math.max(12, a.top - h - 8)
    const left = Math.min(Math.max(12, a.left), vw - w - 12)
    setPos({ top, left })
  }, [anchor])

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current?.contains(e.target as Node) || anchor?.contains(e.target as Node)) return
      onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onClose, true)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onClose, true)
    }
  }, [anchor, onClose])

  return createPortal(
    <div ref={ref} className={s.pop} style={pos} role="dialog" aria-label="기획 출처" onClick={(e) => e.stopPropagation()}>
      <div className={s.popHead}>
        <span>노션 기획 원문</span>
        <button className={s.popClose} onClick={onClose} aria-label="닫기">
          <X size={18} />
        </button>
      </div>
      {items.map((p) => (
        <div key={p.id} className={s.item}>
          <div className={s.itemTop}>
            <Tag who={p.by} />
            <span className={`${s.status} ${p.status === '조정' ? s.statusAdj : ''}`}>{p.status}</span>
          </div>
          <p className={s.quote}>{p.text}</p>
          {p.note && <p className={s.note}>{p.note}</p>}
          {p.decisions?.map((no) => {
            const d = DECISIONS.find((x) => x.no === no)
            return d ? (
              <p key={no} className={s.decision}>
                결정 {no}. {d.decided}
              </p>
            ) : null
          })}
        </div>
      ))}
      <Link to="/plan" className={s.planLink} onClick={onClose}>
        기획 반영표 전체 보기
      </Link>
    </div>,
    document.body,
  )
}

/** 기획자 색 범례 */
export function MarkLegend() {
  return (
    <div className={s.legend} aria-label="기획자 범례">
      {PROPOSERS.map((p) => (
        <Tag key={p.id} who={p.id} />
      ))}
    </div>
  )
}
