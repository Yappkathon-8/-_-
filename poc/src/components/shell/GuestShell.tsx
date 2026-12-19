// 손님 앱 셸 (모바일 폭 컬럼). 매장 안(/s/:storeId/*)에서는 매장 헤더 + 하단 탭 + 입장 확인을 더한다.

import { Armchair, Bell, MessageCircle, Ticket, TreePine, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { activeGroups, notisOf, pendingIncoming, unreadCount } from '../../domain/selectors'
import { ago } from '../../lib/time'
import { actions, useDB, useMe } from '../../store/useDB'
import { Mark } from '../mark/Mark'
import { ButtonLink, CreditPill, Empty, Pom, Sheet, TableTag } from '../ui'
import { NotiIcon, notiLink } from './NotificationHost'
import s from './shell.module.css'

export function GuestShell() {
  return (
    <div className={s.guest}>
      <div className={s.phone}>
        <Outlet />
      </div>
    </div>
  )
}

/** /s/:storeId/* — 입장한 테이블만 들어올 수 있다 (초안 D1: QR 진입) */
export function StoreShell() {
  const { storeId = '' } = useParams()
  const me = useMe()
  const store = useDB((st) => st.db.stores[storeId])
  if (!store) {
    return (
      <div className={s.gate}>
        <Empty title="없는 매장이에요" action={<ButtonLink to="/map">지도에서 매장 찾기</ButtonLink>} />
      </div>
    )
  }
  if (!me || me.storeId !== storeId) return <EntryGate storeId={storeId} />
  return (
    <>
      <StoreHeader storeId={storeId} />
      <div className={s.headSpacer} aria-hidden />
      <main className={s.main}>
        <Outlet />
      </main>
      <TabBar storeId={storeId} />
    </>
  )
}

function StoreHeader({ storeId }: { storeId: string }) {
  const me = useMe()!
  const store = useDB((st) => st.db.stores[storeId])
  const unread = useDB((st) => unreadCount(st.db, me.id))
  const [open, setOpen] = useState(false)
  return (
    <div className={s.storeHead}>
      <Link to={`/store/${storeId}`} className={s.storeName}>
        {store.name}
      </Link>
      <TableTag no={me.tableNo} />
      <Link to={`/s/${storeId}/me`} aria-label="크레딧 내역 보기" style={{ textDecoration: 'none' }}>
        <CreditPill credits={me.credits} />
      </Link>
      <button className={s.bell} aria-label={`알림 ${unread}개`} onClick={() => setOpen(true)}>
        <Bell size={22} />
        {unread > 0 && (
          <Pom tone="white" className={s.dot}>
            {unread}
          </Pom>
        )}
      </button>
      <NotificationCenter open={open} onClose={() => setOpen(false)} storeId={storeId} />
    </div>
  )
}

/** 알림 센터 (PoC 보완 P6) */
function NotificationCenter({ open, onClose, storeId }: { open: boolean; onClose: () => void; storeId: string }) {
  const me = useMe()!
  const db = useDB((st) => st.db)
  const list = useMemo(() => notisOf(db, me.id), [db, me.id])
  const nav = useNavigate()
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          알림 <Mark items={['P6', 'S12']} />
        </>
      }
    >
      {list.length === 0 ? (
        <Empty title="아직 받은 알림이 없어요">채팅 신청이나 우리 테이블을 지목한 쪽지가 오면 진동과 함께 여기 쌓여요.</Empty>
      ) : (
        <div className={s.notiList}>
          {list.map((n) => (
            <button
              key={n.id}
              className={`${s.noti} ${n.read ? s.notiRead : ''}`}
              onClick={() => {
                actions.markRead(n.id)
                onClose()
                nav(notiLink(n, storeId))
              }}
            >
              <span className={s.notiDot} />
              <span style={{ display: 'grid', gap: 2 }}>
                <span className={s.notiTitle} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <NotiIcon kind={n.kind} />
                  {n.title}
                </span>
                {n.body && <span className={s.notiBody}>{n.body}</span>}
                <span className={s.notiTime}>{ago(n.at)}</span>
              </span>
            </button>
          ))}
          <button
            className={`${s.toolBtn} ${s.toolBtnLight}`}
            style={{ marginTop: 12, justifySelf: 'start' }}
            onClick={() => actions.markAllRead(me.id)}
          >
            모두 읽음
          </button>
        </div>
      )}
    </Sheet>
  )
}

function TabBar({ storeId }: { storeId: string }) {
  const me = useMe()!
  const pending = useDB((st) => pendingIncoming(st.db, me.id).length)
  const base = `/s/${storeId}`
  const tabs = [
    { to: `${base}/tree`, label: '트리', icon: <TreePine /> },
    { to: `${base}/floor`, label: '매장', icon: <Armchair /> },
    { to: `${base}/chats`, label: '채팅', icon: <MessageCircle />, badge: pending },
    { to: `${base}/coupons`, label: '쿠폰', icon: <Ticket /> },
    { to: `${base}/me`, label: '내 테이블', icon: <UserRound /> },
  ]
  return (
    <nav className={s.tabs} aria-label="매장 메뉴">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} className={s.tab}>
          {t.icon}
          {t.label}
          {!!t.badge && (
            <Pom className={s.tabDot} label={`대기 ${t.badge}건`}>
              {t.badge}
            </Pom>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

/** 입장 전: 테이블 QR 시뮬레이터 */
function EntryGate({ storeId }: { storeId: string }) {
  const store = useDB((st) => st.db.stores[storeId])
  const db = useDB((st) => st.db)
  const me = useMe()
  const used = useMemo(() => new Set(activeGroups(db, storeId).map((g) => g.tableNo)), [db, storeId])
  return (
    <div className={s.gate}>
      <h1>{store.name} 트리에 들어가려면 테이블 QR을 찍어주세요</h1>
      <p style={{ color: 'var(--ink-2)' }}>
        PoC에서는 아래에서 앉은 테이블 번호를 누르면 QR을 찍은 것과 같아요. 회색 테이블은 이미 참여 중이에요. <Mark items={['D1', 'H1']} />
      </p>
      {me && me.storeId !== storeId && (
        <p style={{ color: 'var(--berry-600)', fontWeight: 700 }}>
          지금 이 창은 다른 매장 {me.tableNo}번 테이블로 입장해 있어요. 새 테이블로 입장하면 이 창의 내 테이블이 바뀌어요.
        </p>
      )}
      <div className={s.gateTables}>
        {store.tables.map((t) => (
          <Link key={t.no} to={`/qr/${storeId}/${t.no}`} className={`${s.gateTable} ${used.has(t.no) ? s.gateBusy : ''}`} aria-disabled={used.has(t.no)}>
            {t.no}번
          </Link>
        ))}
      </div>
    </div>
  )
}
