// 성과 대시보드 (시우 W17 + 예원 Y6·Y8 + 시우 W14). 숫자마다 쉬운 한 줄 설명을 붙인다.

import { ArrowDownLeft, ArrowUpRight, Heart, Radio } from 'lucide-react'
import { useMemo, useState } from 'react'
import { IS_LIVE } from '../../app/mode'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, cx, Empty, GenderBar } from '../../components/ui'
import { storeKpis, storeLive } from '../../domain/selectors'
import { ago, hm, pct, useNow, won } from '../../lib/time'
import { useDB } from '../../store/useDB'
import s from './admin.module.css'
import d from './dashboard.module.css'
import { ActivityIcon, EventStatus, PageHead, Panel, Ring, Yarn } from './shared'

const FEED_SHORT = 10
const FEED_LONG = 40

export function Dashboard({ storeId }: { storeId: string }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const k = useMemo(() => storeKpis(db, storeId), [db, storeId])
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])
  const events = useMemo(() => db.events.filter((e) => e.storeId === storeId), [db.events, storeId])
  const single = useDB((st) => Object.keys(st.db.stores).length <= 1)
  const chats = useMemo(() => {
    let rooms = 0
    for (const r of Object.values(db.rooms)) if (r.storeId === storeId) rooms++
    let spent = 0
    for (const x of db.txs) if (x.storeId === storeId && x.reason === 'chat') spent -= x.delta
    return { rooms, spent }
  }, [db.rooms, db.txs, storeId])
  const [more, setMore] = useState(false)
  const now = useNow(20_000)

  const visits = Math.max(1, k.tableVisitsToday)
  const matchedTables = Math.min(k.joinedToday, k.matchesToday * 2)
  const flowMax = Math.max(1, k.inflow, k.outflow)
  const net = k.inflow - k.outflow
  const avgOrder = k.creditOrders ? Math.round(k.creditOrderAmount / k.creditOrders) : 0
  const newOfTen = Math.round(k.newGuestRate * 10)
  const shown = events.slice(0, more ? FEED_LONG : FEED_SHORT)

  return (
    <div className={s.page}>
      <PageHead
        title="성과 대시보드"
        marks={['W17']}
        sub={`오늘 ${store.name} 트리 이벤트가 손님을 얼마나 이어줬는지 한눈에 봐요.`}
        aside={<EventStatus storeId={storeId} />}
      />

      <div className={d.top}>
        <section className={d.hero} aria-label="오늘 합석 매칭">
          <p className={d.heroLabel}>
            <span className={d.heroHeart} aria-hidden>
              <Heart />
            </span>
            오늘 합석 매칭
            <Mark items={['W14']} />
          </p>
          <p className={d.heroNum}>
            <span>{live.matchesToday}</span>
            <small>쌍</small>
          </p>
          <p className={d.heroSub}>두 테이블이 함께 합석하기를 누른 횟수예요.</p>
          <p className={d.heroTotal}>
            누적 <b className="num">{live.matchesTotal}</b>쌍
          </p>
        </section>

        <Panel title="참여 흐름" sub="오늘 온 테이블이 트리 참여를 거쳐 합석까지 이어진 흐름이에요.">
          <ol className={d.funnel}>
            <FunnelRow label="오늘 온 테이블" value={k.tableVisitsToday} ratio={1} color="var(--ink-3)" />
            <FunnelRow label="트리에 참여한 테이블" value={k.joinedToday} ratio={k.joinedToday / visits} color="var(--gold)" rate={{ label: '참여율', value: k.participationRate }} />
            <FunnelRow label="합석까지 간 테이블" value={matchedTables} ratio={matchedTables / visits} color="var(--berry)" rate={{ label: '매칭률', value: k.matchRate }} />
          </ol>
          <dl className={d.terms}>
            <div>
              <dt>참여율</dt>
              <dd>오늘 온 테이블 중 트리 이벤트에 들어온 비율이에요.</dd>
            </div>
            <div>
              <dt>매칭률</dt>
              <dd>참여한 테이블 중 합석까지 이어진 비율이에요.</dd>
            </div>
          </dl>
        </Panel>
      </div>

      <div className={d.kpis}>
        <article className={cx('patch', d.kpi)}>
          <div className={d.kpiHead}>
            <h3>쿠폰 사용률</h3>
          </div>
          <div className={d.kpiBody}>
            <div className={d.ringRow}>
              <Ring value={k.couponUseRate} size={92} color="var(--pine)">
                <span className={d.ringPct}>{pct(k.couponUseRate)}</span>
              </Ring>
              <p className={d.ringText}>
                발급 {k.couponsIssued}장 중
                <br />
                <b>{k.couponsUsed}장</b> 사용
              </p>
            </div>
          </div>
          <p className={d.kpiNote}>나간 쿠폰 중 손님이 실제로 매장에서 쓴 비율이에요.</p>
        </article>

        <article className={cx('patch', d.kpi)}>
          <div className={d.kpiHead}>
            <h3>2차 유입·유출</h3>
          </div>
          {single ? (
            <div className={d.kpiBody}>
              <p className={d.net}>아직 제휴 매장이 없어요</p>
              <p className={d.kpiNote}>근처 제휴 매장이 생기면 2차로 오간 팀이 여기에 보여요.</p>
            </div>
          ) : (
          <div className={d.kpiBody}>
            <div className={d.flowRow}>
              <span className={d.flowLabel}>
                <ArrowDownLeft aria-hidden />
                들어온 팀
              </span>
              <span className={d.flowNum}>{k.inflow}팀</span>
              <Yarn value={k.inflow / flowMax} color="var(--berry)" />
            </div>
            <div className={d.flowRow}>
              <span className={d.flowLabel}>
                <ArrowUpRight aria-hidden />
                나간 팀
              </span>
              <span className={d.flowNum}>{k.outflow}팀</span>
              <Yarn value={k.outflow / flowMax} color="var(--pine)" />
            </div>
            <p className={d.net}>{net > 0 ? `${net}팀 더 들어왔어요` : net < 0 ? `${-net}팀 더 나갔어요` : '들어온 팀과 나간 팀이 같아요'}</p>
          </div>
          )}
          <p className={d.kpiNote}>근처 제휴 매장과 2차 손님을 주고받은 팀 수예요.</p>
        </article>

        <article className={cx('patch', d.kpi)}>
          <div className={d.kpiHead}>
            <h3>크레딧 주문</h3>
            <Mark items={['Y6']} />
          </div>
          <div className={d.kpiBody}>
            <p className={s.big}>
              {k.creditOrders}
              <small>건</small>
            </p>
            <p className={d.money}>
              <b>{won(k.creditOrderAmount)}</b>
              <span>한 건에 평균 {won(avgOrder)}</span>
            </p>
          </div>
          <p className={d.kpiNote}>크레딧을 준 주문이에요. 채팅 크레딧이 모자란 소인원 테이블도 한 번 더 주문하게 돼요.</p>
        </article>

        {IS_LIVE ? (
          // 라이브는 신규 손님 비율(시드 값)이 없어서 실제 기록인 채팅 수를 보여준다
          <article className={cx('patch', d.kpi)}>
            <div className={d.kpiHead}>
              <h3>오늘 건 채팅</h3>
            </div>
            <div className={d.kpiBody}>
              <p className={s.big}>
                {chats.rooms}
                <small>번</small>
              </p>
              <p className={d.money}>
                <span>크레딧 {chats.spent}개를 썼어요</span>
              </p>
            </div>
            <p className={d.kpiNote}>테이블끼리 채팅을 건 횟수예요. 채팅을 걸 때 쓴 크레딧도 함께 세요.</p>
          </article>
        ) : (
          <article className={cx('patch', d.kpi)}>
            <div className={d.kpiHead}>
              <h3>신규 손님</h3>
              <Mark items={['Y8']} />
            </div>
            <div className={d.kpiBody}>
              <p className={s.big}>{pct(k.newGuestRate)}</p>
              <Yarn value={k.newGuestRate} color="var(--berry)" label={`손님 10명 중 ${newOfTen}명이 처음 왔어요`} />
              <p className={d.money}>
                <span>손님 10명 중 {newOfTen}명이 처음 왔어요</span>
              </p>
            </div>
            <p className={d.kpiNote}>이벤트를 보고 우리 매장에 처음 온 손님 비율이에요.</p>
          </article>
        )}
      </div>

      <div className={d.bottom}>
        <Panel title="최근 활동" sub="이 매장에서 방금 일어난 일이에요. 새 소식이 위에 쌓여요.">
          {events.length === 0 ? (
            <Empty title="아직 활동이 없어요">이벤트를 열고 테이블 QR을 붙이면 손님 활동이 여기 쌓여요.</Empty>
          ) : (
            <>
              <ol className={d.feed}>
                {shown.map((e) => (
                  <li key={e.id} className={cx(d.feedItem, e.kind === 'match' && d.feedMatch)}>
                    <ActivityIcon kind={e.kind} />
                    <p className={d.feedText}>{e.text}</p>
                    <time className={d.feedTime} dateTime={new Date(e.at).toISOString()}>
                      {hm(e.at)}
                      <small>{ago(e.at, now)}</small>
                    </time>
                  </li>
                ))}
              </ol>
              {events.length > FEED_SHORT && (
                <Button variant="ghost" className={d.more} onClick={() => setMore((v) => !v)}>
                  {more ? '접기' : '활동 더 보기'}
                </Button>
              )}
            </>
          )}
        </Panel>

        <Panel
          title="지금 매장"
          marks={['W14']}
          actions={
            <ButtonLink to={`/admin/${storeId}/live`} variant="snow" icon={<Radio />}>
              실시간 참여 보기
            </ButtonLink>
          }
        >
          <div className={d.now}>
            <div className={d.nowItem}>
              <b>
                {live.soloGroups}
                <small className={s.hint}> / {store.tables.length}</small>
              </b>
              <span>참여 중인 테이블</span>
            </div>
            <div className={d.nowItem}>
              <b>{live.people}</b>
              <span>지금 인원</span>
            </div>
            <div className={d.nowItem}>
              <b>{live.openChats}</b>
              <span>열린 채팅</span>
            </div>
            <div className={d.nowItem}>
              <b>{live.notes}</b>
              <span>트리에 걸린 쪽지</span>
            </div>
          </div>
          <GenderBar male={live.male} female={live.female} />
        </Panel>
      </div>
    </div>
  )
}

function FunnelRow({ label, value, ratio, color, rate }: { label: string; value: number; ratio: number; color: string; rate?: { label: string; value: number } }) {
  return (
    <li className={d.fRow}>
      <div className={d.fTop}>
        <span className={d.fLabel}>{label}</span>
        <span className={d.fValue}>
          {value}
          <small>테이블</small>
        </span>
      </div>
      <div className={d.fBar}>
        <Yarn value={ratio} color={color} />
        {rate ? (
          <span className={d.rate}>
            {rate.label} <b>{pct(rate.value)}</b>
          </span>
        ) : (
          <span aria-hidden />
        )}
      </div>
    </li>
  )
}
