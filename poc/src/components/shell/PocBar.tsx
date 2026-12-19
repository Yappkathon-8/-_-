// 상단 PoC 바 (PoC 보완 P1) — 손님 앱 / 사장님 관리자 / 매장 스크린 / 기획 반영표 / 시연 가이드 전환,
// 기획자 마커 켜기·끄기, 데모 컨트롤.

import { BookOpenCheck, Clapperboard, MonitorPlay, Smartphone, Store as StoreIcon, Tag, Wand2 } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { DEMO_STORE_ID } from '../../data/seed'
import { setMarkers, useDB, useMarkers, useMe } from '../../store/useDB'
import { DemoPanel } from './DemoPanel'
import s from './shell.module.css'

export function PocBar() {
  const markers = useMarkers()
  const me = useMe()
  const storeName = useDB((st) => (me ? st.db.stores[me.storeId]?.name : undefined))
  const [demo, setDemo] = useState(false)
  const loc = useLocation()
  const adminStore = loc.pathname.match(/^\/(?:admin|screen)\/([^/]+)/)?.[1] ?? me?.storeId ?? DEMO_STORE_ID
  const guestActive = !/^\/(admin|screen|plan|demo)/.test(loc.pathname)

  return (
    <header className={s.bar}>
      <Link to="/" className={s.brand} aria-label="테이블 트리 홈">
        <span className={s.brandName}>테이블 트리</span>
        <span className={s.poc}>PoC</span>
      </Link>
      <nav className={s.nav} aria-label="PoC 화면 전환">
        <NavLink to={me ? `/s/${me.storeId}/tree` : '/'} className={s.navLink} aria-current={guestActive ? 'page' : undefined}>
          <Smartphone />
          <span className={s.navText}>손님 앱</span>
        </NavLink>
        <NavLink to={`/admin/${adminStore}`} className={s.navLink}>
          <StoreIcon />
          <span className={s.navText}>사장님 관리자</span>
        </NavLink>
        <NavLink to={`/screen/${adminStore}`} className={s.navLink}>
          <MonitorPlay />
          <span className={s.navText}>매장 스크린</span>
        </NavLink>
        <NavLink to="/plan" className={s.navLink}>
          <BookOpenCheck />
          <span className={s.navText}>기획 반영표</span>
        </NavLink>
        <NavLink to="/guide" className={s.navLink}>
          <Clapperboard />
          <span className={s.navText}>시연 가이드</span>
        </NavLink>
      </nav>
      <div className={s.tools}>
        <span className={s.whoami}>{me && storeName ? `${storeName} ${me.tableNo}번 테이블` : '입장 전'}</span>
        <button className={s.toolBtn} aria-pressed={markers} onClick={() => setMarkers(!markers)} title="누구의 기획인지 보여주는 마커">
          <Tag />
          <span className={s.toolText}>기획자 마커</span>
        </button>
        <button className={s.toolBtn} onClick={() => setDemo(true)}>
          <Wand2 />
          <span className={s.toolText}>데모</span>
        </button>
      </div>
      <DemoPanel open={demo} onClose={() => setDemo(false)} />
    </header>
  )
}
