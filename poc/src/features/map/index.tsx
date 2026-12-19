// /map — 솔로 밀도 지도 (초안 D5, 시우 W2, 성빈 S1, 대현 H10/H11, 초안 D12, 시우 W13)
// 결정 5: 솔로 그룹 수 + 오늘 매칭 + 성비만 보여준다. 빈자리는 절대 표시하지 않는다.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, List, Map as MapIcon, MapPin, Megaphone, Snowflake, Sparkles, Store as StoreIcon, Users, Heart } from 'lucide-react'
import { Mark } from '../../components/mark/Mark'
import { ButtonLink, GenderBar, Pill, Segmented, Sheet, Stat, cx } from '../../components/ui'
import { DensityPom, MiniRatio, blobRadius, prefersReducedMotion, useLiveStores, type LiveStore } from './shared'
import { NeighbourhoodArt } from './MapArt'
import s from './map.module.css'

type View = 'map' | 'list'

export function MapPage() {
  const stores = useLiveStores()
  const [view, setView] = useState<View>('map')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = useMemo(() => stores.find((x) => x.store.id === selectedId) ?? null, [stores, selectedId])
  const totals = useMemo(
    () =>
      stores.reduce(
        (acc, x) => ({ groups: acc.groups + x.live.soloGroups, people: acc.people + x.live.people, matches: acc.matches + x.live.matchesToday }),
        { groups: 0, people: 0, matches: 0 },
      ),
    [stores],
  )
  const ranked = useMemo(() => [...stores].sort((a, b) => b.live.soloGroups - a.live.soloGroups || b.live.matchesToday - a.live.matchesToday), [stores])

  return (
    <div className={s.page}>
      <header className={s.head}>
        <Link to="/" className={s.back} aria-label="홈으로 돌아가기">
          <ChevronLeft size={22} />
        </Link>
        <div className={s.titleWrap}>
          <h1 className={cx('display', s.title)}>솔로 밀도 지도</h1>
          <p className={cx('hand', s.sub)}>지금 이 동네 술집에 솔로가 얼마나 있을까요?</p>
        </div>
        <Mark items={['D5', 'W2', 'S1']} />
      </header>

      <section className={s.summary} aria-live="polite">
        <div className={s.sumItem}>
          <Users size={18} />
          <span>
            지금 솔로 <b className="num">{totals.groups}</b>팀 <span className={s.muted}>({totals.people}명)</span>
          </span>
        </div>
        <div className={s.sumItem}>
          <Heart size={18} />
          <span>
            오늘 합석 <b className="num">{totals.matches}</b>번
          </span>
        </div>
        <span className={s.live}>
          <i className={s.liveDot} />
          실시간
        </span>
      </section>

      <div className={s.controls}>
        <Segmented<View>
          label="보기 방식"
          value={view}
          onChange={setView}
          options={[
            { value: 'map', label: <span className={s.segLabel}><MapIcon size={16} /> 지도</span> },
            { value: 'list', label: <span className={s.segLabel}><List size={16} /> 목록</span> },
          ]}
        />
        <Mark items={['H10', 'D12']} />
      </div>

      {view === 'map' ? <MapView stores={stores} selectedId={selectedId} onPick={setSelectedId} /> : <ListView stores={ranked} onPick={setSelectedId} />}

      <Legend />

      <Sheet open={!!selected} onClose={() => setSelectedId(null)} title={selected?.store.name}>
        {selected && <StoreCard item={selected} />}
      </Sheet>
    </div>
  )
}

function MapView({ stores, selectedId, onPick }: { stores: LiveStore[]; selectedId: string | null; onPick: (id: string) => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [])
  const calm = prefersReducedMotion()

  return (
    <div className={s.mapFrame}>
      <div ref={scroller} className={s.scroller} tabIndex={0} aria-label="동네 지도. 옆으로 밀어서 둘러보세요">
        <div className={s.canvas}>
          <svg className={s.svg} viewBox="0 0 1000 700" role="img" aria-label="연남동, 홍대, 합정, 상수 일러스트 지도">
            <defs>
              <radialGradient id="map-blob">
                <stop offset="0%" stopColor="#d63447" stopOpacity="0.42" />
                <stop offset="55%" stopColor="#ff8a96" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#ff8a96" stopOpacity="0" />
              </radialGradient>
            </defs>
            <NeighbourhoodArt />
            <g className={cx(s.blobs, calm && s.calm)}>
              {stores.map(({ store, live }) =>
                live.soloGroups > 0 ? (
                  <circle
                    key={store.id}
                    cx={store.map.x}
                    cy={store.map.y}
                    r={blobRadius(live.soloGroups)}
                    fill="url(#map-blob)"
                    className={s.blob}
                    style={{ transformOrigin: `${store.map.x}px ${store.map.y}px` }}
                  />
                ) : null,
              )}
            </g>
          </svg>
          {stores.map(({ store, live }) => (
            <button
              key={store.id}
              type="button"
              className={cx(s.pin, selectedId === store.id && s.pinOn)}
              style={{ left: `${store.map.x / 10}%`, top: `${store.map.y / 7}%` }}
              onClick={() => onPick(store.id)}
              aria-label={`${store.name}, 지금 솔로 ${live.soloGroups}팀, 남 ${live.male}명 여 ${live.female}명`}
            >
              <DensityPom groups={live.soloGroups} />
              <span className={s.pinLabel}>
                <span className={s.pinName}>{store.name}</span>
                <MiniRatio male={live.male} female={live.female} />
              </span>
            </button>
          ))}
        </div>
      </div>
      <Mark items={['H11']} float style={{ top: 10, right: 10 }} />
    </div>
  )
}

function ListView({ stores, onPick }: { stores: LiveStore[]; onPick: (id: string) => void }) {
  return (
    <ol className={s.list}>
      {stores.map(({ store, live }, i) => (
        <li key={store.id}>
          <button type="button" className={s.row} onClick={() => onPick(store.id)}>
            <span className={cx('num', s.rank)}>{i + 1}</span>
            <DensityPom groups={live.soloGroups} scale={0.85} />
            <span className={s.rowBody}>
              <span className={s.rowName}>{store.name}</span>
              <span className={s.rowMeta}>
                {store.area} {store.category}
              </span>
              <MiniRatio male={live.male} female={live.female} className={s.rowRatio} />
            </span>
            <span className={s.rowNums}>
              <b className="num">{live.soloGroups}</b>팀
              <small>합석 {live.matchesToday}</small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}

function Legend() {
  return (
    <section className={cx('patch', s.legend)} aria-label="지도 보는 법">
      <div className={s.legendPoms} aria-hidden>
        <DensityPom groups={0} scale={0.7} />
        <DensityPom groups={2} scale={0.7} />
        <DensityPom groups={6} scale={0.7} />
      </div>
      <p className={s.legendText}>
        털뭉치 크기 = <b>지금 참여 중인 솔로 팀 수</b>
        <br />
        <span className={s.muted}>숫자는 실시간으로 바뀌어요. 하늘색은 남자, 분홍색은 여자 비율이에요.</span>
      </p>
    </section>
  )
}

function StoreCard({ item }: { item: LiveStore }) {
  const { store, live } = item
  return (
    <div className={s.card}>
      <div className={s.cardTags}>
        <Pill icon={<StoreIcon size={14} />}>{store.category}</Pill>
        <Pill icon={<MapPin size={14} />}>{store.area}</Pill>
        {store.event.active && (
          <Pill tone="berry" icon={<Sparkles size={14} />}>
            트리 이벤트 중
          </Pill>
        )}
      </div>

      <div className={s.cardStats}>
        <Stat value={<span className="num">{live.soloGroups}팀</span>} label="지금 솔로" />
        <Stat value={<span className="num">{live.people}명</span>} label="참여 인원" />
        <Stat value={<span className="num">{live.matchesToday}번</span>} label="오늘 합석" />
      </div>

      <div className={s.cardRatio}>
        <div className={s.cardRatioHead}>
          <span>지금 성비</span>
          <Mark items={['H11']} />
        </div>
        <GenderBar male={live.male} female={live.female} />
      </div>

      {store.promo && (
        <div className={cx('patch', s.promo)}>
          <div className={s.promoHead}>
            <Megaphone size={16} />
            <span>매장 소식</span>
            <Mark items={['W13']} />
          </div>
          <p className="hand">{store.promo}</p>
        </div>
      )}

      {live.soloGroups === 0 && (
        <p className={cx('hand', s.quietNote)}>
          <Snowflake size={14} /> 지금은 조용해요. 먼저 들어가서 트리에 쪽지를 걸어 보세요.
        </p>
      )}

      <ButtonLink to={`/store/${store.id}`} variant="berry" size="l" block icon={<StoreIcon size={18} />}>
        매장 자세히 보기
      </ButtonLink>
    </div>
  )
}
