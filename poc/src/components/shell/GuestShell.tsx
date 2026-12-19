// 손님 앱 셸 (모바일 폭 컬럼). 매장 안(/s/:storeId/*)에서는 매장 헤더 + 하단 탭 + 입장 확인을 더한다.
// 수정사항(사용자): 채팅·쿠폰은 하단 탭이 아니라 상단 헤더에서 연다. 하단 탭은 트리·매장·내 테이블.

import { Armchair, Bell, MessageCircle, QrCode, Ticket, TreePine, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { IS_LIVE } from '../../app/mode'
import { useLive } from '../../store/live'
import { activeGroups, notisOf, unreadCount } from '../../domain/selectors'
import type { DB, GroupId, NotiKind } from '../../domain/types'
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

/** /s/:storeId/* — 테이블 QR 로 등록한 테이블만 들어올 수 있다 (초안 D1, 시우: 입장 후 화면) */
export function StoreShell() {
  const { storeId = '' } = useParams()
  const me = useMe()
  const store = useDB((st) => st.db.stores[storeId])
  const ready = useLive((l) => l.ready)
  // 이 폰이 기억하는 테이블이 있는데 데이터에서 사라졌거나 나간 경우 (테스트 데이터 지우기, 일행의 테이블 나가기)
  const lost = useDB((st) => !!st.me && !(st.db.groups[st.me]?.active ?? false))
  if (IS_LIVE && !ready) {
    return (
      <div className={s.gate} role="status">
        <p style={{ color: 'var(--ink-2)', textAlign: 'center' }}>매장에 연결하는 중이에요</p>
      </div>
    )
  }
  if (!store) {
    return (
      <div className={s.gate}>
        <Empty title="없는 매장이에요" action={<ButtonLink to="/">처음으로</ButtonLink>} />
      </div>
    )
  }
  if (!me || me.storeId !== storeId) return <EntryGate storeId={storeId} lost={lost} />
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

const CHAT_KINDS: NotiKind[] = ['chat-request', 'chat-accepted', 'join-pressed', 'matched']
const COUPON_KINDS: NotiKind[] = ['coupon']

function unreadOf(db: DB, groupId: GroupId, kinds: NotiKind[]): number {
  let n = 0
  for (const x of Object.values(db.notis)) if (x.groupId === groupId && !x.read && kinds.includes(x.kind)) n++
  return n
}

function StoreHeader({ storeId }: { storeId: string }) {
  const me = useMe()!
  const store = useDB((st) => st.db.stores[storeId])
  const unread = useDB((st) => unreadCount(st.db, me.id))
  const chats = useDB((st) => unreadOf(st.db, me.id, CHAT_KINDS))
  const coupons = useDB((st) => unreadOf(st.db, me.id, COUPON_KINDS))
  const [open, setOpen] = useState(false)
  return (
    <div className={s.storeHead}>
      <span className={s.storeName}>{store.name}</span>
      <TableTag no={me.tableNo} />
      <Link to={`/s/${storeId}/me`} aria-label={`크레딧 ${me.credits}개, 내역 보기`} style={{ textDecoration: 'none' }}>
        <CreditPill credits={me.credits} />
      </Link>
      <Link to={`/s/${storeId}/chats`} className={s.bell} aria-label={chats ? `채팅, 새 소식 ${chats}개` : '채팅'}>
        <MessageCircle size={22} />
        {chats > 0 && (
          <Pom tone="white" className={s.dot}>
            {chats}
          </Pom>
        )}
      </Link>
      <Link to={`/s/${storeId}/coupons`} className={s.bell} aria-label={coupons ? `쿠폰, 새 쿠폰 ${coupons}개` : '쿠폰'}>
        <Ticket size={22} />
        {coupons > 0 && (
          <Pom tone="white" className={s.dot}>
            {coupons}
          </Pom>
        )}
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
        <Empty title="아직 받은 알림이 없어요">다른 테이블이 채팅을 걸거나 우리 테이블을 지목한 쪽지가 오면 진동과 함께 여기 쌓여요.</Empty>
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
          <button className={`${s.toolBtn} ${s.toolBtnLight}`} style={{ marginTop: 12, justifySelf: 'start' }} onClick={() => actions.markAllRead(me.id)}>
            모두 읽음
          </button>
        </div>
      )}
    </Sheet>
  )
}

function TabBar({ storeId }: { storeId: string }) {
  const base = `/s/${storeId}`
  const tabs = [
    { to: `${base}/tree`, label: '트리', icon: <TreePine /> },
    { to: `${base}/floor`, label: '매장', icon: <Armchair /> },
    { to: `${base}/me`, label: '내 테이블', icon: <UserRound /> },
  ]
  return (
    <nav className={s.tabs} aria-label="매장 메뉴">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} className={s.tab}>
          {t.icon}
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}

/** 등록하지 않고 매장 화면으로 들어왔을 때. lost: 이 폰의 테이블 등록이 끝난 경우 */
function EntryGate({ storeId, lost }: { storeId: string; lost?: boolean }) {
  const store = useDB((st) => st.db.stores[storeId])
  const db = useDB((st) => st.db)
  const me = useMe()
  const used = useMemo(() => new Set(activeGroups(db, storeId).map((g) => g.tableNo)), [db, storeId])
  return (
    <div className={s.gate}>
      {lost && (
        <p className="patch" style={{ color: 'var(--ink)', fontWeight: 600 }}>
          이 폰의 테이블 등록이 끝났어요. 매장에서 계산 후 자리를 정리했거나, 같은 테이블 일행이 ‘테이블 나가기’를 눌렀을 수 있어요. 아직 매장에 있다면 테이블 QR을 다시 찍어 새로 등록하세요.
        </p>
      )}
      <h1>{store.name} 트리는 테이블 QR로 들어와요</h1>
      <p style={{ color: 'var(--ink-2)' }}>
        자리에 붙은 QR을 폰 카메라로 찍으면 등록하자마자 트리에 쪽지를 쓸 수 있어요. 같은 테이블 일행은 같은 QR을 찍으면 함께 쓸 수 있어요.{' '}
        <Mark items={['D1', 'H1']} />
      </p>
      {me && me.storeId !== storeId && (
        <p style={{ color: 'var(--berry-600)', fontWeight: 700 }}>
          지금 이 폰은 다른 매장 {me.tableNo}번 테이블로 들어와 있어요. 새 QR로 입장하면 내 테이블이 바뀌어요.
        </p>
      )}
      {IS_LIVE ? (
        <ButtonLink to={`/tables/${storeId}`} variant="berry" size="l" icon={<QrCode />}>
          테이블 QR 보기
        </ButtonLink>
      ) : (
        <>
          <p style={{ color: 'var(--ink-2)', fontSize: 14 }}>데모에서는 앉은 테이블 번호를 누르면 QR을 찍은 것과 같아요. 회색 테이블은 이미 참여 중이에요.</p>
          <div className={s.gateTables}>
            {store.tables.map((t) => (
              <Link key={t.no} to={`/qr/${storeId}/${t.no}`} className={`${s.gateTable} ${used.has(t.no) ? s.gateBusy : ''}`} aria-disabled={used.has(t.no)}>
                {t.no}번
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
