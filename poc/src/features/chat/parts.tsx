// 채팅·쿠폰·2차 화면이 같이 쓰는 조각들.
//   <TableLine group={g} big />       상대 테이블 한 줄 요약 (번호·인원·성비)
//   <Appeal group={g} />              어필 한 줄 + 분위기·목표·관심사
//   <TimerRing from={a} until={b} />  남은 시간 링
//   <Contacts meId={id} other={g} />  공개 범위에 맞춘 연락처 (시우 W6)

import { AtSign, Cake, Link as LinkIcon, Phone } from 'lucide-react'
import type { ReactNode } from 'react'
import { Mark } from '../../components/mark/Mark'
import { TableTag, cx } from '../../components/ui'
import { relation, visibleMeta, type Relation } from '../../domain/selectors'
import type { Group, GroupId, MetaKey } from '../../domain/types'
import { clock, useNow } from '../../lib/time'
import { useDB } from '../../store/useDB'
import s from './parts.module.css'

// ───────── 상대 테이블 한 줄 ─────────

export function TableLine({ group, big, className }: { group: Group | undefined; big?: boolean; className?: string }) {
  if (!group) {
    return (
      <span className={cx(s.line, className)}>
        <span className={s.count}>알 수 없는 테이블</span>
      </span>
    )
  }
  let male = 0
  for (const m of group.members) if (m.gender === '남') male++
  const female = group.members.length - male
  return (
    <span className={cx(s.line, big && s.big, className)}>
      <TableTag no={group.tableNo} />
      <span className={s.count}>{group.members.length}명</span>
      {male > 0 && <span className={cx(s.g, s.gm)}>남 {male}</span>}
      {female > 0 && <span className={cx(s.g, s.gf)}>여 {female}</span>}
      {!group.active && <span className={s.gone}>퇴장했어요</span>}
    </span>
  )
}

// ───────── 어필 ─────────

export function Appeal({ group, interests = true }: { group: Group; interests?: boolean }) {
  return (
    <div className={s.appeal}>
      {group.intro && <p className={s.intro}>{group.intro}</p>}
      <div className={s.tags}>
        {group.mood && <span className={s.mood}>{group.mood}</span>}
        {group.goal && <span className={s.goal}>{group.goal}</span>}
        {interests &&
          group.interests.slice(0, 3).map((i) => (
            <span key={i} className={s.interest}>
              {i}
            </span>
          ))}
      </div>
    </div>
  )
}

// ───────── 남은 시간 링 ─────────

/** from~until 구간의 남은 시간을 털실 링으로 보여준다. urgentMs 이하로 남으면 크랜베리로 바뀐다. */
export function TimerRing({ from, until, size = 56, urgentMs = 15_000 }: { from: number; until: number; size?: number; urgentMs?: number }) {
  const now = useNow(500)
  const total = Math.max(1, until - from)
  const left = Math.max(0, until - now)
  const frac = Math.min(1, left / total)
  const stroke = size >= 64 ? 6 : 5
  const r = (size - stroke) / 2 - 1
  const c = 2 * Math.PI * r
  const mid = size / 2
  return (
    <span
      className={cx(s.ring, left <= urgentMs && s.urgent)}
      style={{ width: size, height: size }}
      role="timer"
      aria-label={`남은 시간 ${clock(left)}`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle className={s.track} cx={mid} cy={mid} r={r} strokeWidth={stroke} />
        <circle
          className={s.bar}
          cx={mid}
          cy={mid}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          transform={`rotate(-90 ${mid} ${mid})`}
        />
      </svg>
      <span className={s.ringText} style={{ fontSize: size >= 64 ? 18 : 14 }} aria-hidden>
        {clock(left)}
      </span>
    </span>
  )
}

// ───────── 연락처 (시우 W6: 선택적 연락처 공개 + 성빈 S10 메타데이터) ─────────

const META_ICON: Record<MetaKey, ReactNode> = {
  instagram: <AtSign aria-hidden />,
  blog: <LinkIcon aria-hidden />,
  age: <Cake aria-hidden />,
  phone: <Phone aria-hidden />,
}

function contactsNote(rel: Relation, any: boolean): string {
  if (rel === 'matched') return any ? '합석한 테이블에게 공개한 정보까지 보여요.' : '공개한 연락처가 없어요. 합석해서 직접 물어봐요.'
  if (rel === 'chat') return any ? '채팅 상대에게 공개한 정보까지 보여요. 합석하면 더 보일 수 있어요.' : '아직 공개한 정보가 없어요. 합석하면 더 보일 수 있어요.'
  return any ? '전체 공개한 정보만 보여요.' : '전체 공개한 정보가 없어요.'
}

export function Contacts({ meId, other, title }: { meId: GroupId; other: Group; title?: string }) {
  const db = useDB((st) => st.db)
  const rel = relation(db, meId, other.id)
  const rows = other.members.map((m) => ({ m, meta: visibleMeta(rel, m) }))
  const any = rows.some((r) => r.meta.length > 0)
  return (
    <div className={s.contacts}>
      <div className={s.contactsHead}>
        <span className={s.contactsTitle}>{title ?? `${other.tableNo}번 테이블 연락처`}</span>
        <Mark items={['W6']} />
      </div>
      <ul className={s.members}>
        {rows.map(({ m, meta }) => (
          <li key={m.id} className={s.member}>
            <span className={s.memberName}>
              <span className={cx(s.g, m.gender === '남' ? s.gm : s.gf)}>{m.gender}</span>
              {m.nickname}
            </span>
            {meta.length > 0 ? (
              <span className={s.metaList}>
                {meta.map((x) => (
                  <span key={x.key} className={s.meta}>
                    {META_ICON[x.key]}
                    <span className="sr-only">{x.label}</span>
                    {x.key === 'age' ? `${x.value}살` : x.value}
                  </span>
                ))}
              </span>
            ) : (
              <span className={s.metaNone}>공개한 정보가 없어요</span>
            )}
          </li>
        ))}
      </ul>
      <p className={s.contactsNote}>{contactsNote(rel, any)} 공개 범위는 각 테이블이 직접 정해요.</p>
    </div>
  )
}
