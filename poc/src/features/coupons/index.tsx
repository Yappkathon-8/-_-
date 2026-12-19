// 쿠폰함 (초안 D4 매칭 즉시 쿠폰 + 초안 D6·시우 W8 2차 웰컴 쿠폰 + 초안 D7·D8 직원이 코드를 눈으로 확인).
// 결제·POS 연동 없이, 손님이 코드를 크게 띄워 보여주면 직원이 관리자 화면에서 사용 처리한다.

import { Clock, Footprints, Heart, MessageCircle, ScanLine, Store as StoreIcon, Ticket as TicketIcon } from 'lucide-react'
import { useCallback, useMemo, useState, type KeyboardEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { ButtonLink, Empty, Sheet, Ticket, cx } from '../../components/ui'
import { couponState, couponsOf, otherSide, walkMeters, walkMinutes } from '../../domain/selectors'
import type { Coupon, DB, Group } from '../../domain/types'
import { hm, useNow } from '../../lib/time'
import { useDB, useMe } from '../../store/useDB'
import p from '../chat/parts.module.css'
import s from './coupons.module.css'

export function CouponsPage() {
  const me = useMe()
  const { storeId = '' } = useParams()
  if (!me) return null
  return <Coupons me={me} storeId={storeId} />
}

function Coupons({ me, storeId }: { me: Group; storeId: string }) {
  const db = useDB((st) => st.db)
  const now = useNow(5000)
  const [openId, setOpenId] = useState<string>()
  const close = useCallback(() => setOpenId(undefined), [])
  const { ready, past } = useMemo(() => {
    const all = couponsOf(db, me.id)
    return {
      // 곧 끝나는 쿠폰부터
      ready: all.filter((c) => couponState(c, now) === 'ready').sort((a, b) => a.expiresAt - b.expiresAt),
      past: all.filter((c) => couponState(c, now) !== 'ready'),
    }
  }, [db, me.id, now])
  // 직원이 다른 창에서 사용 처리하면 열린 시트도 바로 바뀌도록 db 에서 다시 읽는다
  const opened = openId ? db.coupons[openId] : undefined
  const store = db.stores[storeId]
  const base = `/s/${storeId}`

  return (
    <div className={p.page}>
      <header className={p.head}>
        <div className={p.titleRow}>
          <h1 className={p.title}>쿠폰함</h1>
          <Mark items={['D4', 'D6', 'W8']} />
        </div>
        <p className={s.staffLead}>
          <ScanLine aria-hidden />
          <span>직원에게 코드를 보여주세요. 쿠폰을 누르면 코드가 크게 보여요.</span>
          <Mark items={['D7', 'D8']} />
        </p>
      </header>

      {ready.length + past.length === 0 ? (
        <Empty
          icon={
            <span className={s.emptyIcon}>
              <TicketIcon aria-hidden />
            </span>
          }
          title="아직 받은 쿠폰이 없어요"
          action={
            <ButtonLink to={`${base}/chats`} variant="berry" icon={<MessageCircle />}>
              채팅 보러 가기
            </ButtonLink>
          }
        >
          <ol className={s.how}>
            <li>
              <span className={s.howIcon}>
                <Heart aria-hidden />
              </span>
              <span>채팅 중에 두 테이블이 모두 합석하기를 누르면, 두 테이블 모두에게 합석 축하 쿠폰이 나와요.</span>
            </li>
            <li>
              <span className={cx(s.howIcon, s.howPine)}>
                <Footprints aria-hidden />
              </span>
              <span>합석한 뒤 2차 가게를 고르면, 그 가게 웰컴 쿠폰도 두 테이블이 같이 받아요.</span>
            </li>
          </ol>
          {store?.coupons.match.enabled && (
            <p className={s.here}>
              이 매장 합석 쿠폰 <strong>{store.coupons.match.benefit}</strong>
            </p>
          )}
        </Empty>
      ) : (
        <>
          <section className={p.section} aria-labelledby="cp-ready">
            <div className={p.secHead}>
              <h2 id="cp-ready" className={p.secTitle}>
                지금 쓸 수 있어요
              </h2>
              {ready.length > 0 && <span className={p.secCount}>{ready.length}</span>}
            </div>
            {ready.length > 0 ? (
              <ul className={s.list}>
                {ready.map((c) => (
                  <CouponItem key={c.id} c={c} db={db} meId={me.id} onOpen={() => setOpenId(c.id)} />
                ))}
              </ul>
            ) : (
              <p className={s.none}>지금 쓸 수 있는 쿠폰이 없어요. 아래 지난 쿠폰은 기록으로 남겨둬요.</p>
            )}
          </section>
          {past.length > 0 && (
            <section className={p.section} aria-labelledby="cp-past">
              <div className={p.secHead}>
                <h2 id="cp-past" className={p.secTitle}>
                  지난 쿠폰
                </h2>
              </div>
              <ul className={s.list}>
                {past.map((c) => (
                  <CouponItem key={c.id} c={c} db={db} meId={me.id} onOpen={() => setOpenId(c.id)} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Sheet open={!!opened} onClose={close} title={opened?.title}>
        {opened && <CodeView c={opened} db={db} />}
      </Sheet>
    </div>
  )
}

// ───────── 쿠폰 한 장 ─────────

function CouponItem({ c, db, meId, onOpen }: { c: Coupon; db: DB; meId: string; onOpen: () => void }) {
  const store = db.stores[c.storeId]
  const origin = db.stores[c.originStoreId]
  const match = db.matches[c.matchId]
  const otherNo = match ? db.groups[otherSide(match, meId)]?.tableNo : undefined
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onOpen()
    }
  }
  return (
    <li className={s.item}>
      <div
        role="button"
        tabIndex={0}
        className={s.ticketTap}
        onClick={onOpen}
        onKeyDown={onKey}
        aria-label={`${c.title}, ${c.benefit}. 코드 크게 보기`}
      >
        <Ticket coupon={c} storeName={store?.name} />
      </div>
      <p className={s.from}>
        {c.kind === 'match' ? (
          <>
            <Heart aria-hidden />
            <span>{otherNo ? `${otherNo}번 테이블과 합석해서 받았어요` : '합석해서 받았어요'}</span>
          </>
        ) : (
          <>
            <Footprints aria-hidden />
            <span>{origin ? `${origin.name}에서 합석하고 고른 2차 가게 쿠폰이에요` : '2차로 고른 가게 쿠폰이에요'}</span>
            {store && (
              <Link to={`/store/${store.id}`} className={s.storeLink}>
                가게 보기
              </Link>
            )}
          </>
        )}
      </p>
    </li>
  )
}

// ───────── 카운터에서 보여주는 큰 코드 ─────────

function CodeView({ c, db }: { c: Coupon; db: DB }) {
  const now = useNow(1000)
  const st = couponState(c, now)
  const store = db.stores[c.storeId]
  const origin = db.stores[c.originStoreId]
  const meters = c.kind === 'welcome' && store && origin ? walkMeters(origin, store) : 0
  return (
    <div className={s.code}>
      <div className={s.codeTop}>
        <span className={cx(s.where, c.kind === 'welcome' && s.whereWelcome)}>
          <StoreIcon aria-hidden />
          {store?.name ?? '제휴 매장'}에서 써요
        </span>
        <p className={s.benefit}>{c.benefit}</p>
      </div>

      <div className={cx('patch', s.codeBox, c.kind === 'welcome' && s.codeBoxWelcome, st !== 'ready' && s.codeBoxDim)}>
        <span className={s.codeLabel}>쿠폰 코드</span>
        <span className={s.codeText}>{c.code}</span>
        {st === 'ready' ? (
          <span className={s.codeHint}>직원에게 이 화면을 보여주세요</span>
        ) : (
          <span className={s.stamp}>{st === 'used' ? '사용 완료' : '기간 지남'}</span>
        )}
      </div>

      <p className={s.until}>
        <Clock aria-hidden />
        {st === 'ready'
          ? `${hm(c.expiresAt)}까지 쓸 수 있어요`
          : st === 'used'
            ? `${c.usedAt ? hm(c.usedAt) : ''}에 사용했어요`
            : '유효시간이 지났어요'}
      </p>

      {c.kind === 'welcome' && store && (
        <div className={s.walk}>
          {origin && meters > 0 && (
            <span className={s.walkText}>
              <Footprints aria-hidden />
              {origin.name}에서 걸어서 {walkMinutes(meters)}분 ({meters}m)
            </span>
          )}
          <ButtonLink to={`/store/${store.id}`} icon={<StoreIcon />}>
            가게 정보 보기
          </ButtonLink>
        </div>
      )}

      <p className={s.staff}>
        <span>직원이 관리자 화면에서 코드를 확인하고 사용 처리해요.</span>
        <Mark items={['D7', 'D8']} />
      </p>
    </div>
  )
}
