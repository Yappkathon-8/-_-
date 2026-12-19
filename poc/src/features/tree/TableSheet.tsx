// 오너먼트 시트 — 오너먼트 하나 = 테이블 하나 (시우 W5, 대현 H3·H4).
// 사진, 인원, 소개, 관심사, 질문 답, 공개된 SNS 를 보고 시트 안에서 바로 채팅을 걸거나 쪽지를 쓴다.
// 이전/다음 버튼과 좌우 스와이프로 시트를 닫지 않고 다른 테이블을 테이블 번호 순서로 넘겨 본다.

import { AtSign, ChevronLeft, ChevronRight, MessageCircle, PenLine, Send } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, Empty, Sheet, cx } from '../../components/ui'
import { questionById } from '../../data/catalog'
import { DEFAULT_POLICY } from '../../domain/policy'
import { activeMatchOf, canSee, isJoined, openRoomWith, otherSide, relation, visibleMeta } from '../../domain/selectors'
import type { DB, Group, GroupId } from '../../domain/types'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './tree.module.css'

const txt = (v?: string) => (v ?? '').trim()

// ───────── 작은 조각 (AI 산타 시트도 같이 쓴다) ─────────

/** 남 N / 여 N. 아직 인원을 적지 않았으면 '인원 미정' */
export function Headcount({ group }: { group: Group }) {
  if (group.members.length === 0) return <span className={s.countUnknown}>인원 미정</span>
  let male = 0
  for (const m of group.members) if (m.gender === '남') male++
  const female = group.members.length - male
  return (
    <span className={s.counts}>
      {male > 0 && <span className={cx(s.count, s.countM)}>남 {male}</span>}
      {female > 0 && <span className={cx(s.count, s.countF)}>여 {female}</span>}
    </span>
  )
}

/** 테이블 사진(있으면) 또는 오너먼트 색 동그라미 */
export function TableAvatar({ group, small }: { group: Group; small?: boolean }) {
  if (group.photo) {
    return <img className={cx(s.avatar, small && s.avatarS)} src={group.photo} alt={`${group.tableNo}번 테이블 사진`} />
  }
  return <span className={cx(s.avatar, s.avatarOrn, small && s.avatarS)} style={{ background: group.ornament.color }} aria-hidden />
}

/** 합석 중 표시 (2차 수정사항) */
export function JoinedBadge({ groupId }: { groupId: GroupId }) {
  const joined = useDB((st) => isJoined(st.db, groupId))
  return joined ? <span className={s.joinedBadge}>합석 중</span> : null
}

/** 합석 규칙 — 지금 채팅을 걸 수 없으면 그 이유 한 줄. 합석 중인 테이블은 채팅을 걸 수도 받을 수도 없다. */
function joinBlock(db: DB, me: GroupId, other: GroupId): string | undefined {
  const mine = activeMatchOf(db, me)
  if (mine) return otherSide(mine, me) === other ? '우리와 합석 중인 테이블이에요' : '합석 중에는 다른 테이블에 채팅을 걸 수 없어요'
  if (isJoined(db, other)) return '지금 합석 중인 테이블이에요'
  return undefined
}

/** 채팅 걸기 — 크레딧을 쓰고 바로 채팅방이 열린다(거절·환불 없음). 이미 열려 있으면 채팅방 열기. */
export function ChatAction({ me, other, storeId, hint = true }: { me: Group; other: Group; storeId: string; hint?: boolean }) {
  const nav = useNavigate()
  const policy = useDB((st) => st.db.stores[storeId]?.policy) ?? DEFAULT_POLICY
  const room = useDB((st) => openRoomWith(st.db, me.id, other.id))
  const blocked = useDB((st) => joinBlock(st.db, me.id, other.id))
  if (room) {
    return (
      <Button variant="pine" block icon={<MessageCircle size={18} />} onClick={() => nav(`/s/${storeId}/chat/${room.id}`)}>
        채팅방 열기
      </Button>
    )
  }
  if (blocked) {
    return (
      <>
        <Button variant="berry" block icon={<MessageCircle size={18} />} disabled>
          채팅 걸기 (크레딧 {policy.chatCost})
        </Button>
        <p className={cx(s.chatHint, s.chatHintJoined)}>{blocked}</p>
      </>
    )
  }
  const start = () => {
    const r = actions.requestChat(me.id, other.id)
    if (r.ok) {
      toast(`${other.tableNo}번 테이블과 ${policy.chatMinutes}분 채팅이 열렸어요`, 'success')
      nav(`/s/${storeId}/chat/${r.value}`)
      return
    }
    if (r.code === 'open') {
      const open = openRoomWith(useDB.getState().db, me.id, other.id)
      if (open) {
        nav(`/s/${storeId}/chat/${open.id}`)
        return
      }
    }
    // 'joined'·'joined-self'(합석 중) 포함, 실패 이유는 토스트로
    toast(r.error, 'error')
  }
  const short = me.credits < policy.chatCost
  return (
    <>
      <Button variant="berry" block icon={<MessageCircle size={18} />} onClick={start}>
        채팅 걸기 (크레딧 {policy.chatCost})
      </Button>
      {hint && (
        <p className={cx(s.chatHint, short && s.chatHintWarn)}>
          {short
            ? `크레딧이 ${policy.chatCost}개 필요해요. 술이나 안주를 주문하면 직원이 크레딧을 넣어줘요.`
            : `채팅을 걸면 크레딧 ${policy.chatCost}개가 들어가고 바로 ${policy.chatMinutes}분 채팅이 열려요.`}
        </p>
      )}
    </>
  )
}

// ───────── 시트 ─────────

/** 목록에서 dir 방향 이웃. 목록에 없는 테이블(우리 테이블, 방금 떠난 테이블)이면 테이블 번호로 찾는다. */
function neighbor(list: Group[], cur: Group, dir: 1 | -1): Group | undefined {
  if (list.length === 0) return undefined
  const i = list.findIndex((g) => g.id === cur.id)
  if (i >= 0) return list[(i + dir + list.length) % list.length]
  if (dir > 0) return list.find((g) => g.tableNo > cur.tableNo) ?? list[0]
  return [...list].reverse().find((g) => g.tableNo < cur.tableNo) ?? list[list.length - 1]
}

export function TableSheet({
  open,
  groupId,
  groups,
  me,
  storeId,
  onClose,
  onNavigate,
  onCompose,
  onAppeal,
}: {
  open: boolean
  groupId?: string
  /** 참여 중인 테이블 (테이블 번호 순) */
  groups: Group[]
  me: Group
  storeId: string
  onClose: () => void
  onNavigate: (id: string) => void
  onCompose: (toTable: number) => void
  onAppeal: () => void
}) {
  const g = useDB((st) => (groupId ? st.db.groups[groupId] : undefined))
  const mine = g?.id === me.id
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <span className={s.sheetTitle}>
          {g ? `${g.tableNo}번 테이블` : '테이블 소개'}
          {mine && <span className={s.mineBadge}>우리 테이블</span>}
          {g?.active && <JoinedBadge groupId={g.id} />}
          <Mark items={['H3', 'H4', 'W5']} />
        </span>
      }
    >
      {g ? (
        <Browser g={g} groups={groups} me={me} storeId={storeId} onNavigate={onNavigate} onCompose={onCompose} onAppeal={onAppeal} />
      ) : (
        <Empty title="이 테이블은 자리를 떠났어요">트리에 걸린 다른 오너먼트를 눌러봐요.</Empty>
      )}
    </Sheet>
  )
}

function Browser({
  g,
  groups,
  me,
  storeId,
  onNavigate,
  onCompose,
  onAppeal,
}: {
  g: Group
  groups: Group[]
  me: Group
  storeId: string
  onNavigate: (id: string) => void
  onCompose: (toTable: number) => void
  onAppeal: () => void
}) {
  const others = useMemo(() => groups.filter((x) => x.id !== me.id), [groups, me.id])
  const [dir, setDir] = useState<1 | -1 | 0>(0)
  const wrap = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const mine = g.id === me.id
  const idx = others.findIndex((x) => x.id === g.id)
  const canNav = others.length > (idx >= 0 ? 1 : 0)

  // 다른 테이블로 넘기면 시트 맨 위부터 보여준다
  useEffect(() => {
    wrap.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 })
  }, [g.id])

  const go = (d: 1 | -1) => {
    const n = neighbor(others, g, d)
    if (!n || n.id === g.id) return
    setDir(d)
    onNavigate(n.id)
  }
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') touch.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: PointerEvent) => {
    const t = touch.current
    touch.current = null
    if (!t || !canNav) return
    const dx = e.clientX - t.x
    const dy = e.clientY - t.y
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(1)
    else if (e.key === 'ArrowLeft') go(-1)
  }
  const anim = cx(s.slide, dir > 0 && s.fromRight, dir < 0 && s.fromLeft)

  return (
    <div
      ref={wrap}
      className={s.browser}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (touch.current = null)}
      onKeyDown={onKeyDown}
    >
      <div className={s.carousel}>
        <button className={s.navBtn} onClick={() => go(-1)} disabled={!canNav} aria-label="이전 테이블">
          <ChevronLeft size={24} />
        </button>
        <div key={g.id} className={cx(s.who, anim)}>
          <TableAvatar group={g} />
          <Headcount group={g} />
        </div>
        <button className={s.navBtn} onClick={() => go(1)} disabled={!canNav} aria-label="다음 테이블">
          <ChevronRight size={24} />
        </button>
      </div>
      {idx >= 0 && others.length > 1 && (
        <p className={cx(s.pager, 'num')} aria-live="polite">
          {idx + 1} / {others.length}
        </p>
      )}

      <div key={g.id} className={cx(s.profile, anim)}>
        {!g.active ? (
          <p className={s.emptyNote}>이 테이블은 자리를 떠났어요. 옆으로 넘겨 다른 테이블을 둘러봐요.</p>
        ) : (
          <>
            <Profile g={g} me={me} mine={mine} />
            <div className={s.actions}>
              {mine ? (
                <Button variant="pine" block icon={<PenLine size={18} />} onClick={onAppeal}>
                  어필 고치기
                </Button>
              ) : (
                <>
                  <ChatAction me={me} other={g} storeId={storeId} />
                  <Button variant="snow" block icon={<Send size={18} />} onClick={() => onCompose(g.tableNo)}>
                    이 테이블에 쪽지 쓰기
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Profile({ g, me, mine }: { g: Group; me: Group; mine: boolean }) {
  const rel = useDB((st) => relation(st.db, me.id, g.id))
  const intro = txt(g.intro)
  const sns = g.sns && txt(g.sns.value) && canSee(g.sns.scope, rel) ? txt(g.sns.value) : ''
  const contacts = g.members.flatMap((m) => visibleMeta(rel, m).map((x) => ({ ...x, who: m.nickname, id: `${m.id}-${x.key}` })))
  const hasTags = g.interests.length > 0 || !!txt(g.mood) || !!txt(g.goal)
  const empty = !intro && !hasTags && g.answers.length === 0

  return (
    <>
      {intro && <p className={s.intro}>{intro}</p>}

      {hasTags && (
        <div className={s.tags}>
          {g.interests.map((i) => (
            <span key={i} className={s.tag}>
              {i}
            </span>
          ))}
          {txt(g.mood) && <span className={cx(s.tag, s.tagMood)}>{g.mood}</span>}
          {txt(g.goal) && (
            <span className={cx(s.tag, s.tagGoal)}>
              오늘 목표 {g.goal} <Mark items={['Y5']} />
            </span>
          )}
        </div>
      )}

      {g.answers.length > 0 && (
        <dl className={s.answers}>
          {g.answers.map((a) => (
            <div key={a.qid} className={s.answer}>
              <dt>{questionById(a.qid)?.text ?? a.qid}</dt>
              <dd>{a.answer}</dd>
            </div>
          ))}
        </dl>
      )}

      {(sns || contacts.length > 0) && (
        <ul className={s.contacts} aria-label="공개된 연락처">
          {sns && (
            <li>
              <AtSign size={16} aria-hidden />
              <span className={s.contactLabel}>SNS</span>
              <b>{sns}</b>
            </li>
          )}
          {contacts.map((c) => (
            <li key={c.id}>
              <AtSign size={16} aria-hidden />
              <span className={s.contactLabel}>
                {c.who} {c.label}
              </span>
              <b>{c.key === 'age' ? `${c.value}살` : c.value}</b>
              {c.id === contacts[0].id && <Mark items={['W6']} />}
            </li>
          ))}
        </ul>
      )}

      {empty && (
        <p className={s.emptyNote}>
          {mine
            ? '아직 어필이 비어 있어요. 사진과 관심사를 달면 다른 테이블이 우리를 더 잘 알아봐요.'
            : '아직 소개를 채우지 않은 테이블이에요. 쪽지나 채팅으로 먼저 인사해 보세요.'}
        </p>
      )}
    </>
  )
}
