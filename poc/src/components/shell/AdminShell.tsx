// 사장님 관리자 셸 (B2B). 왼쪽 파인 사이드바 + 밝은 본문.

import { BarChart3, Coins, Megaphone, MonitorPlay, Network, QrCode, Radio, Ticket } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { storesSorted } from '../../domain/selectors'
import { useDB } from '../../store/useDB'
import { Empty } from '../ui'
import s from './shell.module.css'

export function AdminShell() {
  const { storeId = '' } = useParams()
  const store = useDB((st) => st.db.stores[storeId])
  const db = useDB((st) => st.db)
  const nav = useNavigate()
  const loc = useLocation()
  const base = `/admin/${storeId}`
  const links = [
    { to: base, label: '성과 대시보드', icon: <BarChart3 />, end: true },
    { to: `${base}/live`, label: '실시간 참여', icon: <Radio /> },
    { to: `${base}/event`, label: '이벤트·QR 발급', icon: <QrCode /> },
    { to: `${base}/coupons`, label: '쿠폰 관리', icon: <Ticket /> },
    { to: `${base}/credits`, label: '크레딧·주문', icon: <Coins /> },
    { to: `${base}/promo`, label: '매장 홍보', icon: <Megaphone /> },
    { to: `${base}/network`, label: '교차 송객', icon: <Network /> },
    { to: `/screen/${storeId}`, label: '매장 스크린 띄우기', icon: <MonitorPlay /> },
  ]
  return (
    <div className={s.admin}>
      <aside className={s.side}>
        <div>
          <p className={s.sideTitle}>사장님 관리자</p>
          <p className={s.sideSub}>제휴 매장용 화면이에요</p>
        </div>
        <select
          className={s.storeSelect}
          aria-label="매장 선택"
          value={storeId}
          onChange={(e) => nav(loc.pathname.replace(`/admin/${storeId}`, `/admin/${e.target.value}`))}
        >
          {storesSorted(db).map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <nav className={s.sideNav} aria-label="관리자 메뉴">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={s.sideLink}>
              {l.icon}
              {l.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className={`${s.content} light`}>{store ? <Outlet /> : <Empty title="없는 매장이에요" />}</div>
    </div>
  )
}
