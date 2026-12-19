// 채팅·쿠폰·2차 화면이 같이 쓰는 조각들.
//   <TableAvatar group={g} size={44} />  테이블 사진(없으면 번호 동그라미)
//   <TableLine group={g} big />          상대 테이블 한 줄 요약 (번호·인원·성비)
//   <Appeal group={g} />                 어필 한 줄 + 분위기·목표·관심사
//   <TimerRing from={a} until={b} />     남은 시간 링
//   <Contacts meId={id} other={g} />     공개 범위에 맞춘 연락처 (시우 W6)
//   useHasSecondStore(storeId)           2차로 갈 다른 제휴 매장이 있는지 (라이브는 얍식당 한 곳이라 없다)
//   <EndMatch match={m} meId={id} />     합석 끝내기(확인 시트) 또는 '합석 끝남 · 시각'

import { AtSign, Cake, DoorOpen, Link as LinkIcon, Phone } from 'lucide-react'
import { useCallback, useState, type CSSProperties, type ReactNode } from 'react'
import { Mark } from '../../components/mark/Mark'
import { Button, Sheet, TableTag, cx } from '../../components/ui'
import { canSee, relation, visibleMeta, type Relation } from '../../domain/selectors'
import type { Group, GroupId, Match, MetaKey } from '../../domain/types'
import { clock, hm, useNow } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './parts.module.css'

// ───────── 2차로 갈 다른 매장 ─────────

/** 지금 모드에 2차로 고를 수 있는 다른 제휴 매장이 있는지. 라이브는 얍식당 한 곳뿐이라 false. */
export function useHasSecondStore(storeId: string): boolean {
  return useDB((st) => Object.values(st.db.stores).some((x) => x.id !== storeId && x.event.active))
}

// ───────── 테이블 사진 ─────────

/** 어필 사진이 있으면 동그란 사진, 없으면 테이블 번호 동그라미 */
export function TableAvatar({ group, size = 44, className }: { group: Group | undefined; size?: number; className?: string }) {
  const [failed, setFailed] = useState<string>()
  const style = { '--av': `${size}px` } as CSSProperties
  if (group?.photo && failed !== group.photo) {
    const src = group.photo
    return <img src={src} alt="" className={cx(s.avatar, s.avatarPhoto, className)} style={style} onError={() => setFailed(src)} />
  }
  return (
    <span className={cx(s.avatar, className)} style={style} aria-hidden>
      {group ? group.tableNo : '?'}
    </span>
  )
}

// ───────── 인원 ─────────

/** 인원과 성비. 원탭 등록이라 인원을 아직 안 적었으면 '인원 미정' */
export function People({ group }: { group: Group }) {
  let male = 0
  for (const m of group.members) if (m.gender === '남') male++
  const total = group.members.length
  const female = total - male
  return (
    <span className={s.people}>
      <span className={s.count}>{total > 0 ? `${total}명` : '인원 미정'}</span>
      {male > 0 && <span className={cx(s.g, s.gm)}>남 {male}</span>}
      {female > 0 && <span className={cx(s.g, s.gf)}>여 {female}</span>}
      {!group.active && <span className={s.gone}>퇴장했어요</span>}
    </span>
  )
}

// ───────── 상대 테이블 한 줄 ─────────

export function TableLine({ group, big, className }: { group: Group | undefined; big?: boolean; className?: string }) {
  if (!group) {
    return (
      <span className={cx(s.line, className)}>
        <span className={s.count}>알 수 없는 테이블</span>
      </span>
    )
  }
  return (
    <span className={cx(s.line, big && s.big, className)}>
      <TableTag no={group.tableNo} />
      <People group={group} />
    </span>
  )
}

// ───────── 어필 ─────────

export function Appeal({ group, interests = true }: { group: Group; interests?: boolean }) {
  const shownInterests = interests ? group.interests.slice(0, 3) : []
  const hasTags = !!group.mood || !!group.goal || shownInterests.length > 0
  if (!group.intro && !hasTags) return null
  return (
    <div className={s.appeal}>
      {group.intro && <p className={s.intro}>{group.intro}</p>}
      {hasTags && (
        <div className={s.tags}>
          {group.mood && <span className={s.mood}>{group.mood}</span>}
          {group.goal && <span className={s.goal}>{group.goal}</span>}
          {shownInterests.map((i) => (
            <span key={i} className={s.interest}>
              {i}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// ───────── 남은 시간 링 ─────────

/** from~until 구간의 남은 시간을 링으로 보여준다. urgentMs 이하로 남으면 크랜베리로 바뀐다. */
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
      <span className={s.ringText} style={{ fontSize: size >= 64 ? 17 : 14 }} aria-hidden>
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
  const rel = useDB((st) => relation(st.db, meId, other.id))
  const sns = other.sns && other.sns.value.trim() && canSee(other.sns.scope, rel) ? other.sns.value.trim() : undefined
  const rows = other.members.map((m) => ({ m, meta: visibleMeta(rel, m) }))
  const any = !!sns || rows.some((r) => r.meta.length > 0)
  return (
    <div className={s.contacts}>
      <div className={s.contactsHead}>
        <span className={s.contactsTitle}>{title ?? `${other.tableNo}번 테이블 연락처`}</span>
        <Mark items={['W6']} />
      </div>
      {sns && (
        <p className={s.sns}>
          <AtSign aria-hidden />
          <span className="sr-only">테이블 SNS</span>
          {sns}
        </p>
      )}
      {rows.length > 0 && (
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
      )}
      <p className={s.contactsNote}>{contactsNote(rel, any)} 공개 범위는 각 테이블이 직접 정해요.</p>
    </div>
  )
}

// ───────── 합석 끝내기 (2차 수정사항) ─────────

/** 합석 중이면 '합석 끝내기' 버튼(누르면 확인 시트), 끝난 합석이면 '합석 끝남 · 시각'. */
export function EndMatch({ match, meId, className }: { match: Match; meId: GroupId; className?: string }) {
  const [ask, setAsk] = useState(false)
  const close = useCallback(() => setAsk(false), [])
  if (match.endedAt) {
    return (
      <p className={cx(s.matchOver, className)}>
        합석 끝남 · <span className="num">{hm(match.endedAt)}</span>
      </p>
    )
  }
  const end = () => {
    const r = actions.endMatch(match.id, meId)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    setAsk(false)
    toast('합석을 끝냈어요. 다시 다른 테이블과 채팅할 수 있어요.', 'success')
  }
  return (
    <>
      <Button className={cx(s.endBtn, className)} icon={<DoorOpen />} onClick={() => setAsk(true)}>
        합석 끝내기
      </Button>
      <Sheet open={ask} onClose={close} title="합석을 끝낼까요?">
        <div className={s.endSheet}>
          <p className={s.endCopy}>합석이 끝나면 두 테이블 모두 다시 다른 테이블과 채팅할 수 있어요. 테이블을 나가도 합석이 끝나요.</p>
          <Button variant="berry" block icon={<DoorOpen />} onClick={end}>
            합석 끝내기
          </Button>
          <Button variant="ghost" block onClick={close}>
            계속 합석할게요
          </Button>
        </div>
      </Sheet>
    </>
  )
}
