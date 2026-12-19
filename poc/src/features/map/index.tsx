// /map — 매장 밖 사이트. 실제 지도(Leaflet + OpenStreetMap) 위에 제휴 매장 마커.
// 마커 숫자 = 지금 참여 중인 솔로 테이블 수 (초안 D5, 시우 W2, 성빈 S1, 대현 H10).
// 결정 5: 빈자리는 보여주지 않고, 남녀 성비는 항상 보여준다 (대현 H11, 초안 D12).
// 위쪽 카피는 시우 W18·W1, 매장 카드의 쿠폰 혜택은 시우 W13.

import 'leaflet/dist/leaflet.css'
import * as L from 'leaflet'
import { ChevronLeft, Gift, Heart, MapPin, Store as StoreIcon, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { ButtonLink, GenderBar, Pill } from '../../components/ui'
import { globalMatchesToday, type StoreLive } from '../../domain/selectors'
import type { Store } from '../../domain/types'
import { useDB } from '../../store/useDB'
import { hasGeo, useLiveStores, type LiveStore } from './shared'
import s from './map.module.css'

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
/** 매장 좌표가 하나도 없을 때 보여줄 곳 (홍대 근처) */
const FALLBACK_CENTER: L.LatLngTuple = [37.5563, 126.9236]
/** 이 줌보다 멀어지면 마커에서 매장 이름을 숨긴다 (겹침 방지) */
const NAME_ZOOM = 15

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

function pinHtml(store: Store, live: StoreLive, on: boolean): string {
  const cls = [s.pin, on && s.pinOn, live.soloGroups === 0 && s.pinQuiet].filter(Boolean).join(' ')
  return (
    `<span class="${cls}">` +
    `<span class="${s.pinCount}" aria-hidden="true">${live.soloGroups}</span>` +
    `<span class="${s.pinName}">${esc(store.name)}</span>` +
    `<span class="sr-only">, 지금 솔로 ${live.soloGroups}팀</span>` +
    `</span>`
  )
}

/** 기본 마커 이미지는 번들러에서 깨지므로 divIcon 만 쓴다. 크기 0 에 내용을 위로 띄워 꼬리 끝이 좌표에 오게 한다. */
const pinIcon = (html: string) => L.divIcon({ className: s.marker, html, iconSize: [0, 0], iconAnchor: [0, 0] })

export function MapPage() {
  const all = useLiveStores()
  const stores = useMemo(() => all.filter((x) => hasGeo(x.store)), [all])
  const db = useDB((st) => st.db)
  const total = useMemo(() => globalMatchesToday(db), [db])
  // 매장이 하나뿐이면(라이브) 바로 카드를 열어 둔다
  const [selectedId, setSelectedId] = useState<string | null>(() => (stores.length === 1 ? stores[0].store.id : null))
  const selected = stores.find((x) => x.store.id === selectedId) ?? null

  const box = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const pins = useRef(new Map<string, { marker: L.Marker; html: string }>())

  // 지도 만들기 (한 번)
  useEffect(() => {
    const node = box.current
    if (!node) return
    const map = L.map(node, { zoomControl: false })
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>')
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map)
    map.on('click', () => setSelectedId(null))
    map.on('zoomend', () => node.classList.toggle(s.far, map.getZoom() < NAME_ZOOM))
    mapRef.current = map
    const markers = pins.current
    return () => {
      map.remove()
      mapRef.current = null
      markers.clear()
    }
  }, [])

  // 마커 맞추기 (숫자·선택·좌표가 바뀔 때)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const seen = new Set<string>()
    for (const { store, live } of stores) {
      const id = store.id
      seen.add(id)
      const on = id === selectedId
      const html = pinHtml(store, live, on)
      const at = L.latLng(store.geo.lat, store.geo.lng)
      const entry = pins.current.get(id)
      if (!entry) {
        const marker = L.marker(at, { icon: pinIcon(html), keyboard: true, riseOnHover: true, zIndexOffset: on ? 1000 : 0 })
        marker.on('click', () => setSelectedId(id))
        marker.addTo(map)
        pins.current.set(id, { marker, html })
        continue
      }
      if (entry.html !== html) {
        entry.marker.setIcon(pinIcon(html))
        entry.html = html
      }
      if (!entry.marker.getLatLng().equals(at)) entry.marker.setLatLng(at)
      entry.marker.setZIndexOffset(on ? 1000 : 0)
    }
    for (const [id, entry] of pins.current) {
      if (!seen.has(id)) {
        entry.marker.remove()
        pins.current.delete(id)
      }
    }
  }, [stores, selectedId])

  // 모든 매장이 보이게 (좌표가 바뀔 때만 — 관리자가 얍식당 좌표를 바꾸면 다시 맞춘다)
  const geoKey = stores.map((x) => `${x.store.id}@${x.store.geo.lat},${x.store.geo.lng}`).join('|')
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const points = stores.map((x) => L.latLng(x.store.geo.lat, x.store.geo.lng))
    if (points.length === 0) map.setView(FALLBACK_CENTER, 14)
    else if (points.length === 1) map.setView(points[0], 16)
    else map.fitBounds(L.latLngBounds(points), { paddingTopLeft: [36, 120], paddingBottomRight: [36, 96], maxZoom: 16 })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 좌표가 바뀔 때만 다시 맞춘다
  }, [geoKey])

  // 고른 매장이 위 카피나 아래 카드에 가리지 않게
  useEffect(() => {
    const map = mapRef.current
    const entry = selectedId ? pins.current.get(selectedId) : undefined
    if (!map || !entry) return
    const topH = (top.current?.offsetHeight ?? 0) + 56
    const cardH = (card.current?.offsetHeight ?? 0) + 40
    map.panInside(entry.marker.getLatLng(), { paddingTopLeft: [48, topH], paddingBottomRight: [48, cardH] })
  }, [selectedId, geoKey])

  return (
    <div className={s.page}>
      <div ref={box} className={s.map} role="region" aria-label="주변 매장 지도" />

      <div ref={top} className={s.top}>
        <Link to="/" className={s.back} aria-label="처음 화면으로">
          <ChevronLeft size={24} />
        </Link>
        <div className={s.hello} aria-live="polite">
          <span className={s.heart} aria-hidden>
            <Heart size={18} fill="currentColor" />
          </span>
          <div className={s.helloText}>
            <p className={s.helloTitle}>오늘 산타가 이어준 인연</p>
            <p className={s.helloCount}>
              벌써 <b className="num">{total.toLocaleString('ko-KR')}</b>쌍이 매칭됐어요!
            </p>
          </div>
          <Mark items={['W18', 'W1', 'D5', 'W2', 'S1', 'H10', 'D12']} />
        </div>
      </div>

      {selected ? (
        <StoreCard item={selected} cardRef={card} onClose={() => setSelectedId(null)} />
      ) : (
        <p className={s.hint}>
          {stores.length > 0 ? '숫자는 지금 참여 중인 솔로 테이블 수예요. 매장을 누르면 자세히 볼 수 있어요.' : '아직 지도에 올라온 매장이 없어요.'}
        </p>
      )}
    </div>
  )
}

function StoreCard({ item, cardRef, onClose }: { item: LiveStore; cardRef: RefObject<HTMLElement | null>; onClose: () => void }) {
  const { store, live } = item
  const coupon = store.coupons?.match
  return (
    <section ref={cardRef} className={s.card} aria-label={`${store.name} 요약`}>
      <div className={s.cardHead}>
        <div className={s.cardTitle}>
          <h2 className={s.cardName}>{store.name}</h2>
          <div className={s.tags}>
            <Pill icon={<MapPin aria-hidden />}>{store.area}</Pill>
            <Pill icon={<StoreIcon aria-hidden />}>{store.category}</Pill>
          </div>
        </div>
        <button type="button" className={s.close} onClick={onClose} aria-label="닫기">
          <X size={20} />
        </button>
      </div>

      <dl className={s.nums}>
        <div>
          <dt>지금 솔로</dt>
          <dd>
            <b className="num">{live.soloGroups}</b>팀 <span className={s.sub}>{live.people}명</span>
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

      {coupon?.enabled && (
        <div className={s.benefit}>
          <Gift size={20} aria-hidden />
          <p>
            <span className={s.benefitLabel}>합석하면 두 테이블 모두</span>
            <b>{coupon.benefit}</b>
          </p>
          <Mark items={['W13']} />
        </div>
      )}

      <ButtonLink to={`/store/${store.id}`} variant="berry" size="l" block>
        매장 자세히
      </ButtonLink>
    </section>
  )
}
