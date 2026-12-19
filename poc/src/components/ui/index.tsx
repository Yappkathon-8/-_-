// 공용 UI 컴포넌트. 기능 화면은 여기 것을 우선 쓰고, 화면 고유 스타일은 각자 *.module.css 로.

import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import type { Coupon } from '../../domain/types'
import { couponState } from '../../domain/selectors'
import { clock, hm, useNow } from '../../lib/time'
import s from './ui.module.css'

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

// ───────── Button ─────────

type Variant = 'berry' | 'gold' | 'snow' | 'ghost' | 'pine'
type Size = 's' | 'm' | 'l'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  block?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'snow', size = 'm', block, icon, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={cx(s.btn, s[variant], size !== 'm' && s[size], block && s.block, className)} {...rest}>
      {icon}
      {children}
    </button>
  )
}

/** 링크처럼 이동하는 버튼 (해시 라우터) */
export function ButtonLink({ to, variant = 'snow', size = 'm', block, icon, children, className }: { to: string; variant?: Variant; size?: Size; block?: boolean; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={cx(s.btn, s[variant], size !== 'm' && s[size], block && s.block, className)}>
      {icon}
      {children}
    </Link>
  )
}

// ───────── Sheet ─────────

export function Sheet({ open, onClose, title, children, light }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; light?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  // 부모가 다시 그려지며 onClose 가 바뀌어도 포커스를 다시 가져가지 않도록 최신 onClose 는 ref 로만 본다
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    ref.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // 2차 수정사항: 손잡이·제목 줄을 아래로 끌어서 닫기
  const [drag, setDrag] = useState(0)
  const start = useRef<{ y: number; t: number; id: number } | null>(null)
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    start.current = { y: e.clientY, t: performance.now(), id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current || e.pointerId !== start.current.id) return
    setDrag(Math.max(0, e.clientY - start.current.y))
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const st = start.current
    if (!st || e.pointerId !== st.id) return
    start.current = null
    const dy = e.clientY - st.y
    const fast = dy > 40 && performance.now() - st.t < 220
    setDrag(0)
    if (dy > 110 || fast) closeRef.current()
  }
  const dragProps = { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp }

  if (!open) return null
  // 시트는 항상 body 에 그린다. 헤더·트리 HUD 처럼 겹침 순서를 따로 갖는 요소 안에서 열려도
  // 하단 탭 같은 다른 요소 아래로 깔리지 않게 (2.5차 수정사항)
  return createPortal(
    <div className={s.backdrop} onClick={onClose}>
      <div
        ref={ref}
        className={cx(s.sheet, light && s.lightSheet, drag > 0 && s.sheetDragging)}
        style={drag > 0 ? { transform: `translateY(${drag}px)` } : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={s.sheetFur} aria-hidden {...dragProps}>
          <span className={s.grab} />
        </div>
        {title && (
          <div className={s.sheetHead} {...dragProps}>
            <h2 id={titleId} className={s.sheetTitle}>
              {title}
            </h2>
            <button className={s.close} onClick={onClose} aria-label="닫기">
              <X size={22} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}

// ───────── 작은 표시들 ─────────

export function Pill({ children, tone, icon, className }: { children: ReactNode; tone?: 'berry' | 'gold'; icon?: ReactNode; className?: string }) {
  return (
    <span className={cx(s.pill, tone === 'berry' && s.pillBerry, tone === 'gold' && s.pillGold, className)}>
      {icon}
      {children}
    </span>
  )
}

export function Stat({ value, label, style }: { value: ReactNode; label: ReactNode; style?: CSSProperties }) {
  return (
    <div className={s.stat} style={style}>
      <span className={s.statValue}>{value}</span>
      <span className={s.statLabel}>{label}</span>
    </div>
  )
}

export function TableTag({ no }: { no: number }) {
  return (
    <span className={s.tableTag}>
      {no}
      <small>번</small>
    </span>
  )
}

export function CreditPill({ credits }: { credits: number }) {
  return (
    <span className={s.credit} aria-label={`크레딧 ${credits}개`}>
      <span className={s.coin} aria-hidden />
      {credits}
    </span>
  )
}

/** 남녀 성비 막대 (대현 H11, 결정 5: 항상 표시) */
export function GenderBar({ male, female }: { male: number; female: number }) {
  const total = male + female
  const m = total ? (male / total) * 100 : 50
  return (
    <div className={s.gender}>
      <div className={s.genderBar} role="img" aria-label={`남자 ${male}명, 여자 ${female}명`}>
        {total > 0 && <span className={s.genderM} style={{ width: `${m}%` }} />}
        {total > 0 && <span className={s.genderF} style={{ width: `${100 - m}%` }} />}
      </div>
      <div className={s.genderLegend}>
        <span>남 {male}</span>
        <span>여 {female}</span>
      </div>
    </div>
  )
}

/** 남은 시간 mm:ss */
export function Countdown({ until, className }: { until: number; className?: string }) {
  const now = useNow(500)
  return <span className={cx('num', className)}>{clock(until - now)}</span>
}

// ───────── 쿠폰 티켓 ─────────

export function Ticket({ coupon, storeName, notch }: { coupon: Coupon; storeName?: string; notch?: string }) {
  const now = useNow(5000)
  const st = couponState(coupon, now)
  return (
    <div
      className={cx(s.ticket, coupon.kind === 'welcome' && s.ticketWelcome, st !== 'ready' && s.ticketDim)}
      style={notch ? ({ '--notch': notch } as CSSProperties) : undefined}
    >
      <div className={s.ticketMain}>
        <span className={s.ticketKind}>{coupon.kind === 'match' ? '합석 축하 쿠폰' : '2차 웰컴 쿠폰'}</span>
        <span className={s.ticketBenefit}>{coupon.benefit}</span>
        {storeName && <span className={s.ticketMeta}>{storeName}에서 사용</span>}
        <span className={s.ticketMeta}>
          {st === 'ready' && `${hm(coupon.expiresAt)}까지 사용 가능`}
          {st === 'used' && `${hm(coupon.usedAt!)}에 사용 완료`}
          {st === 'expired' && '유효시간이 지났어요'}
        </span>
      </div>
      <div className={s.ticketStub}>
        <span className={s.ticketCode}>{coupon.code}</span>
        <span className={s.ticketStubLabel}>직원에게 보여주세요</span>
      </div>
    </div>
  )
}

// ───────── 니트 띠 ─────────

/** 크리스마스 스웨터 니트 띠 (크랜베리 지그재그 + 흰 코 + 솔잎 바탕). 구분용으로 아껴 쓴다. */
export function KnitBand({ height = 22, colors = ['#d63447', '#fff7f2', '#2e7a57'] }: { height?: number; colors?: [string, string, string] | string[] }) {
  const id = useId().replace(/:/g, '')
  const [a, b, c] = colors
  return (
    <svg className={s.knit} style={{ height }} aria-hidden preserveAspectRatio="none" viewBox={`0 0 120 ${height}`}>
      <defs>
        <pattern id={`k${id}`} width="12" height={height} patternUnits="userSpaceOnUse">
          <rect width="12" height={height} fill={c} />
          <path d={`M0 ${height * 0.18} l3 3 3-3 3 3 3-3`} stroke={b} strokeWidth="1.6" fill="none" />
          <path d={`M0 ${height * 0.5} l6 ${height * 0.22} 6-${height * 0.22}`} stroke={a} strokeWidth="2.6" fill="none" />
          <path d={`M3 ${height * 0.5} l3 ${height * 0.12} 3-${height * 0.12}`} stroke={b} strokeWidth="1.2" fill="none" />
          <path d={`M0 ${height * 0.86} l3 -3 3 3 3 -3 3 3`} stroke={b} strokeWidth="1.6" fill="none" />
        </pattern>
      </defs>
      <rect width="120" height={height} fill={`url(#k${id})`} />
    </svg>
  )
}

// ───────── 빈 화면 ─────────

export function Empty({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className={s.empty}>
      {icon ?? <Mitten className={s.emptyMitten} />}
      <p className={s.emptyTitle}>{title}</p>
      {children && <div>{children}</div>}
      {action}
    </div>
  )
}

/** 털 방울 달린 벙어리장갑 일러스트 (빈 화면용) */
export function Mitten({ className, color = '#d63447' }: { className?: string; color?: string }) {
  return (
    <svg className={className} viewBox="0 0 56 56" aria-hidden>
      <ellipse cx="38.5" cy="26" rx="6" ry="9.5" transform="rotate(35 38.5 26)" fill={color} />
      <rect x="12" y="5" width="25" height="39" rx="12.5" fill={color} />
      <path d="M24.5 19.6c-1.7-2.5-5.3-1.5-5.3 1.3 0 2.3 5.3 5.3 5.3 5.3s5.3-3 5.3-5.3c0-2.8-3.6-3.8-5.3-1.3z" fill="#fff7f2" />
      <rect x="9" y="39" width="31" height="12" rx="6" fill="#fff" style={{ filter: 'drop-shadow(0 2px 2px rgba(74,43,34,.2))' }} />
    </svg>
  )
}

// ───────── 털 장식 · 폼폼 ─────────

/** 산타 모자 털 장식 띠. 부모 아래쪽에 붙이려면 style 로 position:absolute 와 bottom 을 준다. */
export function Fur({ height = 22, up, className, style }: { height?: number; up?: boolean; className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={cx('fur', up && 'fur-up', className)} style={{ '--fur-h': `${height}px`, ...style } as CSSProperties} />
}

const POM_TONES = {
  berry: undefined,
  gold: { '--pom': 'var(--gold)', '--pom-hi': '#ffe6a1', '--pom-lo': 'var(--gold-600)', color: 'var(--cocoa-ink)' },
  white: { '--pom': '#ffffff', '--pom-hi': '#ffffff', '--pom-lo': '#f1dcd3', color: 'var(--berry)' },
  pine: { '--pom': 'var(--pine)', '--pom-hi': '#5fae86', '--pom-lo': 'var(--pine-600)' },
} as const

/** 털뭉치 배지 (알림 수, 대기 수) */
export function Pom({ children, tone = 'berry', className, label }: { children?: ReactNode; tone?: keyof typeof POM_TONES; className?: string; label?: string }) {
  return (
    <span className={cx('pom', className)} style={POM_TONES[tone] as CSSProperties | undefined} aria-label={label}>
      {children}
    </span>
  )
}

// ───────── 세그먼트 ─────────

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className={s.seg} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} className={s.segBtn} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ───────── 입력 ─────────

export function Field({ label, hint, children, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className={s.field}>
      <label className={s.fieldLabel} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <span className={s.fieldHint}>{hint}</span>}
    </div>
  )
}

export const inputClass = s.input
export { cx }
