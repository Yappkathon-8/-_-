// 1회성 채팅방 (대현 H7: 정해진 시간 동안만 대화 / 결정 4: 두 테이블만 본다 /
// 결정 7: 채팅 중 두 테이블이 모두 합석하기를 누르면 매칭 1건 + 양쪽 쿠폰).
// 수정사항(사용자): 수락 단계 없이 채팅을 거는 순간 두 테이블 모두에게 방이 열린다. 상대가 아직 못 봤을 수도 있다.

import { Check, ChevronLeft, Footprints, Heart, Hourglass, Lock, MapPin, MessageCircleHeart, SendHorizontal, Sparkles, Ticket as TicketIcon } from 'lucide-react'
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { openerSuggestions } from '../../ai'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Empty, Sheet, cx, inputClass } from '../../components/ui'
import { questionById } from '../../data/catalog'
import { DEFAULT_POLICY, MESSAGE_MAX } from '../../domain/policy'
import { activeMatchOf, isJoined, openRoomWith, otherSide } from '../../domain/selectors'
import type { ChatMessage, ChatRoom, Coupon, Group, Match } from '../../domain/types'
import { toast } from '../../lib/toast'
import { safeSession } from '../../store/persist'
import { actions, useDB, useMe } from '../../store/useDB'
import { Celebration } from './Celebration'
import { Appeal, Contacts, EndMatch, People, TableAvatar, TableLine, TimerRing, useHasSecondStore } from './parts'
import p from './parts.module.css'
import s from './room.module.css'

export function ChatRoomPage() {
  const me = useMe()
  const { storeId = '', roomId = '' } = useParams()
  if (!me) return null
  return <ChatRoomGate key={roomId} me={me} storeId={storeId} roomId={roomId} />
}

/** 없는 방이거나 우리 테이블의 방이 아니면 들어갈 수 없다 (결정 4). */
function ChatRoomGate({ me, storeId, roomId }: { me: Group; storeId: string; roomId: string }) {
  const room = useDB((st) => st.db.rooms[roomId])
  if (!room || (room.a !== me.id && room.b !== me.id)) {
    return (
      <div className={p.page}>
        <Empty
          icon={
            <span className={s.emptyIcon}>
              <Lock aria-hidden />
            </span>
          }
          title="이 채팅방을 찾을 수 없어요"
          action={
            <ButtonLink to={`/s/${storeId}/chats`} icon={<ChevronLeft />}>
              채팅 목록으로
            </ButtonLink>
          }
        >
          채팅은 대화한 두 테이블만 볼 수 있어요.
        </Empty>
      </div>
    )
  }
  return <RoomView me={me} room={room} storeId={storeId} />
}

// ───────── 합석 축하는 이 창에서 처음 볼 때 한 번만 ─────────

const SEEN_KEY = 'tabletree:celebrated'

function seenMatches(): string[] {
  try {
    return (safeSession()?.getItem(SEEN_KEY) ?? '').split(',').filter(Boolean)
  } catch {
    return []
  }
}

function rememberMatch(id: string) {
  try {
    safeSession()?.setItem(SEEN_KEY, [...seenMatches().slice(-30), id].join(','))
  } catch {
    /* 저장소가 없으면 이번 창에서만 기억하지 못할 뿐 */
  }
}

/** 방금 생긴 합석이고 이 창에서 아직 축하하지 않았다면 축하 시트를 연다. */
function useCelebration(match: Match | undefined): [boolean, () => void] {
  // 이 창에서 이미 축하한 합석 (다른 화면에 다녀와도 다시 뜨지 않도록 sessionStorage 에서 불러온다)
  const [seen, setSeen] = useState(() => new Set(seenMatches()))
  // 방을 열기 10분도 더 전에 끝난 합석이면 축하하지 않는다
  const [openedAt] = useState(() => Date.now())
  const id = match?.id
  const open = !!match && !!id && openedAt - match.at < 10 * 60_000 && !seen.has(id)
  useEffect(() => {
    if (open && id) rememberMatch(id)
  }, [open, id])
  const close = useCallback(() => {
    if (id) setSeen((prev) => new Set(prev).add(id))
  }, [id])
  return [open, close]
}

// ───────── 채팅방 ─────────

function RoomView({ me, room, storeId }: { me: Group; room: ChatRoom; storeId: string }) {
  const base = `/s/${storeId}`
  const otherId = otherSide(room, me.id)
  const other = useDB((st) => st.db.groups[otherId])
  const match = useDB((st) => (room.matchId ? st.db.matches[room.matchId] : undefined))
  const coupons = useDB((st) => st.db.coupons)
  const storeName = useDB((st) => st.db.stores[storeId]?.name)
  const canSecond = useHasSecondStore(storeId)
  const myCoupon = useMemo(
    () =>
      match
        ? Object.values(coupons).find((c) => c.groupId === me.id && c.matchId === match.id && c.kind === 'match')
        : undefined,
    [coupons, match, me.id],
  )
  const open = room.status === 'open'
  // 2차 링크: 이미 골랐으면 보기, 다른 매장이 있으면 고르기, 라이브(얍식당 한 곳)면 없음
  const secondTo = match && (match.second || canSecond) ? `${base}/second/${match.id}` : undefined

  const [celebrating, closeCelebration] = useCelebration(match)
  const [info, setInfo] = useState(false)
  const closeInfo = useCallback(() => setInfo(false), [])

  // ── 입력창과 AI 첫마디 (시우 W10 조정 + 예원 Y2)
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const openers = useMemo(() => (other ? openerSuggestions(me, other) : []), [me, other])
  const mineCount = room.messages.reduce((n, m) => n + (m.from === me.id ? 1 : 0), 0)
  const young = open && !match && mineCount < 2 && openers.length > 0
  // 우리가 채팅을 걸었고 상대가 아직 한 마디도 안 했으면 (상대가 아직 못 봤을 수 있다)
  const waiting = open && room.a === me.id && !room.messages.some((m) => m.from === otherId)

  const send = (e: FormEvent) => {
    e.preventDefault()
    // 한글 조합이 끝나는 순간 보내도 마지막 글자를 놓치지 않도록 입력창 값을 직접 읽는다
    const value = inputRef.current?.value ?? text
    if (!value.trim()) return
    const r = actions.sendMessage(room.id, me.id, value)
    if (!r.ok) return toast(r.error, 'error')
    setText('')
  }

  // ── 새 메시지가 오면 맨 아래로 (위로 올려 읽는 중이면 그대로 둔다)
  const logRef = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const firstPaint = useRef(true)
  const count = room.messages.length
  const lastFrom = room.messages[count - 1]?.from
  useLayoutEffect(() => {
    const el = logRef.current
    if (!el) return
    if (firstPaint.current || stick.current || lastFrom === me.id) {
      const calm = firstPaint.current || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollTo({ top: el.scrollHeight, behavior: calm ? 'auto' : 'smooth' })
    }
    firstPaint.current = false
  }, [count, lastFrom, me.id, match?.id])
  const onScroll = () => {
    const el = logRef.current
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140
  }

  // 합석 카드는 합석이 확정된 순간의 메시지 바로 뒤에 끼워 넣는다
  const matchIdx = match ? room.messages.findLastIndex((m) => m.at <= match.at) : -1

  return (
    <div className={s.room}>
      <header className={s.head}>
        <div className={s.headRow}>
          <Link to={`${base}/chats`} className={s.backBtn} aria-label="채팅 목록으로">
            <ChevronLeft aria-hidden />
          </Link>
          <button
            type="button"
            className={s.who}
            onClick={() => setInfo(true)}
            disabled={!other}
            aria-label={other ? `${other.tableNo}번 테이블 소개 보기` : '상대 테이블 정보 없음'}
          >
            <TableAvatar group={other} size={44} />
            <span className={s.whoText}>
              <span className={s.whoName}>{other ? `${other.tableNo}번 테이블` : '알 수 없는 테이블'}</span>
              {other && <People group={other} />}
            </span>
          </button>
          {open ? (
            <TimerRing from={room.startedAt} until={room.endsAt} size={56} urgentMs={30_000} />
          ) : (
            <span className={s.over}>대화 끝</span>
          )}
        </div>
        <p className={s.private}>
          <Lock aria-hidden />
          두 테이블만 볼 수 있어요. 이름을 누르면 테이블 소개가 보여요.
          <Mark items={['H7']} />
        </p>
      </header>

      <div
        ref={logRef}
        className={s.log}
        onScroll={onScroll}
        role="log"
        aria-live="polite"
        aria-label={other ? `${other.tableNo}번 테이블과의 채팅` : '채팅'}
      >
        {room.messages.map((m, i) => (
          <Fragment key={m.id}>
            <Bubble m={m} meId={me.id} other={other} first={i === 0 || room.messages[i - 1].from !== m.from} />
            {match && i === matchIdx && <MatchNote meId={me.id} other={other} coupon={myCoupon} />}
          </Fragment>
        ))}
        {match && matchIdx === -1 && <MatchNote meId={me.id} other={other} coupon={myCoupon} />}
        {waiting && other && (
          <p className={s.waiting}>
            {other.tableNo}번 테이블 폰에 진동과 알림을 보냈어요. 아직 못 봤을 수도 있으니 먼저 인사를 남겨보세요.
          </p>
        )}
      </div>

      <div className={s.dock}>
        {young && (
          <div className={s.openers}>
            <p className={s.openersHead}>
              <Sparkles aria-hidden />
              AI 첫마디 추천
              <Mark items={['W10', 'Y2']} />
            </p>
            <div className={s.chips}>
              {openers.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={s.chip}
                  onClick={() => {
                    setText(t)
                    inputRef.current?.focus()
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}

        {match ? (
          <MatchedBar match={match} meId={me.id} base={base} secondTo={secondTo} />
        ) : open ? (
          <JoinBar room={room} meId={me.id} otherId={otherId} />
        ) : null}

        {open ? (
          <>
            <form className={s.composer} onSubmit={send}>
              <label htmlFor={inputId} className="sr-only">
                메시지
              </label>
              <input
                id={inputId}
                ref={inputRef}
                className={cx(inputClass, s.input)}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={MESSAGE_MAX}
                placeholder="메시지를 입력해요"
                autoComplete="off"
                enterKeyHint="send"
              />
              <button type="submit" className={s.send} disabled={!text.trim()} aria-label="보내기">
                <SendHorizontal aria-hidden />
              </button>
            </form>
            {text.length > MESSAGE_MAX - 30 && (
              <p className={s.counter}>
                {text.length}/{MESSAGE_MAX}
              </p>
            )}
          </>
        ) : (
          <div className={s.ended}>
            <p className={s.endedTitle}>
              <Hourglass aria-hidden />
              채팅 시간이 끝났어요
            </p>
            {match ? (
              <p className={s.endedText}>
                {match.endedAt
                  ? '합석이 끝났어요. 이제 두 테이블 모두 다른 테이블과 다시 채팅할 수 있어요.'
                  : `즐거운 합석 되세요! ${secondTo ? '쿠폰과 2차 가게는 위 버튼에서 볼 수 있어요.' : '쿠폰은 위 버튼에서 볼 수 있어요.'}`}
              </p>
            ) : other ? (
              <Again me={me} other={other} base={base} storeId={storeId} />
            ) : null}
          </div>
        )}
      </div>

      <Sheet open={info && !!other} onClose={closeInfo} title={other ? `${other.tableNo}번 테이블` : undefined}>
        {other && (
          <div className={s.info}>
            {other.photo && <img src={other.photo} alt={`${other.tableNo}번 테이블 사진`} className={s.infoPhoto} />}
            <TableLine group={other} />
            <Appeal group={other} />
            {other.answers.length > 0 && (
              <dl className={s.answers}>
                {other.answers.map((a) => (
                  <div key={a.qid} className={s.answer}>
                    <dt>{questionById(a.qid)?.text ?? a.qid}</dt>
                    <dd>{a.answer}</dd>
                  </div>
                ))}
              </dl>
            )}
            <Contacts meId={me.id} other={other} title="멤버와 공개 정보" />
          </div>
        )}
      </Sheet>

      {match && (
        <Celebration
          open={celebrating}
          onClose={closeCelebration}
          myNo={me.tableNo}
          otherNo={other?.tableNo}
          coupon={myCoupon}
          storeName={storeName}
          couponsTo={`${base}/coupons`}
          secondTo={secondTo}
          secondChosen={!!match.second}
        />
      )}
    </div>
  )
}

// ───────── 말풍선 ─────────

function Bubble({ m, meId, other, first }: { m: ChatMessage; meId: string; other: Group | undefined; first: boolean }) {
  if (m.from === 'system') return <p className={s.sys}>{m.text}</p>
  const mine = m.from === meId
  return (
    <div className={cx(s.row, mine && s.rowMine, first && s.runStart)}>
      {!mine && (first ? <TableAvatar group={other} size={32} /> : <span className={s.faceGap} aria-hidden />)}
      <p className={cx(s.bubble, mine ? s.mine : s.theirs)}>
        <span className="sr-only">{mine ? '우리 테이블: ' : `${other?.tableNo ?? ''}번 테이블: `}</span>
        {m.text}
      </p>
    </div>
  )
}

/** 대화 흐름 안에 남는 합석 카드 — 쿠폰 한 줄과 합석 후 공개되는 연락처 (시우 W6) */
function MatchNote({ meId, other, coupon }: { meId: string; other: Group | undefined; coupon: Coupon | undefined }) {
  return (
    <div className={cx('patch', s.matchNote)}>
      <p className={s.matchTitle}>
        <Heart fill="currentColor" strokeWidth={0} aria-hidden />
        합석이 확정됐어요
      </p>
      {coupon && (
        <p className={s.matchCoupon}>
          <TicketIcon aria-hidden />
          <span>
            두 테이블 모두 합석 축하 쿠폰을 받았어요: <strong>{coupon.benefit}</strong>
          </span>
          <Mark items={['D4']} />
        </p>
      )}
      {other && <Contacts meId={meId} other={other} />}
    </div>
  )
}

// ───────── 합석하기 (결정 7 + 초안 D3·시우 W7 상호 수락의 조정 + 성빈 S12 진동 알림) ─────────

function JoinBar({ room, meId, otherId }: { room: ChatRoom; meId: string; otherId: string }) {
  const mine = !!room.join[meId]
  const theirs = !!room.join[otherId]
  const hot = theirs && !mine

  const press = () => {
    const r = actions.pressJoin(room.id, meId)
    if (!r.ok) return toast(r.error, 'error')
    // 둘 다 눌러 합석이 되면 축하 시트가 대신 말해준다
    if (!r.value.matched) toast('합석하기를 눌렀어요')
  }

  return (
    <div className={cx(s.join, hot && s.joinHot)}>
      <div className={s.joinText}>
        <p className={s.joinMain}>
          {hot
            ? '상대 테이블이 합석하자고 했어요'
            : mine
              ? '상대 테이블도 누르면 합석이 확정돼요'
              : '두 테이블이 모두 누르면 합석이 확정돼요'}
        </p>
        <p className={s.joinSub}>
          {mine ? '상대 테이블 폰에 진동 알림을 보냈어요' : '누르면 상대 테이블 폰이 진동해요'}
          <Mark items={['D3', 'W7', 'S12']} />
        </p>
      </div>
      {mine ? (
        <Button variant="pine" icon={<Check />} disabled className={s.pressed}>
          눌렀어요
        </Button>
      ) : (
        <Button variant="berry" icon={<Heart />} onClick={press}>
          합석하기
        </Button>
      )}
    </div>
  )
}

function MatchedBar({ match, meId, base, secondTo }: { match: Match; meId: string; base: string; secondTo: string | undefined }) {
  return (
    <div className={s.matched}>
      <div className={s.matchedHead}>
        <p className={s.matchedTitle}>
          <Heart fill="currentColor" strokeWidth={0} aria-hidden />
          합석 성공
          <Mark items={['D6', 'W8']} />
        </p>
        {/* 2차 수정사항: 합석 끝내기 → 두 테이블 모두 다시 다른 테이블과 채팅할 수 있다 */}
        <EndMatch match={match} meId={meId} />
      </div>
      <div className={cx(s.matchedBtns, !secondTo && s.matchedOne)}>
        <ButtonLink to={`${base}/coupons`} icon={<TicketIcon />}>
          쿠폰 보기
        </ButtonLink>
        {secondTo &&
          (match.second ? (
            <ButtonLink to={secondTo} variant="pine" icon={<MapPin />}>
              2차 가게 보기
            </ButtonLink>
          ) : (
            <ButtonLink to={secondTo} variant="berry" icon={<Footprints />}>
              2차 가게 고르기
            </ButtonLink>
          ))}
      </div>
    </div>
  )
}

// ───────── 시간이 끝난 뒤 다시 채팅 걸기 ─────────

function Again({ me, other, base, storeId }: { me: Group; other: Group; base: string; storeId: string }) {
  const db = useDB((st) => st.db)
  const nav = useNavigate()
  const cost = (db.stores[storeId]?.policy ?? DEFAULT_POLICY).chatCost
  if (!other.active) return <p className={s.endedText}>상대 테이블이 퇴장해서 다시 채팅을 걸 수 없어요.</p>
  const fresh = openRoomWith(db, me.id, other.id)
  // 합석 규칙: 합석 중인 테이블은 채팅을 걸 수도 받을 수도 없다 (2차 수정사항)
  const mine = activeMatchOf(db, me.id)
  const blocked = mine
    ? otherSide(mine, me.id) === other.id
      ? '지금 이 테이블과 합석 중이에요.'
      : '합석 중에는 다른 테이블에 채팅을 걸 수 없어요. 합석을 끝내면 다시 걸 수 있어요.'
    : isJoined(db, other.id)
      ? '지금 합석 중인 테이블이에요. 합석이 끝나면 다시 채팅을 걸 수 있어요.'
      : undefined
  if (fresh) {
    return (
      <ButtonLink to={`${base}/chat/${fresh.id}`} variant="berry" icon={<MessageCircleHeart />}>
        새 채팅방으로 가기
      </ButtonLink>
    )
  }
  const short = me.credits < cost
  const again = () => {
    const r = actions.requestChat(me.id, other.id)
    if (!r.ok) return toast(r.error, 'error')
    toast(`${other.tableNo}번 테이블에 다시 채팅을 걸었어요`, 'success')
    nav(`${base}/chat/${r.value}`)
  }
  return (
    <>
      <p className={s.endedText}>
        {blocked ??
          (short
            ? `크레딧이 모자라요. 채팅 1회에 ${cost}크레딧이 필요해요. 술이나 안주를 주문하면 직원이 크레딧을 넣어줘요.`
            : `다시 이야기하려면 채팅을 새로 걸어요. 크레딧 ${cost}개가 들어가요.`)}
      </p>
      <Button variant="berry" icon={<MessageCircleHeart />} onClick={again} disabled={short || !!blocked}>
        다시 채팅 걸기 (크레딧 {cost})
      </Button>
    </>
  )
}
