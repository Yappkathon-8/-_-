// 매장 상세 (/store/:storeId) — 시우 W3·W19, 대현 H11, 초안 D4·D6
import { ChevronLeft, Clock, Coins, Gift, Heart, MapPin, Megaphone, QrCode, Snowflake, Store as StoreIcon, TreePine, Users } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ButtonLink, Empty, Fur, GenderBar, Pill, Stat, cx } from '../../components/ui'
import { Mark } from '../../components/mark/Mark'
import { activeGroups, notesOf, storeLive } from '../../domain/selectors'
import type { CouponTemplate } from '../../domain/types'
import { ago, useNow } from '../../lib/time'
import { useDB, useMe } from '../../store/useDB'
import { DensityPom } from '../map/shared'
import s from './store.module.css'

const PRICE = ['', '가볍게', '적당히', '넉넉하게'] as const

function CouponPreview({ tpl, kind, note }: { tpl: CouponTemplate; kind: 'match' | 'welcome'; note: string }) {
  return (
    <div className={cx(s.coupon, kind === 'welcome' && s.couponPine)}>
      <div className={s.couponIcon} aria-hidden>
        {kind === 'match' ? <Heart size={22} /> : <Gift size={22} />}
      </div>
      <div className={s.couponBody}>
        <span className={cx(s.couponNote, 'hand')}>{note}</span>
        <strong className={s.couponTitle}>{tpl.title}</strong>
        <span className={s.couponBenefit}>{tpl.benefit}</span>
        <span className={s.couponValid}>
          <Clock size={13} aria-hidden /> 발급 후 {tpl.validMinutes}분 안에 사용
        </span>
      </div>
    </div>
  )
}

export function StorePage() {
  const { storeId = '' } = useParams()
  const db = useDB((st) => st.db)
  const me = useMe()
  const now = useNow(30000)
  const store = db.stores[storeId]
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])
  const notes = useMemo(() => notesOf(db, storeId).slice(-4).reverse(), [db, storeId])
  const freeTables = useMemo(() => {
    if (!store) return []
    const taken = new Set(activeGroups(db, storeId).map((g) => g.tableNo))
    return store.tables.filter((t) => !taken.has(t.no)).slice(0, 6)
  }, [db, store, storeId])

  if (!store) {
    return (
      <div className={s.page}>
        <Empty title="이 매장을 찾지 못했어요" action={<ButtonLink to="/map" variant="berry">지도에서 다시 고르기</ButtonLink>}>
          주소가 바뀌었을 수 있어요. 지도에서 매장을 골라 주세요.
        </Empty>
      </div>
    )
  }

  const { match, welcome } = store.coupons
  const joinedHere = me && me.storeId === storeId

  return (
    <div className={s.page}>
      <header className={cx(s.hero, 'snowdots')}>
        <Link to="/map" className={s.back} aria-label="지도로 돌아가기">
          <ChevronLeft size={22} />
        </Link>
        <div className={s.heroTop}>
          <DensityPom groups={live.soloGroups} />
          <div>
            <h1 className={cx(s.name, 'display')}>{store.name}</h1>
            <p className={s.meta}>
              <Pill icon={<StoreIcon size={14} />}>{store.category}</Pill>
              <Pill icon={<MapPin size={14} />}>{store.area}</Pill>
            </p>
          </div>
        </div>
        <p className={s.copy}>
          <Heart size={18} className={s.copyIcon} aria-hidden fill="currentColor" />
          <span>
            오늘 이곳에서 <b className="num">{live.matchesToday}</b>쌍이 매칭됐어요! 현재 <b className="num">{live.soloGroups}</b>팀의 솔로가 참여하고 있어요.
          </span>
          <Mark items={['W19']} />
        </p>
      </header>
      <Fur height={18} />

      <section className={s.section}>
        <h2 className={s.h2}>
          지금 이 매장 <Mark items={['W3', 'H11']} />
        </h2>
        <div className={s.stats}>
          <Stat value={live.soloGroups} label="참여 테이블" />
          <Stat value={live.people} label="참여 인원" />
          <Stat value={live.matchesToday} label="오늘 매칭" />
        </div>
        <div className={s.ratio}>
          <span className={s.ratioLabel}>남녀 성비</span>
          <GenderBar male={live.male} female={live.female} />
        </div>
      </section>

      <section className={s.section}>
        <h2 className={s.h2}>
          <TreePine size={20} aria-hidden /> 오늘의 트리 <Mark items={['W4']} />
        </h2>
        {store.event.active ? (
          <div className={cx(s.cta, 'patch')}>
            <p className={s.ctaText}>
              <b>{store.event.name}</b> 진행 중이에요. 테이블의 QR을 찍고 트리에 오너먼트를 걸어 보세요.
            </p>
            <ButtonLink to={`/s/${storeId}/tree`} variant="berry" size="l" block icon={<QrCode size={20} />}>
              {joinedHere ? '트리 보러 가기' : '테이블 QR로 입장하기'}
            </ButtonLink>
            {!joinedHere && freeTables.length > 0 && (
              <div className={s.demo}>
                <span className={cx(s.demoLabel, 'hand')}>데모: 빈 테이블 QR 바로 찍기</span>
                <div className={s.demoRow}>
                  {freeTables.map((t) => (
                    <Link key={t.no} to={`/qr/${storeId}/${t.no}`} className={s.qrChip}>
                      <QrCode size={14} aria-hidden /> {t.no}번
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className={cx(s.closed, 'patch')}>
            <Snowflake size={22} aria-hidden />
            <p>오늘은 트리가 문을 닫았어요. 다른 매장의 트리를 지도에서 찾아보세요.</p>
          </div>
        )}

        {notes.length > 0 ? (
          <ul className={s.notes} aria-label="트리에 걸린 최근 쪽지">
            {notes.map((n, i) => (
              <li key={n.id} className={cx(s.note, s[n.paper], i % 2 ? s.tiltR : s.tiltL)}>
                <p className="hand">{n.text}</p>
                <span className={s.noteFrom}>
                  {n.showTable ? `${n.fromTable}번 테이블` : '익명'}
                  {n.toTable ? `, ${n.toTable}번에게` : ''}
                  <br />
                  {ago(n.createdAt, now)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={cx(s.noNotes, 'hand')}>아직 걸린 쪽지가 없어요. 첫 쪽지를 걸어 보세요!</p>
        )}
      </section>

      {(match.enabled || welcome.enabled) && (
        <section className={s.section}>
          <h2 className={s.h2}>
            <Gift size={20} aria-hidden /> 쿠폰 혜택 <Mark items={['W3', 'D4', 'D6']} />
          </h2>
          <div className={s.coupons}>
            {match.enabled && <CouponPreview tpl={match} kind="match" note="합석하면 두 테이블 모두" />}
            {welcome.enabled && <CouponPreview tpl={welcome} kind="welcome" note="2차로 오면" />}
          </div>
        </section>
      )}

      <section className={s.section}>
        <h2 className={s.h2}>
          매장 정보 <Mark items={['W13']} />
        </h2>
        {store.promo && (
          <p className={s.promo}>
            <Megaphone size={18} aria-hidden /> <span>{store.promo}</span>
          </p>
        )}
        <dl className={s.info}>
          <dt><MapPin size={16} aria-hidden /> 주소</dt>
          <dd>{store.address}</dd>
          <dt><Clock size={16} aria-hidden /> 영업시간</dt>
          <dd>{store.hours}</dd>
          <dt><Heart size={16} aria-hidden /> 대표 메뉴</dt>
          <dd>{store.signature}</dd>
          <dt><Coins size={16} aria-hidden /> 가격대</dt>
          <dd>
            <span className={s.price} aria-label={`${store.priceLevel}단계`}>
              {[1, 2, 3].map((l) => (
                <Coins key={l} size={14} className={l <= store.priceLevel ? s.priceOn : s.priceOff} aria-hidden />
              ))}
            </span>{' '}
            {PRICE[store.priceLevel]}
          </dd>
          <dt><Users size={16} aria-hidden /> 분위기</dt>
          <dd className={s.tags}>
            {store.mood.map((m) => (
              <span key={m} className={s.tag}>#{m}</span>
            ))}
          </dd>
        </dl>
      </section>
    </div>
  )
}
