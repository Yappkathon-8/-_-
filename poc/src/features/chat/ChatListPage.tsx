// 채팅 목록 (대현 H7 크레딧 1회성 채팅 + 결정 3·4·7). 매장 헤더의 채팅 아이콘으로 들어온다.
// 수정사항(사용자): 채팅을 걸면 크레딧을 쓰고 바로 두 테이블의 채팅방이 열린다. 수락·거절 단계도, 환불도 없다.
// 대화 중 → 합석한 테이블 → 지난 대화 순서.

import { Armchair, ChevronRight, Coins, Footprints, Heart, MapPin, MessageCircle, Ticket as TicketIcon, Timer, TreePine } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { ButtonLink, Countdown, Empty, cx } from '../../components/ui'
import { DEFAULT_POLICY } from '../../domain/policy'
import { couponsOf, matchesOf, otherSide, roomsOf } from '../../domain/selectors'
import type { ChatRoom, Coupon, DB, Group, Match } from '../../domain/types'
import { hm } from '../../lib/time'
import { useDB, useMe } from '../../store/useDB'
import { EndMatch, TableAvatar, useHasSecondStore } from './parts'
import p from './parts.module.css'
import s from './list.module.css'
import { withRo } from './text'

export function ChatListPage() {
  const me = useMe()
  const { storeId = '' } = useParams()
  if (!me) return null
  return <ChatList me={me} storeId={storeId} />
}

const lastAt = (r: ChatRoom) => r.messages[r.messages.length - 1]?.at ?? r.startedAt
const tableName = (g: Group | undefined) => (g ? `${g.tableNo}번 테이블` : '알 수 없는 테이블')

function ChatList({ me, storeId }: { me: Group; storeId: string }) {
  const db = useDB((st) => st.db)
  const canSecond = useHasSecondStore(storeId)
  const policy = db.stores[storeId]?.policy ?? DEFAULT_POLICY
  const base = `/s/${storeId}`

  const data = useMemo(() => {
    const rooms = roomsOf(db, me.id)
    return {
      // 최근에 말이 오간 방부터
      open: rooms.filter((r) => r.status === 'open').sort((a, b) => lastAt(b) - lastAt(a)),
      ended: rooms.filter((r) => r.status === 'ended' && !r.matchId),
      matches: matchesOf(db, me.id),
      coupons: couponsOf(db, me.id),
    }
  }, [db, me.id])

  const nothing = !data.open.length && !data.matches.length && !data.ended.length

  return (
    <div className={p.page}>
      <header className={p.head}>
        <div className={p.titleRow}>
          <h1 className={p.title}>채팅</h1>
          <Mark items={['H7', 'D3', 'W7']} />
        </div>
        <p className={p.lead}>
          채팅을 걸면 크레딧 {policy.chatCost}개가 들어가고 바로 {policy.chatMinutes}분 동안 두 테이블만 보는 채팅이 열려요. 크레딧은
          돌려받지 않아요.
        </p>
        {me.credits < policy.chatCost && (
          <p className={s.short}>
            <Coins aria-hidden />
            <span>크레딧이 모자라요. 술이나 안주를 주문하면 직원이 크레딧을 넣어줘요.</span>
            <Mark items={['H8']} />
          </p>
        )}
      </header>

      {data.open.length > 0 && (
        <section className={p.section} aria-labelledby="chat-open">
          <div className={p.secHead}>
            <h2 id="chat-open" className={p.secTitle}>
              대화 중
            </h2>
            <span className={p.secCount}>{data.open.length}</span>
          </div>
          <ul className={s.list}>
            {data.open.map((room) => (
              <li key={room.id}>
                <OpenRoomRow room={room} me={me} other={db.groups[otherSide(room, me.id)]} to={`${base}/chat/${room.id}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.matches.length > 0 && (
        <section className={p.section} aria-labelledby="chat-match">
          <div className={p.secHead}>
            <h2 id="chat-match" className={p.secTitle}>
              합석한 테이블
            </h2>
            <Mark items={['D4', 'D6', 'W8', 'Y4']} />
          </div>
          <ul className={s.list}>
            {data.matches.map((m) => (
              <MatchCard key={m.id} match={m} me={me} db={db} coupons={data.coupons} base={base} canSecond={canSecond} />
            ))}
          </ul>
        </section>
      )}

      {data.ended.length > 0 && (
        <section className={p.section} aria-labelledby="chat-history">
          <div className={p.secHead}>
            <h2 id="chat-history" className={p.secTitle}>
              지난 대화
            </h2>
          </div>
          <ul className={cx('patch', s.history)}>
            {data.ended.map((room) => {
              const other = db.groups[otherSide(room, me.id)]
              return (
                <li key={room.id}>
                  <Link to={`${base}/chat/${room.id}`} className={s.hist}>
                    <TableAvatar group={other} size={40} />
                    <span className={s.histText}>
                      <span className={s.name}>{tableName(other)}</span>
                      <span className={s.sub}>
                        {hm(room.startedAt)}에 {room.a === me.id ? '우리가 채팅을 걸었어요' : '채팅이 왔어요'}
                      </span>
                    </span>
                    <ChevronRight className={s.chev} aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {nothing ? (
        <Empty
          icon={
            <span className={s.emptyIcon}>
              <MessageCircle aria-hidden />
            </span>
          }
          title="아직 나눈 대화가 없어요"
          action={
            <div className={s.emptyActions}>
              <ButtonLink to={`${base}/tree`} variant="berry" icon={<TreePine />}>
                트리에서 테이블 찾기
              </ButtonLink>
              <ButtonLink to={`${base}/floor`} icon={<Armchair />}>
                3D 매장에서 찾기
              </ButtonLink>
            </div>
          }
        >
          트리에서 마음에 드는 오너먼트를 누르거나, 3D 매장에서 테이블을 눌러 채팅을 걸어보세요.
        </Empty>
      ) : (
        <section className={cx('patch', s.more)} aria-labelledby="chat-more">
          <p id="chat-more" className={s.moreText}>
            다른 테이블과도 이야기해볼까요?
          </p>
          <div className={s.moreBtns}>
            <ButtonLink to={`${base}/tree`} icon={<TreePine />}>
              트리에서 찾기
            </ButtonLink>
            <ButtonLink to={`${base}/floor`} icon={<Armchair />}>
              매장에서 찾기
            </ButtonLink>
          </div>
        </section>
      )}
    </div>
  )
}

// ───────── 대화 중인 방 ─────────

function OpenRoomRow({ room, me, other, to }: { room: ChatRoom; me: Group; other: Group | undefined; to: string }) {
  const otherId = otherSide(room, me.id)
  const talk = room.messages.filter((m) => m.from !== 'system')
  const last = talk[talk.length - 1]
  const theyStarted = room.b === me.id
  const preview = last
    ? last.from === me.id
      ? `우리: ${last.text}`
      : last.text
    : theyStarted
      ? '채팅이 왔어요. 답장해 보세요.'
      : '채팅을 걸었어요. 먼저 인사해 보세요.'
  const theyJoined = !!room.join[otherId]
  const iJoined = !!room.join[me.id]
  const fresh = theyStarted && !room.messages.some((m) => m.from === me.id)
  const matchEnded = useDB((st) => !!(room.matchId && st.db.matches[room.matchId]?.endedAt))
  const flag = room.matchId
    ? matchEnded
      ? { text: '합석 끝남', cls: undefined }
      : { text: '합석 확정', cls: s.flagPine }
    : theyJoined && !iJoined
      ? { text: '합석하자고 했어요', cls: s.flagHot }
      : iJoined
        ? { text: '합석 대기 중', cls: undefined }
        : fresh
          ? { text: '새 채팅', cls: s.flagHot }
          : undefined
  return (
    <Link to={to} className={cx('patch', s.row)}>
      <TableAvatar group={other} size={48} />
      <span className={s.rowMain}>
        <span className={s.rowTop}>
          <span className={s.name}>{tableName(other)}</span>
          <span className={s.timer}>
            <Timer aria-hidden />
            <span className="sr-only">남은 시간</span>
            <Countdown until={room.endsAt} />
          </span>
        </span>
        <span className={cx(s.preview, !last && s.previewSoft)}>{preview}</span>
        {flag && <span className={cx(s.flag, flag.cls)}>{flag.text}</span>}
      </span>
    </Link>
  )
}

// ───────── 합석한 테이블 ─────────

const couponName = (c: Coupon) => (c.kind === 'match' ? '합석 축하 쿠폰' : '2차 웰컴 쿠폰')

function MatchCard({
  match,
  me,
  db,
  coupons,
  base,
  canSecond,
}: {
  match: Match
  me: Group
  db: DB
  coupons: Coupon[]
  base: string
  canSecond: boolean
}) {
  const other = db.groups[otherSide(match, me.id)]
  const got = coupons.filter((c) => c.matchId === match.id)
  const dest = match.second ? db.stores[match.second.storeId] : undefined
  const roomOpen = db.rooms[match.roomId]?.status === 'open'
  return (
    <li className={cx('patch', s.matchCard)}>
      <div className={s.matchTop}>
        <span className={s.pair}>
          <TableAvatar group={me} size={40} />
          <Heart className={s.pairHeart} aria-hidden />
          <TableAvatar group={other} size={40} />
        </span>
        <span className={s.histText}>
          <span className={s.name}>{other ? `${other.tableNo}번 테이블과 합석` : '합석'}</span>
          <span className={s.sub}>{hm(match.at)}에 매칭됐어요</span>
        </span>
      </div>

      {got.length > 0 ? (
        <Link to={`${base}/coupons`} className={s.got}>
          <TicketIcon aria-hidden />
          <span>{got.length === 1 ? `${couponName(got[0])}을 받았어요` : `쿠폰 ${got.length}장을 받았어요`}</span>
          <ChevronRight className={s.chev} aria-hidden />
        </Link>
      ) : (
        <p className={s.fine}>이번 합석으로 받은 쿠폰은 없어요.</p>
      )}

      {dest && (
        <p className={s.second}>
          <MapPin aria-hidden />
          <span>2차는 {withRo(dest.name)} 정했어요</span>
          <Link to={`/store/${dest.id}`} className={s.inlineLink}>
            가게 보기
          </Link>
        </p>
      )}

      <div className={cx(s.matchActions, !dest && canSecond && s.matchActionsTwo)}>
        <ButtonLink to={`${base}/chat/${match.roomId}`} icon={<MessageCircle />}>
          {roomOpen ? '대화 이어가기' : '대화 다시 보기'}
        </ButtonLink>
        {!dest && canSecond && (
          <ButtonLink to={`${base}/second/${match.id}`} variant="berry" icon={<Footprints />}>
            2차 가게 고르기
          </ButtonLink>
        )}
      </div>

      {/* 2차 수정사항: 합석 끝내기 (끝난 합석은 '합석 끝남 · 시각') */}
      <div className={s.matchFoot}>
        <EndMatch match={match} meId={me.id} />
      </div>
    </li>
  )
}
