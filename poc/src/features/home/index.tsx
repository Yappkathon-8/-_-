// 홈 (/) — 시우의 메인 카피(W18, W1)를 살아 있는 숫자로, 제휴 매장 실시간 현황(D5, W2, H10, H11, D12),
// 3단계 이용 흐름(D1, S6/D2, H7), 시연 입장, 준비 중인 술친구 게시판(H13).

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Clock, Map as MapIcon, MapPin, MessageCircle, QrCode, Sparkles, Star, TreePine, Users } from 'lucide-react'
import { ButtonLink, Fur, GenderBar, TableTag, cx } from '../../components/ui'
import { Mark } from '../../components/mark/Mark'
import { globalMatchesToday } from '../../domain/selectors'
import { DEMO_STORE_ID, DEMO_TABLES } from '../../data/seed'
import { useDB, useMe } from '../../store/useDB'
import { DensityPom, prefersReducedMotion, useLiveStores } from '../map/shared'
import s from './home.module.css'

/** 값이 바뀌면 이전 값에서 부드럽게 올라가는 숫자 */
function useTween(target: number, ms = 900): number {
  const [shown, setShown] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    const start = from.current
    if (start === target || prefersReducedMotion()) {
      from.current = target
      setShown(target)
      return
    }
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms)
      const e = 1 - Math.pow(1 - k, 3)
      const v = Math.round(start + (target - start) * e)
      from.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return shown
}

function SantaHat({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 56" aria-hidden>
      <path d="M10 42 C14 20 30 6 46 10 C52 12 54 20 50 26 C46 20 40 20 38 26 C36 32 44 38 52 40 Z" fill="#D63447" />
      <rect x="6" y="38" width="48" height="13" rx="6.5" fill="#FFF" stroke="#F3D9CF" strokeWidth="1.5" />
      <circle cx="52" cy="26" r="7" fill="#FFF" stroke="#F3D9CF" strokeWidth="1.5" />
    </svg>
  )
}

export function HomePage() {
  const db = useDB((st) => st.db)
  const me = useMe()
  const total = useMemo(() => globalMatchesToday(db), [db])
  const shown = useTween(total)
  const [bump, setBump] = useState(0)
  const prev = useRef(total)
  useEffect(() => {
    if (total > prev.current) setBump((b) => b + 1)
    prev.current = total
  }, [total])
  const stores = useLiveStores()
  const myStore = me ? db.stores[me.storeId] : undefined
  const demoName = db.stores[DEMO_STORE_ID]?.name ?? '펍 루돌프'

  return (
    <div className={s.page}>
      {/* ───── 히어로: 오늘 산타가 이어준 인연 ───── */}
      <section className={cx(s.hero, 'snowdots')} aria-labelledby="home-hero">
        <Mark items={['W18', 'W1', 'Y1']} float style={{ top: 12, right: 12 }} />
        <p className={cx(s.kicker, 'hand')}>
          <TreePine size={20} aria-hidden /> 테이블 트리
        </p>
        <h1 id="home-hero" className={cx(s.heroTitle, 'display')}>
          <SantaHat className={s.heroHat} />
          오늘 산타가 이어준 인연
        </h1>
        <div className={s.counter} aria-live="polite">
          <div key={bump} className={cx(s.counterBall, bump > 0 && 'squish')}>
            <span className={cx(s.counterNum, 'num', 'display')}>{shown.toLocaleString('ko-KR')}</span>
            <span className={s.counterUnit}>쌍</span>
          </div>
          <Fur height={26} className={s.counterFur} />
        </div>
        <p className={s.heroSub}>벌써 {total.toLocaleString('ko-KR')}쌍이 매칭됐어요!</p>
      </section>

      {/* ───── 우리 테이블로 돌아가기 ───── */}
      {me && myStore && (
        <Link to={`/s/${me.storeId}/tree`} className={cx(s.back, 'patch')}>
          <span className={s.backIcon}><TreePine size={22} aria-hidden /></span>
          <span className={s.backText}>
            <strong>우리 테이블로 돌아가기</strong>
            <span className={s.backMeta}>{myStore.name} <TableTag no={me.tableNo} /></span>
          </span>
          <ChevronRight size={20} aria-hidden />
        </Link>
      )}

      {/* ───── 시연 입장 ───── */}
      <div className={s.demo}>
        <ButtonLink to={`/qr/${DEMO_STORE_ID}/${DEMO_TABLES[0]}`} variant="berry" size="l" block icon={<QrCode size={20} aria-hidden />}>
          시연: {demoName} {DEMO_TABLES[0]}번 테이블로 입장
        </ButtonLink>
        <p className={cx(s.demoHint, 'hand')}>테이블에 붙은 QR을 찍은 것처럼 바로 들어가요</p>
      </div>

      {/* ───── 지금 솔로가 모인 곳 ───── */}
      <section className={s.section} aria-labelledby="home-stores">
        <div className={s.head}>
          <h2 id="home-stores" className={cx(s.h2, 'display')}>지금 솔로가 모인 곳</h2>
          <Mark items={['D5', 'W2', 'H10', 'H11', 'D12']} />
        </div>
        <p className={s.lead}>빈자리 대신, 지금 거기 있는 사람을 보여드려요.</p>
        <ul className={s.stores}>
          {stores.map(({ store, live }) => (
            <li key={store.id}>
              <Link to={`/store/${store.id}`} className={s.store}>
                <DensityPom groups={live.soloGroups} scale={0.8} />
                <span className={s.storeBody}>
                  <span className={s.storeName}>{store.name}</span>
                  <span className={s.storeArea}>
                    <MapPin size={13} aria-hidden /> {store.area} {store.category}
                  </span>
                  <span className={s.storeNums}>
                    <span><Users size={14} aria-hidden /> 솔로 {live.soloGroups}팀 {live.people}명</span>
                    <span className={s.matchNum}><HeartDot /> 오늘 {live.matchesToday}쌍</span>
                  </span>
                  <GenderBar male={live.male} female={live.female} />
                </span>
                <ChevronRight size={18} className={s.chev} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <ButtonLink to="/map" variant="pine" block icon={<MapIcon size={18} aria-hidden />}>
          지도로 보기
        </ButtonLink>
      </section>

      <div className="seam" />

      {/* ───── 이렇게 이어져요 ───── */}
      <section className={s.section} aria-labelledby="home-how">
        <div className={s.head}>
          <h2 id="home-how" className={cx(s.h2, 'display')}>이렇게 이어져요</h2>
        </div>
        <ol className={s.steps}>
          <li className={s.step}>
            <span className={cx(s.stepNo, 'pom')}>1</span>
            <span className={s.stepBody}>
              <strong><QrCode size={16} aria-hidden /> 테이블 QR 찍기</strong>
              <span>테이블 번호 그대로, 우리 팀으로 입장해요.</span>
            </span>
            <Mark items={['D1']} />
          </li>
          <li className={s.step}>
            <span className={cx(s.stepNo, 'pom')}>2</span>
            <span className={s.stepBody}>
              <strong><Star size={16} aria-hidden /> 트리에 어필하고 쪽지 걸기</strong>
              <span>오너먼트를 달고, 마음에 드는 테이블에 무료로 쪽지를 걸어요.</span>
            </span>
            <Mark items={['S6', 'D2']} />
          </li>
          <li className={s.step}>
            <span className={cx(s.stepNo, 'pom')}>3</span>
            <span className={s.stepBody}>
              <strong><MessageCircle size={16} aria-hidden /> 크레딧으로 채팅하고 합석하기</strong>
              <span>둘 다 합석하기를 누르면 쿠폰이 두 테이블에 함께 와요.</span>
            </span>
            <Mark items={['H7']} />
          </li>
        </ol>
      </section>

      {/* ───── 준비 중: 술친구 게시판 ───── */}
      <section className={cx(s.soon, 'patch')} aria-labelledby="home-soon">
        <span className={s.soonIcon}><Clock size={20} aria-hidden /></span>
        <div>
          <h3 id="home-soon" className={s.soonTitle}>
            준비 중 <Sparkles size={14} aria-hidden />
          </h3>
          <p className={cx(s.soonText, 'hand')}>같이 술 마실 사람 구하는 게시판은 다음 버전에서 만나요</p>
        </div>
        <Mark items={['H13']} />
      </section>
    </div>
  )
}

function HeartDot() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 21s-7.5-4.6-9.5-9.3C1 8 3.3 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.6 0 5.9 3.5 4.4 7.2C19.5 16.4 12 21 12 21z" fill="currentColor" />
    </svg>
  )
}
