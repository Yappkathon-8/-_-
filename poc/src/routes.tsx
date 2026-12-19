// 라우트 표. 해시 라우터라 정적 호스팅·아티팩트에서도 그대로 동작한다.
// 기능 페이지는 features/<폴더>/index.tsx 의 이름 있는 export 를 지연 로딩한다(3D 번들 분리).

import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'
import { createHashRouter, Navigate, Outlet, useRouteError } from 'react-router-dom'
import { IS_DEMO } from './app/mode'
import { LiveStatus } from './components/shell/LiveStatus'
import { AdminShell } from './components/shell/AdminShell'
import { GuestShell, StoreShell } from './components/shell/GuestShell'
import { NotificationHost } from './components/shell/NotificationHost'
import { PocBar } from './components/shell/PocBar'
import { ButtonLink, Empty } from './components/ui'

function lazyNamed<M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M) {
  return lazy(async () => ({ default: (await load())[name] as ComponentType }))
}

const home = () => import('./features/home')
const map = () => import('./features/map')
const store = () => import('./features/store')
const entry = () => import('./features/entry')
const tree = () => import('./features/tree')
const floor = () => import('./features/floor')
const chat = () => import('./features/chat')
const coupons = () => import('./features/coupons')
const second = () => import('./features/second')
const profile = () => import('./features/profile')
const admin = () => import('./features/admin')
const screen = () => import('./features/screen')
const plan = () => import('./features/plan')

const P = {
  Home: lazyNamed(home, 'HomePage'),
  Map: lazyNamed(map, 'MapPage'),
  Store: lazyNamed(store, 'StorePage'),
  Tables: lazyNamed(store, 'TableQrPage'),
  Entry: lazyNamed(entry, 'EntryPage'),
  Tree: lazyNamed(tree, 'TreePage'),
  Floor: lazyNamed(floor, 'FloorPage'),
  ChatList: lazyNamed(chat, 'ChatListPage'),
  ChatRoom: lazyNamed(chat, 'ChatRoomPage'),
  Coupons: lazyNamed(coupons, 'CouponsPage'),
  Second: lazyNamed(second, 'SecondPage'),
  Profile: lazyNamed(profile, 'ProfilePage'),
  AdminDashboard: lazyNamed(admin, 'AdminDashboard'),
  AdminLive: lazyNamed(admin, 'AdminLive'),
  AdminEvent: lazyNamed(admin, 'AdminEvent'),
  AdminCoupons: lazyNamed(admin, 'AdminCoupons'),
  AdminCredits: lazyNamed(admin, 'AdminCredits'),
  AdminPromo: lazyNamed(admin, 'AdminPromo'),
  AdminNetwork: lazyNamed(admin, 'AdminNetwork'),
  Screen: lazyNamed(screen, 'ScreenPage'),
  Plan: lazyNamed(plan, 'PlanPage'),
  DemoGuide: lazyNamed(plan, 'DemoGuidePage'),
}

function Loading() {
  return (
    <div style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 240, color: 'var(--ink-3)' }} role="status">
      불러오는 중이에요
    </div>
  )
}

const page = (C: ComponentType): ReactNode => (
  <Suspense fallback={<Loading />}>
    <C />
  </Suspense>
)

function Root() {
  return (
    <>
      {/* 시연용 상단 바는 데모(/demo/)에서만. 제출용 라이브 화면에는 헤더가 없다 (대현·성빈 수정사항) */}
      {IS_DEMO && <PocBar />}
      <Outlet />
      <NotificationHost />
      <LiveStatus />
    </>
  )
}

function RouteError() {
  const err = useRouteError() as Error | undefined
  return (
    <div style={{ padding: 32 }}>
      <Empty title="화면을 그리다 문제가 생겼어요" action={<ButtonLink to="/">홈으로</ButtonLink>}>
        <code style={{ fontSize: 13 }}>{String(err?.message ?? err)}</code>
      </Empty>
    </div>
  )
}

function NotFound() {
  return <Empty title="없는 화면이에요" action={<ButtonLink to="/">홈으로</ButtonLink>} />
}

export const router = createHashRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      // 랜딩은 넓은 화면을 쓴다 (손님 앱의 폰 폭 컬럼 밖)
      { path: '/', element: page(P.Home) },
      {
        element: <GuestShell />,
        children: [
          { path: '/map', element: page(P.Map) },
          { path: '/store/:storeId', element: page(P.Store) },
          // 매장 테이블에 붙는 QR 모음 (행사장·심사용: 폰으로 찍거나 눌러서 입장)
          { path: '/tables/:storeId', element: page(P.Tables) },
          { path: '/qr/:storeId/:tableNo', element: page(P.Entry) },
          {
            path: '/s/:storeId',
            element: <StoreShell />,
            children: [
              { index: true, element: <Navigate to="tree" replace /> },
              { path: 'tree', element: page(P.Tree) },
              { path: 'floor', element: page(P.Floor) },
              { path: 'chats', element: page(P.ChatList) },
              { path: 'chat/:roomId', element: page(P.ChatRoom) },
              { path: 'coupons', element: page(P.Coupons) },
              { path: 'second/:matchId', element: page(P.Second) },
              { path: 'me', element: page(P.Profile) },
            ],
          },
        ],
      },
      {
        path: '/admin/:storeId',
        element: <AdminShell />,
        children: [
          { index: true, element: page(P.AdminDashboard) },
          { path: 'live', element: page(P.AdminLive) },
          { path: 'event', element: page(P.AdminEvent) },
          { path: 'coupons', element: page(P.AdminCoupons) },
          { path: 'credits', element: page(P.AdminCredits) },
          { path: 'promo', element: page(P.AdminPromo) },
          { path: 'network', element: page(P.AdminNetwork) },
        ],
      },
      // 기획 반영표·시연 가이드는 데모에서만 (라이브 첫 화면에서 뺀다)
      {
        path: '/plan',
        element: IS_DEMO ? <div className="light" style={{ minHeight: 'calc(100dvh - var(--bar-h))' }}>{page(P.Plan)}</div> : <Navigate to="/" replace />,
      },
      {
        path: '/guide',
        element: IS_DEMO ? <div className="light" style={{ minHeight: 'calc(100dvh - var(--bar-h))' }}>{page(P.DemoGuide)}</div> : <Navigate to="/" replace />,
      },
      { path: '*', element: <NotFound /> },
    ],
  },
  // 매장 TV 화면은 PoC 바 없이 전체 화면 (대현 H3)
  { path: '/screen/:storeId', element: page(P.Screen), errorElement: <RouteError /> },
])
