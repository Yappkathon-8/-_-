// 채팅 목록 (대현 H7 크레딧 1회성 채팅 + 초안 D3·시우 W7 상호 수락 → 결정 7 수락제, PoC 보완 P4 취소 환불).
// 받은 신청 → 대화 중 → 보낸 신청 → 합석한 테이블 → 지난 기록 순서. 급한 것부터 위에 둔다.

import { Armchair, Coins, Footprints, Heart, Lock, MapPin, MessageCircleHeart, Ticket as TicketIcon, Timer, TreePine, Undo2 } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Countdown, CreditPill, Empty, Pom, TableTag, cx } from '../../components/ui'
import { DEFAULT_POLICY } from '../../domain/policy'
import { couponsOf, matchesOf, otherSide, pendingIncoming, pendingOutgoing, requestsOf, roomsOf } from '../../domain/selectors'
import type { ChatRequest, ChatRoom, DB, Group, RequestStatus } from '../../domain/types'
import { hm } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB, useMe } from '../../store/useDB'
import { Appeal, TableLine, TimerRing } from './parts'
import p from './parts.module.css'
import s from './list.module.css'
import { withRo } from './text'

export function ChatListPage() {
  const me = useMe()
  const { storeId = '' } = useParams()
  if (!me) return null
  return <ChatList me={me} storeId={storeId} />
}

type HistoryItem = { kind: 'room'; at: number; room: ChatRoom } | { kind: 'req'; at: number; req: ChatRequest }

function ChatList({ me, storeId }: { me: Group; storeId: string }) {
  const db = useDB((st) => st.db)
  const nav = useNavigate()
  const policy = db.stores[storeId]?.policy ?? DEFAULT_POLICY
  const base = `/s/${storeId}`

  const data = useMemo(() => {
    const rooms = roomsOf(db, me.id)
    const history: HistoryItem[] = [
      ...rooms.filter((r) => r.status === 'ended' && !r.matchId).map((room) => ({ kind: 'room' as const, at: room.startedAt, room })),
      ...requestsOf(db, me.id)
        .filter((r) => r.status !== 'pending' && r.status !== 'accepted')
        .map((req) => ({ kind: 'req' as const, at: req.createdAt, req })),
    ].sort((a, b) => b.at - a.at)
    return {
      incoming: pendingIncoming(db, me.id),
      outgoing: pendingOutgoing(db, me.id),
      open: rooms.filter((r) => r.status === 'open'),
      matches: matchesOf(db, me.id),
      coupons: couponsOf(db, me.id),
      history,
    }
  }, [db, me.id])

  const accept = (req: ChatRequest) => {
    const r = actions.respondRequest(req.id, me.id, true)
    if (!r.ok) return toast(r.error, 'error')
    toast('채팅을 수락했어요', 'success')
    if (r.value) nav(`${base}/chat/${r.value}`)
  }
  const decline = (req: ChatRequest) => {
    const r = actions.respondRequest(req.id, me.id, false)
    if (!r.ok) return toast(r.error, 'error')
    toast('거절했어요. 상대 테이블은 크레딧을 돌려받아요')
  }
  const cancel = (req: ChatRequest) => {
    const r = actions.cancelRequest(req.id, me.id)
    if (!r.ok) return toast(r.error, 'error')
    toast(`신청을 취소했어요. 크레딧 ${req.cost}개를 돌려받았어요`, 'success')
  }

  const nothing =
    !data.incoming.length && !data.outgoing.length && !data.open.length && !data.matches.length && !data.history.length

  return (
    <div className={p.page}>
      <header className={s.top}>
        <div className={p.titleRow}>
          <h1 className={p.title}>채팅</h1>
          <Mark items={['H7', 'D3', 'W7']} />
        </div>
        <ul className={s.policy} aria-label="채팅 규칙">
          <li className={s.creditRow}>
            <span>지금 우리 테이블 크레딧</span>
            <CreditPill credits={me.credits} />
          </li>
          <li>
            <span className={s.policyIcon}>
              <Coins aria-hidden />
            </span>
            <span>신청할 때 크레딧 {policy.chatCost}개가 들어가요.</span>
          </li>
          <li>
            <span className={s.policyIcon}>
              <Undo2 aria-hidden />
            </span>
            <span>상대가 {policy.requestTimeoutSec}초 안에 답하지 않거나 거절하면 돌려받아요.</span>
          </li>
          <li>
            <span className={s.policyIcon}>
              <Lock aria-hidden />
            </span>
            <span>수락하면 {policy.chatMinutes}분 동안 두 테이블만 보는 채팅이 열려요.</span>
          </li>
          {me.credits < policy.chatCost && (
            <li className={s.short}>
              <span>크레딧이 모자라요. 술이나 안주를 주문하면 직원이 크레딧을 넣어줘요.</span>
              <Mark items={['H8']} />
            </li>
          )}
        </ul>
      </header>

      {data.incoming.length > 0 && (
        <section className={p.section} aria-labelledby="chat-in">
          <div className={p.secHead}>
            <h2 id="chat-in" className={p.secTitle}>
              받은 신청
            </h2>
            <Pom label={`${data.incoming.length}건`}>{data.incoming.length}</Pom>
            <Mark items={['S12']} />
          </div>
          <p className={p.secNote}>신청이 오면 폰이 진동하고 알림이 떠요. 시간 안에 답해주세요.</p>
          {data.incoming.map((req) => (
            <IncomingCard key={req.id} req={req} from={db.groups[req.from]} onAccept={() => accept(req)} onDecline={() => decline(req)} />
          ))}
        </section>
      )}

      {data.open.length > 0 && (
        <section className={p.section} aria-labelledby="chat-open">
          <div className={p.secHead}>
            <h2 id="chat-open" className={p.secTitle}>
              대화 중
            </h2>
          </div>
          {data.open.map((room) => (
            <OpenRoomRow key={room.id} room={room} meId={me.id} db={db} to={`${base}/chat/${room.id}`} />
          ))}
        </section>
      )}

      {data.outgoing.length > 0 && (
        <section className={p.section} aria-labelledby="chat-out">
          <div className={p.secHead}>
            <h2 id="chat-out" className={p.secTitle}>
              보낸 신청
            </h2>
            <Mark items={['P4']} />
          </div>
          {data.outgoing.map((req) => (
            <article key={req.id} className={s.outCard}>
              <TimerRing from={req.createdAt} until={req.expiresAt} size={54} />
              <div className={s.outBody}>
                <TableLine group={db.groups[req.to]} />
                <p className={s.outText}>
                  답을 기다리고 있어요. 시간 안에 답이 없거나 거절하면 크레딧 {req.cost}개를 돌려받아요.
                </p>
              </div>
              <Button className={s.outBtn} variant="ghost" onClick={() => cancel(req)}>
                신청 취소하기
              </Button>
            </article>
          ))}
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
          {data.matches.map((m) => {
            const other = db.groups[otherSide(m, me.id)]
            const got = data.coupons.filter((c) => c.matchId === m.id)
            const dest = m.second ? db.stores[m.second.storeId] : undefined
            return (
              <article key={m.id} className={cx('patch', s.matchCard)}>
                <div className={s.matchTop}>
                  <span className={s.pair}>
                    <TableTag no={me.tableNo} />
                    <Heart className={s.pairHeart} aria-hidden />
                    {other ? <TableTag no={other.tableNo} /> : <span>알 수 없는 테이블</span>}
                  </span>
                  <span className={s.when}>{hm(m.at)} 합석</span>
                </div>
                {got.length > 0 ? (
                  <Link to={`${base}/coupons`} className={s.got}>
                    {got.map((c) => (
                      <span key={c.id} className={cx(s.gotChip, c.kind === 'welcome' && s.gotWelcome)}>
                        <TicketIcon aria-hidden />
                        {c.kind === 'match' ? '합석 축하 쿠폰' : '2차 웰컴 쿠폰'}
                      </span>
                    ))}
                    <span className={s.gotLabel}>받았어요</span>
                  </Link>
                ) : (
                  <p className={s.fine}>이번 합석으로 받은 쿠폰은 없어요.</p>
                )}
                {dest ? (
                  <div className={s.second}>
                    <MapPin aria-hidden />
                    <span>2차는 {withRo(dest.name)} 정했어요</span>
                    <Link to={`/store/${dest.id}`} className={s.inlineLink}>
                      가게 보기
                    </Link>
                  </div>
                ) : (
                  <ButtonLink to={`${base}/second/${m.id}`} variant="berry" icon={<Footprints />}>
                    2차 가게 고르기
                  </ButtonLink>
                )}
                <Link to={`${base}/chat/${m.roomId}`} className={s.textLink}>
                  대화 다시 보기
                </Link>
              </article>
            )
          })}
        </section>
      )}

      {data.history.length > 0 && (
        <section className={p.section} aria-labelledby="chat-history">
          <div className={p.secHead}>
            <h2 id="chat-history" className={p.secTitle}>
              지난 기록
            </h2>
          </div>
          <ul className={s.history}>
            {data.history.map((h) =>
              h.kind === 'room' ? (
                <li key={h.room.id}>
                  <Link to={`${base}/chat/${h.room.id}`} className={cx(s.hist, s.histLink)}>
                    <TableTag no={db.groups[otherSide(h.room, me.id)]?.tableNo ?? 0} />
                    <span className={s.histText}>
                      채팅했어요
                      <span className={s.histTime}>{hm(h.room.startedAt)}</span>
                    </span>
                    <span className={s.histTags}>
                      <span className={s.status}>대화 보기</span>
                    </span>
                  </Link>
                </li>
              ) : (
                <RequestHistory key={h.req.id} req={h.req} meId={me.id} db={db} />
              ),
            )}
          </ul>
        </section>
      )}

      {nothing ? (
        <Empty
          title="아직 나눈 대화가 없어요"
          action={
            <div className={s.emptyActions}>
              <ButtonLink to={`${base}/tree`} variant="berry" icon={<TreePine />}>
                트리 구경하기
              </ButtonLink>
              <ButtonLink to={`${base}/floor`} icon={<Armchair />}>
                매장 둘러보기
              </ButtonLink>
            </div>
          }
        >
          트리에서 마음에 드는 오너먼트를 찾거나, 3D 매장에서 테이블을 눌러 채팅을 신청해보세요.
        </Empty>
      ) : (
        <div className={cx('snowdots', s.more)}>
          <p className={s.moreText}>다른 테이블과도 이야기해볼까요?</p>
          <div className={s.moreBtns}>
            <ButtonLink to={`${base}/tree`} icon={<TreePine />}>
              트리에서 찾기
            </ButtonLink>
            <ButtonLink to={`${base}/floor`} icon={<Armchair />}>
              매장에서 찾기
            </ButtonLink>
          </div>
        </div>
      )}
    </div>
  )
}

// ───────── 받은 신청 카드 ─────────

function IncomingCard({ req, from, onAccept, onDecline }: { req: ChatRequest; from: Group | undefined; onAccept: () => void; onDecline: () => void }) {
  return (
    <article className={cx('patch', s.reqCard)}>
      <div className={s.reqTop}>
        <div className={s.reqWho}>
          <TableLine group={from} big />
          <p className={s.reqLead}>{from ? `${from.tableNo}번 테이블이` : '어떤 테이블이'} 채팅을 신청했어요</p>
        </div>
        <TimerRing from={req.createdAt} until={req.expiresAt} size={60} />
      </div>
      {from && <Appeal group={from} />}
      <div className={s.reqActions}>
        <Button variant="berry" size="l" icon={<MessageCircleHeart />} onClick={onAccept}>
          수락하기
        </Button>
        <Button variant="ghost" size="l" onClick={onDecline}>
          거절하기
        </Button>
      </div>
    </article>
  )
}

// ───────── 대화 중인 방 ─────────

function OpenRoomRow({ room, meId, db, to }: { room: ChatRoom; meId: string; db: DB; to: string }) {
  const otherId = otherSide(room, meId)
  const other = db.groups[otherId]
  const talk = room.messages.filter((m) => m.from !== 'system')
  const last = talk[talk.length - 1] ?? room.messages[room.messages.length - 1]
  const preview = !last ? '대화를 시작해보세요' : last.from === meId ? `우리: ${last.text}` : last.text
  const theyJoined = !!room.join[otherId]
  const iJoined = !!room.join[meId]
  return (
    <Link to={to} className={s.roomRow}>
      <span className={s.roomMain}>
        <TableLine group={other} />
        <span className={cx(s.preview, last?.from === 'system' && s.previewSys)}>{preview}</span>
      </span>
      <span className={s.roomSide}>
        <span className={s.timePill}>
          <Timer aria-hidden />
          <Countdown until={room.endsAt} />
        </span>
        {room.matchId ? (
          <span className={s.flag}>합석 확정</span>
        ) : theyJoined && !iJoined ? (
          <span className={cx(s.flag, s.flagHot)}>합석하자고 했어요</span>
        ) : iJoined ? (
          <span className={s.flag}>합석 대기 중</span>
        ) : (
          <span className={s.cta}>이어서 대화하기</span>
        )}
      </span>
    </Link>
  )
}

// ───────── 지난 신청 ─────────

const STATUS_OUT: Record<RequestStatus, string> = {
  pending: '대기 중',
  accepted: '수락됨',
  declined: '거절됨',
  expired: '응답 없음',
  cancelled: '취소됨',
}
const STATUS_IN: Record<RequestStatus, string> = {
  pending: '대기 중',
  accepted: '수락함',
  declined: '거절함',
  expired: '시간 지남',
  cancelled: '상대가 취소',
}

function RequestHistory({ req, meId, db }: { req: ChatRequest; meId: string; db: DB }) {
  const outgoing = req.from === meId
  const other = db.groups[outgoing ? req.to : req.from]
  return (
    <li className={s.hist}>
      <TableTag no={other?.tableNo ?? 0} />
      <span className={s.histText}>
        {outgoing ? '채팅을 신청했어요' : '채팅 신청을 받았어요'}
        <span className={s.histTime}>{hm(req.createdAt)}</span>
      </span>
      <span className={s.histTags}>
        <span className={s.status}>{outgoing ? STATUS_OUT[req.status] : STATUS_IN[req.status]}</span>
        {outgoing && req.refunded && (
          <span className={s.refund}>
            <Coins aria-hidden />
            환불됨
          </span>
        )}
      </span>
    </li>
  )
}
