// 교차 송객 (시우 W16: 제휴 매장 간 2차 방문 고객 유치, 예원 Y9: 주변 제휴 매장과의 고객 연계,
// 초안 D6: 매칭된 두 사람이 2차 가게를 고르면 그 가게 웰컴 쿠폰 발급).

import { ArrowDownLeft, ArrowUpRight, CircleAlert, ExternalLink, Network as NetworkIcon, Repeat, Ticket as TicketIcon } from 'lucide-react'
import { useId, useMemo } from 'react'
import { DEMO_HOME_STORE_ID, IS_LIVE, modeUrl } from '../../app/mode'
import { ButtonLink, cx, Empty, Pill, Ticket } from '../../components/ui'
import { storeKpis, walkMeters, walkMinutes } from '../../domain/selectors'
import type { Coupon, Store } from '../../domain/types'
import { ago, hm, useNow } from '../../lib/time'
import { useDB } from '../../store/useDB'
import s from './admin.module.css'
import n from './network.module.css'
import { EventStatus, IconPom, PageHead, Panel } from './shared'

interface Partner {
  store: Store
  meters: number
  minutes: number
  /** 그 매장에서 매칭된 뒤 2차로 우리 가게에 온 팀 */
  came: number
  /** 우리 가게에서 매칭된 뒤 2차로 그 매장에 간 팀 */
  went: number
}

export function NetworkPage({ storeId }: { storeId: string }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const k = useMemo(() => storeKpis(db, storeId), [db, storeId])
  const partners = useMemo<Partner[]>(() => {
    const matches = Object.values(db.matches)
    return Object.values(db.stores)
      .filter((x) => x.id !== storeId)
      .map((x) => {
        const meters = walkMeters(store, x)
        return {
          store: x,
          meters,
          minutes: walkMinutes(meters),
          came: matches.filter((m) => m.storeId === x.id && m.second?.storeId === storeId).length,
          went: matches.filter((m) => m.storeId === storeId && m.second?.storeId === x.id).length,
        }
      })
      .sort((a, b) => a.meters - b.meters)
  }, [db.matches, db.stores, store, storeId])
  const moves = useMemo(
    () =>
      Object.values(db.matches)
        .filter((m) => m.second && (m.second.storeId === storeId || m.storeId === storeId))
        .sort((a, b) => (b.second?.at ?? 0) - (a.second?.at ?? 0))
        .slice(0, 8),
    [db.matches, storeId],
  )
  const now = useNow(20_000)

  // 제휴 매장이 이 매장 하나뿐이면(라이브 얍식당) 빈 지도·0팀 표 대신 안내를 보여준다
  if (partners.length === 0) {
    return (
      <div className={s.page}>
        <PageHead
          title="교차 송객"
          marks={['W16']}
          sub="근처 제휴 매장과 2차 손님을 주고받은 흐름이에요. 매칭된 손님이 2차 가게를 고르면 그 가게로 이어져요."
          aside={<EventStatus storeId={storeId} />}
        />
        <Panel>
          <Empty
            title="아직 함께하는 제휴 매장이 없어요"
            icon={
              <span className={n.emptyIcon} aria-hidden>
                <NetworkIcon />
              </span>
            }
            action={
              IS_LIVE ? (
                <a className={n.demoLink} href={modeUrl('demo', `#/admin/${DEMO_HOME_STORE_ID}/network`)} target="_blank" rel="noopener noreferrer">
                  데모에서 교차 송객 보기
                  <ExternalLink aria-hidden />
                  <span className="sr-only">(새 창)</span>
                </a>
              ) : undefined
            }
          >
            <p className={n.emptyText}>
              교차 송객은 근처 제휴 매장끼리 2차 손님을 주고받는 기능이에요. 지금은 {store.name} 한 곳만 운영 중이라 보여줄 흐름이 없어요. 제휴 매장이
              생기면 2차로 오간 팀과 웰컴 쿠폰이 여기에 모여요.
            </p>
          </Empty>
        </Panel>
      </div>
    )
  }

  const net = k.inflow - k.outflow
  const tpl = store.coupons.welcome
  const preview: Coupon = {
    id: 'preview-welcome',
    code: 'MRY-XMS',
    kind: 'welcome',
    storeId,
    originStoreId: storeId,
    groupId: '',
    matchId: '',
    title: tpl.title,
    benefit: tpl.benefit,
    issuedAt: now,
    expiresAt: now + tpl.validMinutes * 60_000,
  }

  return (
    <div className={s.page}>
      <PageHead
        title="교차 송객"
        marks={['W16']}
        sub="근처 제휴 매장과 2차 손님을 주고받은 흐름이에요. 매칭된 손님이 2차 가게를 고르면 그 가게로 이어져요."
        aside={<EventStatus storeId={storeId} />}
      />

      <section className={cx('patch', n.sumStrip)} aria-label="2차 유입과 유출">
        <div className={n.sumItem}>
          <p className={n.sumLabel}>
            <ArrowDownLeft className={n.inIcon} aria-hidden />
            들어온 2차 손님
          </p>
          <p className={s.big}>
            {k.inflow}
            <small>팀</small>
          </p>
          <p className={s.hint}>근처 매장에서 매칭된 손님이 2차로 우리 가게를 골랐어요.</p>
        </div>
        <div className={n.sumItem}>
          <p className={n.sumLabel}>
            <ArrowUpRight className={n.outIcon} aria-hidden />
            나간 2차 손님
          </p>
          <p className={s.big}>
            {k.outflow}
            <small>팀</small>
          </p>
          <p className={s.hint}>여기서 매칭된 손님이 2차로 다른 제휴 매장에 갔어요.</p>
        </div>
        <div className={n.sumItem}>
          <p className={n.sumLabel}>
            <Repeat aria-hidden />
            주고받은 결과
          </p>
          <p className={s.big}>
            {net > 0 ? `+${net}` : net}
            <small>팀</small>
          </p>
          <p className={s.hint}>
            {net > 0 ? '들어온 팀이 더 많아요.' : net < 0 ? '나간 팀이 더 많아요. 웰컴 쿠폰 혜택을 키워보세요.' : '들어온 팀과 나간 팀이 같아요.'}
          </p>
        </div>
      </section>

      <div className={n.mid}>
        <Panel title="근처 제휴 매장 지도" marks={['Y9']} sub="우리 가게와 근처 제휴 매장, 걸어서 걸리는 시간이에요. 2차로 오간 팀이 많을수록 털실이 굵어져요.">
          <NetworkMap home={store} partners={partners} />
          <div className={n.mapLegend}>
            <span>
              <i className={n.lgIn} aria-hidden />
              우리 가게로 온 2차
            </span>
            <span>
              <i className={n.lgOut} aria-hidden />
              다른 가게로 간 2차
            </span>
            <span>
              <i className={n.lgLink} aria-hidden />
              제휴 연결
            </span>
          </div>
        </Panel>

        <Panel title="우리 가게 웰컴 쿠폰" marks={['D6']}>
          <p className={n.explain}>매칭된 손님이 2차로 이 가게를 고르면 웰컴 쿠폰이 나가요.</p>
          <p className={s.muted}>매칭된 두 테이블 중 한 테이블이 고르면 두 테이블 모두 받아요. 손님의 AI 2차 추천 카드에도 이 혜택이 함께 보여요.</p>
          <div style={tpl.enabled ? undefined : { opacity: 0.55, filter: 'grayscale(0.5)' }}>
            <Ticket coupon={preview} storeName={store.name} notch="var(--surface)" />
          </div>
          {!tpl.enabled && (
            <p className={s.warn}>
              <CircleAlert aria-hidden />
              웰컴 쿠폰이 꺼져 있어서 2차 손님에게 쿠폰이 나가지 않아요.
            </p>
          )}
          <ButtonLink to={`/admin/${storeId}/coupons`} variant="snow" icon={<TicketIcon />}>
            쿠폰 혜택 바꾸기
          </ButtonLink>
        </Panel>
      </div>

      <Panel
        title="제휴 매장"
        sub={`가까운 순서예요. 표의 숫자는 새로 생긴 2차 이동이고, 오늘 앞서 집계된 유입 ${store.base.inflow}팀과 유출 ${store.base.outflow}팀은 매장별로 나누지 않고 위 합계에만 들어 있어요.`}
      >
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>매장</th>
                <th className={s.r}>걸어서</th>
                <th className={s.r}>우리 가게로 온 2차</th>
                <th className={s.r}>그 가게로 간 2차</th>
                <th>우리 손님이 그 가게에서 받는 쿠폰</th>
                <th>이벤트</th>
              </tr>
            </thead>
            <tbody>
              {partners.map((x) => (
                <tr key={x.store.id}>
                  <td className={n.storeCell}>
                    <b>{x.store.name}</b>
                    <small>
                      {x.store.category}, {x.store.area}
                    </small>
                  </td>
                  <td className={s.r}>
                    {x.minutes}분
                    <span className={s.hint} style={{ display: 'block' }}>
                      {x.meters}m
                    </span>
                  </td>
                  <td className={s.r}>
                    <span className={x.came ? n.flowNum : n.flowZero}>{x.came}팀</span>
                  </td>
                  <td className={s.r}>
                    <span className={x.went ? n.flowNum : n.flowZero}>{x.went}팀</span>
                  </td>
                  <td>{x.store.coupons.welcome.enabled ? x.store.coupons.welcome.benefit : <span className={n.offText}>쿠폰을 쉬고 있어요</span>}</td>
                  <td>
                    <Pill className={x.store.event.active ? n.open : n.closed}>{x.store.event.active ? '열림' : '닫힘'}</Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="최근 2차 이동" sub="합석한 손님이 2차 가게를 고른 기록이에요.">
        {moves.length === 0 ? (
          <Empty title="아직 2차로 오간 팀이 없어요">손님이 합석한 뒤 2차 가게를 고르면 여기에 보여요.</Empty>
        ) : (
          <ol className={n.moves}>
            {moves.map((m) => {
              const incoming = m.second?.storeId === storeId
              const origin = db.stores[m.storeId]
              const dest = m.second ? db.stores[m.second.storeId] : undefined
              const ta = db.groups[m.a]?.tableNo
              const tb = db.groups[m.b]?.tableNo
              const at = m.second?.at ?? m.at
              return (
                <li key={m.id} className={n.move}>
                  <IconPom icon={incoming ? ArrowDownLeft : ArrowUpRight} tone={incoming ? 'berry' : 'pine'} label={incoming ? '들어옴' : '나감'} />
                  <p className={n.moveText}>
                    {incoming
                      ? `${origin?.name ?? '다른 매장'}에서 매칭된 두 테이블이 2차로 오고 있어요`
                      : `${ta ?? '?'}번 테이블과 ${tb ?? '?'}번 테이블이 2차로 ${dest?.name ?? '다른 매장'}에 갔어요`}
                  </p>
                  <span className={n.moveTime}>
                    {hm(at)} <span className={s.hint}>{ago(at, now)}</span>
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </Panel>
    </div>
  )
}

// ───────── 털실 상권 지도 (일러스트 지도 좌표 그대로) ─────────

type Pt = { x: number; y: number }

const toward = (p: Pt, q: Pt, r: number): Pt => {
  const dx = q.x - p.x
  const dy = q.y - p.y
  const l = Math.hypot(dx, dy) || 1
  return { x: p.x + (dx / l) * r, y: p.y + (dy / l) * r }
}

const qPoint = (a: Pt, c: Pt, b: Pt, t: number): Pt => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
})

/** from → to 로 휘어지는 털실. 양 끝은 동그라미 가장자리에서 멈춘다. */
function arc(from: Pt, to: Pt, bend: number, rFrom: number, rTo: number) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const len = Math.hypot(dx, dy) || 1
  const c = { x: (from.x + to.x) / 2 + (-dy / len) * len * bend, y: (from.y + to.y) / 2 + (dx / len) * len * bend }
  const a = toward(from, c, rFrom)
  const b = toward(to, c, rTo)
  const f = (v: number) => v.toFixed(1)
  return { d: `M${f(a.x)} ${f(a.y)} Q${f(c.x)} ${f(c.y)} ${f(b.x)} ${f(b.y)}`, a, c, b }
}

const R_HOME = 38
const R_PARTNER = 24

function NetworkMap({ home, partners }: { home: Store; partners: Partner[] }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const xs = [home.map.x, ...partners.map((p) => p.store.map.x)]
  const ys = [home.map.y, ...partners.map((p) => p.store.map.y)]
  const pad = 100
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  const w = Math.max(...xs) - Math.min(...xs) + pad * 2
  const h = Math.max(...ys) - Math.min(...ys) + pad * 2 + 20
  const H = home.map

  return (
    <svg className={n.map} viewBox={`${minX} ${minY} ${w} ${h}`} role="img" aria-label={`${home.name}과 근처 제휴 매장 ${partners.length}곳을 이은 지도`}>
      <defs>
        <pattern id={`dots${uid}`} width="34" height="34" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="2.6" fill="#fff" opacity=".9" />
          <circle cx="23" cy="22" r="1.8" fill="#fff" opacity=".6" />
        </pattern>
        <marker id={`in${uid}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="18" markerHeight="18" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M1.5 1.5 L8.5 5 L1.5 8.5 Z" fill="#d63447" stroke="#d63447" strokeWidth="1.5" strokeLinejoin="round" />
        </marker>
        <marker id={`out${uid}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="18" markerHeight="18" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M1.5 1.5 L8.5 5 L1.5 8.5 Z" fill="#2e7a57" stroke="#2e7a57" strokeWidth="1.5" strokeLinejoin="round" />
        </marker>
      </defs>
      <rect x={minX} y={minY} width={w} height={h} rx="34" fill="#fce9e1" />
      <rect x={minX} y={minY} width={w} height={h} rx="34" fill={`url(#dots${uid})`} />

      {/* 털실 */}
      {partners.map((p) => {
        const P = p.store.map
        const base = arc(P, H, 0.04, R_PARTNER + 6, R_HOME + 8)
        const label = qPoint(base.a, base.c, base.b, 0.5)
        const text = `걸어서 ${p.minutes}분`
        const tw = text.length * 15 + 18
        const inArc = p.came > 0 ? arc(P, H, 0.18, R_PARTNER + 6, R_HOME + 10) : undefined
        const outArc = p.went > 0 ? arc(H, P, 0.18, R_HOME + 6, R_PARTNER + 10) : undefined
        return (
          <g key={p.store.id}>
            <path d={base.d} fill="none" stroke="#d9b48a" strokeWidth="4" strokeLinecap="round" strokeDasharray="0.1 10" />
            {inArc && (
              <path d={inArc.d} fill="none" stroke="#d63447" strokeWidth={3 + Math.min(7, p.came * 2)} strokeLinecap="round" markerEnd={`url(#in${uid})`} />
            )}
            {outArc && (
              <path d={outArc.d} fill="none" stroke="#2e7a57" strokeWidth={3 + Math.min(7, p.went * 2)} strokeLinecap="round" markerEnd={`url(#out${uid})`} />
            )}
            <rect x={label.x - tw / 2} y={label.y - 14} width={tw} height={28} rx={14} fill="#fff" opacity=".92" />
            <text x={label.x} y={label.y + 5.5} textAnchor="middle" className={n.mapWalk}>
              {text}
            </text>
          </g>
        )
      })}

      {/* 제휴 매장 */}
      {partners.map((p) => {
        const P = p.store.map
        const color = p.store.event.active ? '#2e7a57' : '#a5806f'
        return (
          <g key={p.store.id} opacity={p.store.event.active ? 1 : 0.6}>
            <circle cx={P.x} cy={P.y} r={R_PARTNER} fill="#fff" stroke={color} strokeWidth="5" />
            <circle cx={P.x} cy={P.y} r="7.5" fill={color} />
            <text x={P.x} y={P.y + R_PARTNER + 28} textAnchor="middle" className={n.mapName}>
              {p.store.name}
            </text>
          </g>
        )
      })}

      {/* 우리 가게 (폼폼) */}
      <g>
        <circle cx={H.x} cy={H.y} r={R_HOME + 6} fill="#fff" />
        <circle cx={H.x} cy={H.y} r={R_HOME} fill="#d63447" />
        <path
          transform={`translate(${H.x} ${H.y + 1}) scale(1.5)`}
          d="M0 8.5C-11 1-13.5-7.5-6.8-10.6-3-12.2 0-9.6 0-6.6 0-9.6 3-12.2 6.8-10.6 13.5-7.5 11 1 0 8.5Z"
          fill="#fff"
        />
        <text x={H.x} y={H.y + R_HOME + 34} textAnchor="middle" className={cx(n.mapName, n.mapHome)}>
          {home.name}
        </text>
      </g>
    </svg>
  )
}
