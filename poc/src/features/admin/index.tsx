// 사장님 관리자 (B2B) 화면 7개. routes.tsx 가 이름으로 지연 로딩한다.
// 매장을 바꾸면 화면 안의 입력 중인 값이 섞이지 않도록 storeId 를 key 로 새로 그린다.

import { CouponsPage } from './Coupons'
import { CreditsPage } from './Credits'
import { Dashboard } from './Dashboard'
import { EventPage } from './Event'
import { Live } from './Live'
import { NetworkPage } from './Network'
import { PromoPage } from './Promo'
import { useStoreId } from './shared'

/** 성과 대시보드 — 시우 W17, 예원 Y6·Y8 */
export function AdminDashboard() {
  const storeId = useStoreId()
  return <Dashboard key={storeId} storeId={storeId} />
}

/** 실시간 참여 관리 — 시우 W14, 성빈 S3·S4, PoC 보완 P5 */
export function AdminLive() {
  const storeId = useStoreId()
  return <Live key={storeId} storeId={storeId} />
}

/** 이벤트 개설 + 테이블 QR — 시우 W12·W0, 예원 Y7, 대현 H1·H2, 초안 D1 */
export function AdminEvent() {
  const storeId = useStoreId()
  return <EventPage key={storeId} storeId={storeId} />
}

/** 쿠폰 관리 — 시우 W15, 초안 D7·D8·D9 */
export function AdminCoupons() {
  const storeId = useStoreId()
  return <CouponsPage key={storeId} storeId={storeId} />
}

/** 크레딧·주문 — 대현 H6·H8, PoC 보완 P7, 초안 D8, 예원 Y6 */
export function AdminCredits() {
  const storeId = useStoreId()
  return <CreditsPage key={storeId} storeId={storeId} />
}

/** 매장 홍보 — 시우 W13 */
export function AdminPromo() {
  const storeId = useStoreId()
  return <PromoPage key={storeId} storeId={storeId} />
}

/** 교차 송객 — 시우 W16, 예원 Y9, 초안 D6 */
export function AdminNetwork() {
  const storeId = useStoreId()
  return <NetworkPage key={storeId} storeId={storeId} />
}
