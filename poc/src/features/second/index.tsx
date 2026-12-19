// 2차 가게 고르기 (초안 D6 2차 송객 + 시우 W8 2차 매장 연계·웰컴 쿠폰 + 시우 W11 AI 2차 추천 + 예원 Y4 함께 즐길 추억).
// 매칭된 두 테이블 중 누구나 한 번 고를 수 있고, 고르면 두 테이블 모두 그 가게 웰컴 쿠폰을 받는다 (PoC 판단).

import { Check, ChevronDown, ChevronLeft, Footprints, Gamepad2, Heart, Info, MapPin, MessageCircle, Sparkles, Star, Store as StoreIcon, Ticket as TicketIcon, Users, Wallet, Wine } from 'lucide-react'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { secondStoreRecommend, type SecondPick } from '../../ai'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Empty, GenderBar, Sheet, TableTag, Ticket, cx } from '../../components/ui'
import { BUDGETS } from '../../data/catalog'
import { couponsOf, otherSide, storeLive, walkMeters, walkMinutes, type StoreLive } from '../../domain/selectors'
import type { DB, Group, Match, Store } from '../../domain/types'
import { hm } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB, useMe } from '../../store/useDB'
import { useHasSecondStore } from '../chat/parts'
import p from '../chat/parts.module.css'
import { shortBudget, withRo } from '../chat/text'
import s from './second.module.css'

export function SecondPage() {
  const me = useMe()
  const { storeId = '', matchId = '' } = useParams()
  if (!me) return null
  return <Second key={matchId} me={me} storeId={storeId} matchId={matchId} />
}

function Second({ me, storeId, matchId }: { me: Group; storeId: string; matchId: string }) {
  const db = useDB((st) => st.db)
  const match: Match | undefined = db.matches[matchId]
  const mine = !!match && (match.a === me.id || match.b === me.id)
  const base = `/s/${storeId}`
  const canSecond = useHasSecondStore(storeId)
  const picks = useMemo(() => (match && mine && !match.second ? secondStoreRecommend(db, match.id) : []), [db, match, mine])

  if (!match || !mine) {
    return (
      <div className={p.page}>
        <Empty
          title="합석 정보를 찾을 수 없어요"
          action={
            <ButtonLink to={`${base}/chats`} icon={<ChevronLeft />}>
              채팅 목록으로
            </ButtonLink>
          }
        >
          2차 가게는 합석한 두 테이블만 고를 수 있어요.
        </Empty>
      </div>
    )
  }

  const other: Group | undefined = db.groups[otherSide(match, me.id)]
  const origin: Store | undefined = db.stores[match.storeId]

  // 라이브는 얍식당 한 곳뿐이라 2차로 갈 다른 매장이 없다
  if (!match.second && !canSecond) {
    return (
      <div className={p.page}>
        <header className={p.head}>
          <Link to={`${base}/chats`} className={p.back}>
            <ChevronLeft aria-hidden />
            채팅 목록
          </Link>
          <div className={p.titleRow}>
            <h1 className={p.title}>2차 가게</h1>
            <Mark items={['D6', 'W8']} />
          </div>
        </header>
        <section className={cx('patch', s.solo)} aria-labelledby="second-solo">
          <span className={s.soloIcon}>
            <StoreIcon aria-hidden />
          </span>
          <h2 id="second-solo" className={s.soloTitle}>
            지금은 {origin?.name ?? '이 매장'}만 함께하고 있어요
          </h2>
          <p className={s.soloText}>
            다른 제휴 매장이 생기면 합석한 두 테이블이 함께 갈 2차 가게를 AI가 골라드리고, 두 테이블 모두 웰컴 쿠폰을 받아요. 오늘은{' '}
            {origin?.name ?? '여기'}에서 즐거운 합석 되세요.
          </p>
          <div className={s.soloActions}>
            <ButtonLink to={`${base}/chat/${match.roomId}`} variant="berry" icon={<MessageCircle />}>
              대화로 돌아가기
            </ButtonLink>
            <ButtonLink to={`${base}/coupons`} icon={<TicketIcon />}>
              쿠폰함 보기
            </ButtonLink>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className={p.page}>
      <header className={p.head}>
        <Link to={`${base}/chats`} className={p.back}>
          <ChevronLeft aria-hidden />
          채팅 목록
        </Link>
        <div className={p.titleRow}>
          <h1 className={p.title}>2차 가게 고르기</h1>
          <Mark items={['D6', 'W8', 'Y4']} />
        </div>
        <p className={s.pair}>
          <TableTag no={me.tableNo} />
          <Heart className={s.pairHeart} aria-hidden />
          {other && <TableTag no={other.tableNo} />}
          <span>합석한 두 테이블이 함께 가요</span>
        </p>
        {!match.second && (
          <p className={s.rule}>
            <Info aria-hidden />
            <span>두 테이블 중 한 테이블이 한 번만 고를 수 있어요. 고르면 두 테이블 모두에게 그 가게 웰컴 쿠폰이 나와요.</span>
          </p>
        )}
      </header>

      {match.second ? (
        <Chosen db={db} match={match} second={match.second} me={me} other={other} origin={origin} base={base} />
      ) : (
        <Recommend db={db} match={match} me={me} other={other} picks={picks} />
      )}
    </div>
  )
}

// ───────── 이미 고른 2차 ─────────

function Chosen({
  db,
  match,
  second,
  me,
  other,
  origin,
  base,
}: {
  db: DB
  match: Match
  second: NonNullable<Match['second']>
  me: Group
  other: Group | undefined
  origin: Store | undefined
  base: string
}) {
  const dest = db.stores[second.storeId]
  if (!dest) return <Empty title="2차 가게 정보를 찾을 수 없어요" />
  const meters = origin ? walkMeters(origin, dest) : 0
  const myWelcome = couponsOf(db, me.id).find((c) => c.kind === 'welcome' && c.matchId === match.id)
  const who = second.by === me.id ? '우리 테이블이' : other ? `${other.tableNo}번 테이블이` : '상대 테이블이'
  return (
    <section className={cx('patch', s.chosen)} aria-labelledby="second-chosen">
      <p className={s.chosenBy}>
        <Check aria-hidden />
        {who} {hm(second.at)}에 골랐어요
      </p>
      <h2 id="second-chosen" className={s.chosenName}>
        2차는 {withRo(dest.name)} 가요
      </h2>
      <p className={s.storeMeta}>
        {dest.area} {dest.category}, {dest.signature}
      </p>
      {origin && meters > 0 && (
        <p className={s.walk}>
          <Footprints aria-hidden />
          {origin.name}에서 걸어서 {walkMinutes(meters)}분
          <small>{meters}m</small>
        </p>
      )}
      <LiveNow live={storeLive(db, dest.id)} />
      <div className={s.welcomeBlock}>
        <p className={s.welcomeHead}>
          {myWelcome ? '웰컴 쿠폰이 두 테이블 모두에게 나왔어요' : '이 가게는 지금 웰컴 쿠폰을 쉬고 있어요'}
        </p>
        {myWelcome && <Ticket coupon={myWelcome} storeName={dest.name} notch="var(--surface)" />}
      </div>
      <div className={s.actions}>
        <ButtonLink to={`/store/${dest.id}`} variant="berry" icon={<StoreIcon />}>
          가게 정보 보기
        </ButtonLink>
        <ButtonLink to={`${base}/coupons`} icon={<TicketIcon />}>
          쿠폰함 보기
        </ButtonLink>
      </div>
    </section>
  )
}

// ───────── AI 2차 추천 (시우 W11: 두 그룹의 취향·예산·거리를 종합) ─────────

function Recommend({ db, match, me, other, picks }: { db: DB; match: Match; me: Group; other: Group | undefined; picks: SecondPick[] }) {
  const [more, setMore] = useState(false)
  const [pickId, setPickId] = useState<string>()
  const close = useCallback(() => setPickId(undefined), [])
  const pending = picks.find((x) => x.store.id === pickId)
  const shown = more ? picks : picks.slice(0, 3)

  const choose = () => {
    if (!pending) return
    const r = actions.chooseSecondStore(match.id, me.id, pending.store.id)
    close()
    if (!r.ok) return toast(r.error, 'error')
    toast(
      pending.store.coupons.welcome.enabled ? '두 테이블 모두에게 웰컴 쿠폰이 나왔어요' : `2차는 ${withRo(pending.store.name)} 정했어요`,
      'success',
    )
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
  }

  return (
    <section className={p.section} aria-labelledby="second-ai">
      <div className={p.secHead}>
        <Sparkles className={s.aiIcon} aria-hidden />
        <h2 id="second-ai" className={p.secTitle}>
          AI 2차 추천
        </h2>
        <Mark items={['W11']} />
      </div>
      <p className={p.secNote}>두 테이블의 취향과 예산, 거리를 함께 봤어요. 규칙 기반 목업 AI예요.</p>

      <div className={s.inputs}>
        <TasteRow label="우리 테이블" g={me} />
        {other && <TasteRow label={`${other.tableNo}번 테이블`} g={other} />}
      </div>

      {picks.length === 0 ? (
        <Empty
          title="지금 고를 수 있는 제휴 매장이 없어요"
          action={
            <ButtonLink to="/map" icon={<MapPin />}>
              지도에서 보기
            </ButtonLink>
          }
        >
          다른 매장의 트리 이벤트가 열리면 여기에 추천이 떠요.
        </Empty>
      ) : (
        <ol className={s.picks}>
          {shown.map((pick, i) => (
            <PickCard key={pick.store.id} rank={i + 1} pick={pick} live={storeLive(db, pick.store.id)} onChoose={() => setPickId(pick.store.id)} />
          ))}
        </ol>
      )}
      {!more && picks.length > 3 && (
        <Button variant="ghost" block icon={<ChevronDown />} onClick={() => setMore(true)}>
          다른 가게 {picks.length - 3}곳 더 보기
        </Button>
      )}

      <Sheet open={!!pending} onClose={close} title={pending ? `${withRo(pending.store.name)} 갈까요?` : undefined}>
        {pending && (
          <div className={s.confirm}>
            <p className={s.confirmText}>
              {pending.store.coupons.welcome.enabled
                ? `한 번 고르면 바꿀 수 없어요. 고르는 순간 두 테이블 모두에게 웰컴 쿠폰이 나오고${other ? `, ${other.tableNo}번 테이블에도 알림이 가요` : ''}.`
                : `한 번 고르면 바꿀 수 없어요.${other ? ` ${other.tableNo}번 테이블에도 알림이 가요.` : ''} 이 가게는 지금 웰컴 쿠폰을 쉬고 있어요.`}
            </p>
            <div className={s.confirmFacts}>
              <span className={s.fact}>
                <Footprints aria-hidden />
                걸어서 {pending.minutes}분
              </span>
              {pending.store.coupons.welcome.enabled && (
                <span className={s.fact}>
                  <TicketIcon aria-hidden />
                  {pending.store.coupons.welcome.benefit}
                </span>
              )}
            </div>
            <Button variant="berry" size="l" block icon={<MapPin />} onClick={choose}>
              여기로 갈래요
            </Button>
            <Button variant="ghost" block onClick={close}>
              조금 더 볼게요
            </Button>
          </div>
        )}
      </Sheet>
    </section>
  )
}

/** AI 가 본 두 테이블의 취향과 예산 */
function TasteRow({ label, g }: { label: string; g: Group }) {
  return (
    <div className={s.taste}>
      <span className={s.tasteWho}>{label}</span>
      <span className={s.tasteChips}>
        {g.mood && <span className={s.tChip}>{g.mood}</span>}
        <span className={s.tChip}>예산 {shortBudget(BUDGETS[g.budget])}</span>
        {g.interests.slice(0, 2).map((i) => (
          <span key={i} className={s.tChipSoft}>
            {i}
          </span>
        ))}
      </span>
    </div>
  )
}

type ReasonCat = '취향' | '예산' | '거리'

function reasonsOf(pick: SecondPick): { cat: ReasonCat; text: string; icon: ReactNode }[] {
  const out: { cat: ReasonCat; text: string; icon: ReactNode }[] = []
  for (const r of pick.reasons) {
    // 거리와 웰컴 쿠폰은 아래에서 따로 보여준다
    if (r.startsWith('걸어서') || r.startsWith('웰컴 쿠폰')) continue
    if (r.includes('예산')) out.push({ cat: '예산', text: r, icon: <Wallet aria-hidden /> })
    else if (r.includes('와인')) out.push({ cat: '취향', text: r, icon: <Wine aria-hidden /> })
    else if (r.includes('분위기')) out.push({ cat: '취향', text: r, icon: <Sparkles aria-hidden /> })
    else if (r.includes('게임')) out.push({ cat: '취향', text: r, icon: <Gamepad2 aria-hidden /> })
    else out.push({ cat: '취향', text: r, icon: <Check aria-hidden /> })
  }
  out.push({ cat: '거리', text: `걸어서 ${pick.minutes}분 (${pick.meters}m)`, icon: <Footprints aria-hidden /> })
  return out
}

function PickCard({ rank, pick, live, onChoose }: { rank: number; pick: SecondPick; live: StoreLive; onChoose: () => void }) {
  const { store } = pick
  const welcome = store.coupons.welcome
  return (
    <li className={cx('patch', s.pick, rank === 1 && s.best)}>
      <div className={s.pickHead}>
        <span className={cx(s.rank, rank === 1 && s.rankTop)}>
          <span className="sr-only">추천 </span>
          {rank}
          <span className="sr-only">위</span>
        </span>
        <div className={s.pickTitle}>
          <h3 className={s.pickName}>{store.name}</h3>
          <p className={s.storeMeta}>
            {store.area} {store.category}
          </p>
        </div>
        {rank === 1 && (
          <span className={s.bestTag}>
            <Star aria-hidden />
            가장 잘 맞아요
          </span>
        )}
      </div>

      <ul className={s.reasons}>
        {reasonsOf(pick).map((r) => (
          <li key={r.text}>
            <span className={cx(s.reasonCat, r.cat === '예산' && s.catBudget, r.cat === '거리' && s.catWalk)}>{r.cat}</span>
            <span className={s.reasonIcon}>{r.icon}</span>
            <span>{r.text}</span>
          </li>
        ))}
      </ul>

      <LiveNow live={live} />

      {welcome.enabled && (
        <p className={s.welcome}>
          <TicketIcon aria-hidden />
          <span>웰컴 쿠폰</span>
          <strong>{welcome.benefit}</strong>
        </p>
      )}

      <Button variant={rank === 1 ? 'berry' : 'snow'} size="l" block icon={<MapPin />} onClick={onChoose}>
        여기로 갈래요
      </Button>
    </li>
  )
}

/** 지금 그 가게: 솔로 그룹 수 + 오늘 매칭 수 + 남녀 성비 (결정 5: 성비는 항상, 빈자리는 보여주지 않는다) */
function LiveNow({ live }: { live: StoreLive }) {
  return (
    <div className={s.live}>
      <div className={s.liveNums}>
        <span className={s.liveNum}>
          <Users aria-hidden />
          솔로 <strong>{live.soloGroups}</strong>팀
        </span>
        <span className={s.liveNum}>
          <Heart aria-hidden />
          오늘 매칭 <strong>{live.matchesToday}</strong>쌍
        </span>
      </div>
      <GenderBar male={live.male} female={live.female} />
    </div>
  )
}
