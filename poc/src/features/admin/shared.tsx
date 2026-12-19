// 사장님 관리자 공용 조각 — 페이지 머리, 펠트 패널, 스테퍼, 스위치, 링 게이지, 활동 아이콘.

import type { LucideIcon } from 'lucide-react'
import { Coins, Footprints, Heart, LogOut, MessageCircle, Minus, Plus, StickyNote, Ticket, TicketCheck, TreePine } from 'lucide-react'
import { useId, type CSSProperties, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { cx } from '../../components/ui'
import type { ActivityKind } from '../../domain/types'
import { useDB } from '../../store/useDB'
import s from './admin.module.css'

/** 주소의 :storeId */
export function useStoreId(): string {
  return useParams().storeId ?? ''
}

// ───────── 숫자·시간 문구 ─────────

/** 120 → "2시간", 90 → "1시간 30분", 45 → "45분" */
export function minutesText(min: number): string {
  if (min < 60) return `${min}분`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}시간 ${m}분` : `${h}시간`
}

/** 남은 시간을 "1시간 42분" / "12분" / "40초" 로 */
export function remainText(ms: number): string {
  if (ms <= 0) return '0분'
  if (ms < 60_000) return `${Math.ceil(ms / 1000)}초`
  return minutesText(Math.ceil(ms / 60_000))
}

/** 받침이 있으면 withFinal, 없으면 withoutFinal (예: josa('쿠폰', '을', '를')) */
export function josa(word: string, withFinal: string, withoutFinal: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  if (code < 0 || code > 11171) return withoutFinal
  return code % 28 ? withFinal : withoutFinal
}

/** '으로'/'로' — 받침이 없거나 ㄹ 받침이면 '로' */
export function ro(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  if (code < 0 || code > 11171) return '로'
  const fin = code % 28
  return fin === 0 || fin === 8 ? '로' : '으로'
}

// ───────── 페이지 머리 ─────────

/** 호랑가시 잎 장식 (제목 옆) */
export function Holly({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 38" aria-hidden>
      <path
        d="M24 22c-3-7-9-12-17-12 1.6 2.2 1.4 4.3-.6 5.6 2.6.5 3.8 2.6 3 5-2.2.3-3.4 1.6-3.4 3.4 5.6 2.6 13.2 1.6 18-2z"
        fill="#2e7a57"
      />
      <path
        d="M24 22c3-7 9-12 17-12-1.6 2.2-1.4 4.3.6 5.6-2.6.5-3.8 2.6-3 5 2.2.3 3.4 1.6 3.4 3.4-5.6 2.6-13.2 1.6-18-2z"
        fill="#3e9a6c"
      />
      <path d="M24 22c-4-4-9.5-7.5-14.5-8.6M24 22c4-4 9.5-7.5 14.5-8.6" stroke="#1f5c41" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity=".55" />
      <circle cx="20.2" cy="24.2" r="4.6" fill="#d63447" />
      <circle cx="27.8" cy="24.6" r="4.6" fill="#b02538" />
      <circle cx="24" cy="18.6" r="4.6" fill="#e5505f" />
      <circle cx="22.6" cy="17.2" r="1.3" fill="#fff" opacity=".8" />
      <circle cx="18.8" cy="22.8" r="1.2" fill="#fff" opacity=".7" />
      <circle cx="26.4" cy="23.2" r="1.2" fill="#fff" opacity=".6" />
    </svg>
  )
}

export function PageHead({ title, marks, sub, aside }: { title: string; marks?: string[]; sub?: ReactNode; aside?: ReactNode }) {
  return (
    <header className={s.head}>
      <div className={s.headText}>
        <div className={s.titleRow}>
          <Holly className={s.holly} />
          <h1 className={s.title}>{title}</h1>
          {marks && <Mark items={marks} />}
        </div>
        {sub && <p className={s.sub}>{sub}</p>}
      </div>
      {aside && <div className={s.headAside}>{aside}</div>}
    </header>
  )
}

/** 머리 오른쪽: 이벤트가 열려 있는지 (누르면 이벤트 화면으로) */
export function EventStatus({ storeId }: { storeId: string }) {
  const active = useDB((st) => st.db.stores[storeId]?.event.active ?? false)
  return (
    <Link to={`/admin/${storeId}/event`} className={cx(s.status, !active && s.statusOff)}>
      <span className={cx(s.liveDot, !active && s.liveDotOff)} aria-hidden />
      {active ? '이벤트 진행 중' : '이벤트 닫힘'}
    </Link>
  )
}

// ───────── 펠트 패널 ─────────

export function Panel({
  title,
  marks,
  sub,
  actions,
  children,
  className,
  style,
}: {
  title?: ReactNode
  marks?: string[]
  sub?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  className?: string
  style?: CSSProperties
}) {
  const id = useId()
  return (
    <section className={cx('patch', s.panel, className)} style={style} aria-labelledby={title ? id : undefined}>
      {(title || actions) && (
        <div className={s.panelHead}>
          <div className={s.panelTitleRow}>
            {title && (
              <h2 id={id} className={s.panelTitle}>
                {title}
              </h2>
            )}
            {marks && <Mark items={marks} />}
          </div>
          {actions && <div className={s.panelActions}>{actions}</div>}
        </div>
      )}
      {sub && <p className={s.panelSub}>{sub}</p>}
      {children}
    </section>
  )
}

// ───────── 스테퍼 ─────────

export function Stepper({
  value,
  min,
  max,
  step = 1,
  unit,
  label,
  onChange,
  size = 'm',
  format,
}: {
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  label: string
  onChange: (v: number) => void
  size?: 's' | 'm'
  format?: (v: number) => ReactNode
}) {
  return (
    <div className={cx(s.stepper, size === 's' && s.stepperS)} role="group" aria-label={label}>
      <button
        type="button"
        className={s.stepBtn}
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        aria-label={`${label} 줄이기`}
      >
        <Minus />
      </button>
      <output className={s.stepValue} aria-live="polite">
        <span>{format ? format(value) : value}</span>
        {unit && <small>{unit}</small>}
      </output>
      <button
        type="button"
        className={s.stepBtn}
        onClick={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        aria-label={`${label} 늘리기`}
      >
        <Plus />
      </button>
    </div>
  )
}

// ───────── 스위치 ─────────

export function Switch({ checked, onChange, label, onText, offText }: { checked: boolean; onChange: (v: boolean) => void; label: string; onText: string; offText: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={cx(s.switch, checked && s.switchOn)} onClick={() => onChange(!checked)}>
      <span className={s.switchTrack} aria-hidden>
        <span className={s.switchKnob} />
      </span>
      <span>{checked ? onText : offText}</span>
    </button>
  )
}

// ───────── 링 게이지 ─────────

export function Ring({ value, size = 96, stroke = 13, color = 'var(--berry)', children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  const mid = size / 2
  // 채워진 호 위에만 바느질 땀을 놓는다 (마지막 간격을 둘레보다 길게 해서 반복되지 않게)
  const stitches = Math.floor((c * v - 6) / 7)
  const stitchDash = stitches >= 1 ? [...Array<string>(stitches - 1).fill('2.5 4.5'), `2.5 ${c}`].join(' ') : ''
  return (
    <div className={s.ring} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
        <circle cx={mid} cy={mid} r={r} fill="none" style={{ stroke: 'var(--wool)' }} strokeWidth={stroke} />
        {v > 0 && (
          <circle
            cx={mid}
            cy={mid}
            r={r}
            fill="none"
            style={{ stroke: color }}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * v} ${c}`}
            transform={`rotate(-90 ${mid} ${mid})`}
          />
        )}
        {stitchDash && (
          <circle
            cx={mid}
            cy={mid}
            r={r}
            fill="none"
            stroke="rgba(255,255,255,.6)"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeDasharray={stitchDash}
            strokeDashoffset={-3}
            transform={`rotate(-90 ${mid} ${mid})`}
          />
        )}
      </svg>
      <div className={s.ringCenter}>{children}</div>
    </div>
  )
}

// ───────── 털실 막대 ─────────

export function Yarn({ value, color, label }: { value: number; color?: string; label?: string }) {
  const v = Math.max(0, Math.min(1, value))
  return (
    <span className={s.yarn} style={color ? ({ '--c': color } as CSSProperties) : undefined} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <i style={{ width: v > 0 ? `max(16px, ${v * 100}%)` : 0 }} />
    </span>
  )
}

// ───────── 활동 아이콘 ─────────

export type Tone = 'berry' | 'pine' | 'gold' | 'sky' | 'mute'

const TONE_CLASS: Record<Tone, string | undefined> = {
  berry: undefined,
  pine: s.tonePine,
  gold: s.toneGold,
  sky: s.toneSky,
  mute: s.toneMute,
}

export function IconPom({ icon: Icon, tone = 'berry', className, label }: { icon: LucideIcon; tone?: Tone; className?: string; label?: string }) {
  return (
    <span className={cx(s.iconPom, TONE_CLASS[tone], className)} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <Icon />
    </span>
  )
}

export const ACTIVITY: Record<ActivityKind, { icon: LucideIcon; tone: Tone; label: string }> = {
  join: { icon: TreePine, tone: 'pine', label: '입장' },
  leave: { icon: LogOut, tone: 'mute', label: '퇴장' },
  note: { icon: StickyNote, tone: 'gold', label: '쪽지' },
  chat: { icon: MessageCircle, tone: 'sky', label: '채팅' },
  match: { icon: Heart, tone: 'berry', label: '합석 매칭' },
  'coupon-issued': { icon: Ticket, tone: 'gold', label: '쿠폰 발급' },
  'coupon-used': { icon: TicketCheck, tone: 'pine', label: '쿠폰 사용' },
  order: { icon: Coins, tone: 'gold', label: '주문' },
  second: { icon: Footprints, tone: 'berry', label: '2차' },
}

export function ActivityIcon({ kind }: { kind: ActivityKind }) {
  const a = ACTIVITY[kind]
  return <IconPom icon={a.icon} tone={a.tone} label={a.label} />
}
