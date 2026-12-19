// 매장 밖 화면 두 개.
// - StorePage (/store/:storeId): 들어가기 전 매장 정보 — 실시간 참여·성비, 쿠폰 혜택, 매장 정보 (시우 W3·W19, 대현 H11, 초안 D4·D6)
// - TableQrPage (/tables/:storeId): 테이블마다 붙는 QR 모음 (행사장·심사용). 찍거나 눌러서 그 테이블로 등록한다 (초안 D1, 대현 H1·H2)
// 손님 앱은 테이블 QR 로만 들어간다. 여기서 바로 테이블로 들어가는 링크는 두지 않는다.

import QRCode from 'qrcode'
import { ChevronLeft, Clock, Gift, Heart, MapPin, Megaphone, QrCode, Store as StoreIcon } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { appUrl } from '../../app/mode'
import { Mark } from '../../components/mark/Mark'
import { ButtonLink, Empty, GenderBar, Pill, cx } from '../../components/ui'
import { activeGroups, storeLive } from '../../domain/selectors'
import { useDB } from '../../store/useDB'
import s from './store.module.css'

function MissingStore() {
  return (
    <div className="page">
      <Empty title="이 매장을 찾지 못했어요" action={<ButtonLink to="/map" variant="berry">지도에서 매장 고르기</ButtonLink>}>
        주소가 바뀌었을 수 있어요. 지도에서 매장을 다시 골라 주세요.
      </Empty>
    </div>
  )
}

function Benefit({ icon, label, title, minutes, pine }: { icon: ReactNode; label: string; title: string; minutes: number; pine?: boolean }) {
  return (
    <div className={cx('patch', s.benefit, pine && s.benefitPine)}>
      <span className={s.benefitIcon} aria-hidden>
        {icon}
      </span>
      <div className={s.benefitBody}>
        <span className={s.benefitLabel}>{label}</span>
        <strong className={s.benefitTitle}>{title}</strong>
        <span className={s.benefitValid}>
          <Clock size={13} aria-hidden /> 받은 뒤 {minutes}분 안에 사용
        </span>
      </div>
    </div>
  )
}

export function StorePage() {
  const { storeId = '' } = useParams()
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])
  if (!store) return <MissingStore />
  const { match, welcome } = store.coupons

  return (
    <div className="page">
      <header className={s.head}>
        <Link to="/map" className={s.back} aria-label="지도로 돌아가기">
          <ChevronLeft size={24} />
        </Link>
        <div className={s.headText}>
          <h1 className={s.title}>{store.name}</h1>
          <div className={s.tags}>
            <Pill icon={<MapPin aria-hidden />}>{store.area}</Pill>
            <Pill icon={<StoreIcon aria-hidden />}>{store.category}</Pill>
            {store.event.active && <Pill tone="berry">트리 이벤트 중</Pill>}
          </div>
        </div>
      </header>

      <section className={cx('patch', 'section')} aria-label="지금 이 매장">
        <p className={s.copy}>
          <Heart size={18} fill="currentColor" aria-hidden />
          <span>
            오늘 이곳에서 <b className="num">{live.matchesToday}</b>쌍이 매칭됐어요! 현재 <b className="num">{live.soloGroups}</b>팀의 솔로가 참여하고 있어요.
          </span>
          <Mark items={['W19', 'W3']} />
        </p>
        <dl className={s.nums}>
          <div>
            <dt>참여 테이블</dt>
            <dd>
              <b className="num">{live.soloGroups}</b>팀
            </dd>
          </div>
          <div>
            <dt>참여 인원</dt>
            <dd>
              <b className="num">{live.people}</b>명
            </dd>
          </div>
          <div>
            <dt>오늘 합석</dt>
            <dd>
              <b className="num">{live.matchesToday}</b>쌍
            </dd>
          </div>
        </dl>
        <div className={s.ratio}>
          <span className={s.ratioLabel}>
            지금 남녀 성비 <Mark items={['H11']} />
          </span>
          <GenderBar male={live.male} female={live.female} />
        </div>
      </section>

      <div className={s.enter}>
        <ButtonLink to={`/tables/${storeId}`} variant="berry" size="l" block icon={<QrCode aria-hidden />}>
          테이블 QR 보기
        </ButtonLink>
        <p className={s.note}>
          {store.event.active ? '매장에서는 테이블에 붙은 QR을 찍어 트리에 들어가요.' : '지금은 트리 이벤트를 쉬고 있어요.'}
        </p>
      </div>

      {(match.enabled || welcome.enabled) && (
        <section className="section" aria-labelledby="store-coupons">
          <h2 id="store-coupons" className={s.h2}>
            쿠폰 혜택 <Mark items={['D4', 'D6']} />
          </h2>
          {match.enabled && <Benefit icon={<Heart />} label="여기서 합석하면 두 테이블 모두" title={match.benefit} minutes={match.validMinutes} />}
          {welcome.enabled && <Benefit icon={<Gift />} label="다른 매장에서 합석하고 2차로 오면" title={welcome.benefit} minutes={welcome.validMinutes} pine />}
        </section>
      )}

      <section className="section" aria-labelledby="store-info">
        <h2 id="store-info" className={s.h2}>
          매장 정보 <Mark items={['W13']} />
        </h2>
        {store.promo && (
          <p className={s.promo}>
            <Megaphone size={18} aria-hidden />
            <span>{store.promo}</span>
          </p>
        )}
        <dl className={cx('patch', s.info)}>
          <dt>주소</dt>
          <dd>{store.address}</dd>
          <dt>영업시간</dt>
          <dd>{store.hours}</dd>
          <dt>대표 메뉴</dt>
          <dd>{store.signature}</dd>
        </dl>
      </section>
    </div>
  )
}

/** 테이블 번호 → QR 이미지(data URL). 만드는 중이거나 실패한 번호는 빠져 있다. */
function useTableQrs(storeId: string, nos: number[]): Record<number, string> {
  const key = nos.join(',')
  const [images, setImages] = useState<Record<number, string>>({})
  useEffect(() => {
    let alive = true
    const list = key ? key.split(',').map(Number) : []
    Promise.all(
      list.map((no) =>
        QRCode.toDataURL(appUrl(`#/qr/${storeId}/${no}`), {
          width: 360,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#4A2B22', light: '#FFFFFF' },
        })
          .then((src) => [no, src] as const)
          .catch(() => [no, ''] as const),
      ),
    ).then((pairs) => {
      if (!alive) return
      const next: Record<number, string> = {}
      for (const [no, src] of pairs) if (src) next[no] = src
      setImages(next)
    })
    return () => {
      alive = false
    }
  }, [storeId, key])
  return images
}

/** 뒤로 — 앞 화면이 있으면 그리로, 바로 열었으면 fallback 으로 */
function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const nav = useNavigate()
  const loc = useLocation()
  return (
    <button type="button" className={s.back} aria-label={label} onClick={() => (loc.key === 'default' ? nav(fallback) : nav(-1))}>
      <ChevronLeft size={24} />
    </button>
  )
}

export function TableQrPage() {
  const { storeId = '' } = useParams()
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const nos = useMemo(() => (store ? store.tables.map((t) => t.no).sort((a, b) => a - b) : []), [store])
  const joined = useMemo(() => new Set(activeGroups(db, storeId).map((g) => g.tableNo)), [db, storeId])
  const images = useTableQrs(storeId, nos)
  if (!store) return <MissingStore />

  return (
    <div className="page">
      <header className={s.head}>
        <BackButton fallback="/" label="뒤로" />
        <div className={s.headText}>
          <h1 className={s.title}>{store.name} 테이블 QR</h1>
          <p className={s.lead}>
            폰 카메라로 찍으면 그 테이블로 바로 등록돼요. 이 화면에서 눌러도 돼요. <Mark items={['D1', 'H1', 'H2']} />
          </p>
        </div>
      </header>

      <section className="patch section" aria-label="QR은 이렇게 써요">
        <h2>실제 매장에서는 이렇게 써요</h2>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6, color: 'var(--ink-2)', fontSize: 15 }}>
          <li>사장님이 매장용 화면(이벤트·매장 설정)에서 테이블별 QR을 인쇄해 각 테이블에 붙여요. 기존 테이블오더 QR 옆에 함께 두면 돼요.</li>
          <li>손님은 자리에 앉아 폰 카메라로 QR을 찍어요. 앱 설치 없이 바로 그 테이블로 등록되고 트리가 열려요.</li>
          <li>같은 테이블 일행은 같은 QR을 찍으면 한 테이블로 함께 써요.</li>
        </ol>
        <p style={{ margin: 0, color: 'var(--ink-3)', fontSize: 13 }}>이 페이지는 행사장과 심사용으로 모든 테이블의 QR을 모아 둔 화면이에요.</p>
      </section>

      <ul className={s.grid}>
        {nos.map((no) => {
          const busy = joined.has(no)
          return (
            <li key={no}>
              <Link to={`/qr/${storeId}/${no}`} className={cx('patch', s.qr)} aria-label={`${no}번 테이블로 입장${busy ? ', 지금 참여 중' : ''}`}>
                <span className={s.qrTop}>
                  <span className={s.qrNo}>
                    <b className="num">{no}</b>번
                  </span>
                  {busy && <span className={s.joined}>참여 중</span>}
                </span>
                {images[no] ? <img src={images[no]} alt="" className={s.qrImg} /> : <span className={s.qrImg} aria-hidden />}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
