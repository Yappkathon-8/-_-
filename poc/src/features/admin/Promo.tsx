// 매장 홍보 (시우 W13: 솔로 밀도 지도 안 매장 정보, 매칭 실적, 프로모션 노출).
// 문구를 고치면 지도 핀 카드와 매장 상세에 어떻게 보이는지 바로 미리 본다.
// 지도·매장 정보는 결정 5대로 솔로 그룹 수 + 오늘 매칭 수 + 남녀 성비만 보여주고, 빈자리는 보여주지 않는다.

import { Heart, MapPin, Megaphone, RotateCcw, Smartphone } from 'lucide-react'
import { useId, useMemo, useState, type FormEvent } from 'react'
import { Button, cx, Field, Fur, GenderBar, inputClass, Pill } from '../../components/ui'
import { storeKpis, storeLive, type StoreLive } from '../../domain/selectors'
import type { Store } from '../../domain/types'
import { pct } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './admin.module.css'
import p from './promo.module.css'
import { EventStatus, PageHead, Panel } from './shared'

const PROMO_MAX = 60

export function PromoPage({ storeId }: { storeId: string }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])
  const k = useMemo(() => storeKpis(db, storeId), [db, storeId])
  const [draft, setDraft] = useState(store.promo)
  const textId = useId()
  const clean = draft.trim()
  const dirty = clean !== store.promo

  const ideas = useMemo(() => {
    const sig = store.signature.split(',')[0]?.trim()
    const list = [
      store.coupons.match.enabled && `오늘 트리에서 합석하면 ${store.coupons.match.benefit}`,
      store.coupons.welcome.enabled && `2차로 오시면 ${store.coupons.welcome.benefit}`,
      sig && `크리스마스 주간, ${sig} 꼭 드셔보세요`,
      '트리에 오너먼트 걸고 옆 테이블에 말 걸어보세요',
    ]
    return list.filter((x): x is string => !!x && x.length <= PROMO_MAX && x !== store.promo)
  }, [store])

  const save = (e: FormEvent) => {
    e.preventDefault()
    const r = actions.updatePromo(storeId, clean)
    if (!r.ok) return toast(r.error, 'error')
    setDraft(clean)
    toast(clean ? '홍보 문구를 저장했어요' : '홍보 문구를 비웠어요', 'success')
  }

  return (
    <div className={s.page}>
      <PageHead
        title="매장 홍보"
        marks={['W13']}
        sub="솔로 밀도 지도와 매장 상세에 보일 홍보 문구를 쓰고, 손님 화면에서 어떻게 보이는지 바로 확인해요."
        aside={<EventStatus storeId={storeId} />}
      />

      <div className={p.layout}>
        <Panel title="홍보 문구" sub="오늘만의 혜택이나 분위기를 한 줄로 알려주세요.">
          <form className={p.editor} onSubmit={save}>
            <Field label="문구" htmlFor={textId}>
              <textarea
                id={textId}
                className={cx(inputClass, p.textarea)}
                value={draft}
                maxLength={PROMO_MAX}
                placeholder="예: 크리스마스 주간, 트리 참여 테이블은 생맥주 1+1"
                onChange={(e) => setDraft(e.target.value)}
              />
            </Field>
            <div className={p.countRow}>
              <span className={cx(p.count, draft.length >= PROMO_MAX && p.countFull)}>
                {draft.length}/{PROMO_MAX}자
              </span>
              <div className={p.actions}>
                {dirty && (
                  <Button variant="ghost" icon={<RotateCcw />} onClick={() => setDraft(store.promo)}>
                    되돌리기
                  </Button>
                )}
                <Button type="submit" variant="berry" disabled={!dirty}>
                  홍보 문구 저장하기
                </Button>
              </div>
            </div>
          </form>
          {ideas.length > 0 && (
            <>
              <hr className="seam" />
              <p className={p.ideasHead}>이렇게 써볼 수도 있어요</p>
              <div className={p.ideas}>
                {ideas.map((idea) => (
                  <button key={idea} type="button" className={p.idea} onClick={() => setDraft(idea)}>
                    {idea}
                  </button>
                ))}
              </div>
            </>
          )}
        </Panel>

        <Panel title="손님 화면 미리보기" marks={['W13']} sub="저장하기 전 문구도 바로 반영돼요.">
          <div className={p.previews}>
            <p className={p.previewLabel}>
              <MapPin aria-hidden />
              솔로 밀도 지도의 핀 카드
            </p>
            <MapPinPreview store={store} live={live} promo={clean} />
            <p className={p.previewLabel}>
              <Smartphone aria-hidden />
              매장 상세 화면
            </p>
            <StorePagePreview store={store} live={live} promo={clean} />
          </div>
        </Panel>
      </div>

      <Panel
        title="매장 실적 배지"
        sub="손님에게 자랑할 만한 숫자예요. 지도와 매장 상세에는 오늘 합석 수와 지금 참여 중인 솔로 수가 함께 보여요."
      >
        <ul className={p.badges}>
          <Badge value={`${live.matchesToday}`} label={`오늘 합석 ${live.matchesToday}쌍`} hint="오늘 이 매장에서 이어진 인연" />
          <Badge value={`${live.matchesTotal}`} label={`누적 합석 ${live.matchesTotal}쌍`} hint="이벤트를 연 뒤 모두 더한 수" tone={p.medalGold} />
          <Badge value={`${live.soloGroups}`} label={`지금 솔로 ${live.soloGroups}팀`} hint="트리에 참여 중인 테이블" tone={p.medalPine} />
          <Badge value={`${k.inflow}`} label={`2차 손님 ${k.inflow}팀 방문`} hint="근처 매장에서 2차로 온 팀" tone={p.medalSky} />
          <Badge value={pct(k.newGuestRate)} label={`신규 손님 ${pct(k.newGuestRate)}`} hint="이벤트로 처음 온 손님" tone={p.medalBlush} />
          <Badge
            value={store.coupons.welcome.enabled ? '운영' : '꺼짐'}
            label={store.coupons.welcome.enabled ? '웰컴 쿠폰 운영 중' : '웰컴 쿠폰 꺼짐'}
            hint={store.coupons.welcome.enabled ? store.coupons.welcome.benefit : '쿠폰 관리에서 켤 수 있어요'}
            tone={store.coupons.welcome.enabled ? p.medalPine : p.medalMute}
          />
        </ul>
      </Panel>
    </div>
  )
}

function Badge({ value, label, hint, tone }: { value: string; label: string; hint: string; tone?: string }) {
  return (
    <li className={p.badge}>
      <span className={cx(p.medal, tone)} aria-hidden>
        <b>{value}</b>
      </span>
      <span className={p.badgeLabel}>{label}</span>
      <span className={p.badgeHint}>{hint}</span>
    </li>
  )
}

function PromoStrip({ promo }: { promo: string }) {
  return promo ? (
    <p className={p.promoStrip}>
      <Megaphone aria-hidden />
      {promo}
    </p>
  ) : (
    <p className={cx(p.promoStrip, p.promoEmpty)}>
      <Megaphone aria-hidden />
      홍보 문구가 없으면 이 줄은 보이지 않아요
    </p>
  )
}

/** 지도 핀 카드 미리보기 — 솔로 그룹 수, 오늘 매칭 수, 남녀 성비 (결정 5) */
function MapPinPreview({ store, live, promo }: { store: Store; live: StoreLive; promo: string }) {
  return (
    <div className={cx('snowdots', p.mapStage)}>
      <svg className={p.streets} viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <g fill="none" strokeLinecap="round">
          <path d="M-20 70 C 80 40 170 100 270 72 S 400 40 430 62" stroke="#fff" strokeWidth="24" />
          <path d="M96 -20 C 120 70 84 170 128 290" stroke="#fff" strokeWidth="18" />
          <path d="M300 -20 C 290 90 330 160 300 290" stroke="#fff" strokeWidth="14" />
          <path d="M-20 70 C 80 40 170 100 270 72 S 400 40 430 62" stroke="#f6d9cc" strokeWidth="2" strokeDasharray="6 9" />
        </g>
      </svg>
      <svg className={p.pin} viewBox="0 0 52 66" aria-hidden>
        <path d="M26 64 C 20 52 6 44 6 27 a20 20 0 0 1 40 0 c0 17-14 25-20 37z" fill="#d63447" />
        <rect x="19" y="2" width="14" height="8" rx="3" fill="#ffc447" />
        <circle cx="26" cy="27" r="10" fill="#fff7f2" />
        <path d="M26 33.5c-4.6-2.8-7-5.2-7-8a3.6 3.6 0 0 1 7-1.3 3.6 3.6 0 0 1 7 1.3c0 2.8-2.4 5.2-7 8z" fill="#d63447" />
        <ellipse cx="16" cy="18" rx="4" ry="6" fill="#fff" opacity=".35" transform="rotate(30 16 18)" />
      </svg>
      <div className={p.pinCard}>
        <div className={p.pinTop}>
          <span className={p.pinName}>{store.name}</span>
          <span className={p.pinTags}>
            <Pill>{store.category}</Pill>
            <Pill>{store.area}</Pill>
          </span>
        </div>
        <div className={p.pinStats}>
          <div className={p.pinStat}>
            <b>
              {live.soloGroups}
              <small>팀</small>
            </b>
            <span>지금 솔로 그룹</span>
          </div>
          <div className={p.pinStat}>
            <b>
              {live.matchesToday}
              <small>쌍</small>
            </b>
            <span>오늘 합석 매칭</span>
          </div>
        </div>
        <GenderBar male={live.male} female={live.female} />
        <PromoStrip promo={promo} />
      </div>
    </div>
  )
}

/** 매장 상세 미리보기 (시우 W19 카피) */
function StorePagePreview({ store, live, promo }: { store: Store; live: StoreLive; promo: string }) {
  return (
    <div className={p.phone}>
      <div className={p.screen}>
        <div className={p.phHead}>
          <p className={p.phName}>{store.name}</p>
          <p className={p.phArea}>
            {store.category}, {store.area}
          </p>
          <Fur height={20} className={p.phFur} />
        </div>
        <div className={p.phBody}>
          <p className={p.phHero}>
            <Heart aria-hidden />
            오늘 이곳에서 {live.matchesToday}쌍이 매칭됐어요!
          </p>
          <p className={p.phSub}>현재 {live.soloGroups}팀의 솔로가 참여하고 있어요.</p>
          <PromoStrip promo={promo} />
          <div className={p.phCoupons}>
            {store.coupons.match.enabled && (
              <div className={p.phCoupon}>
                <span>합석하면 받는 쿠폰</span>
                <b>{store.coupons.match.benefit}</b>
              </div>
            )}
            {store.coupons.welcome.enabled && (
              <div className={cx(p.phCoupon, p.phCouponWelcome)}>
                <span>2차로 오면 받는 쿠폰</span>
                <b>{store.coupons.welcome.benefit}</b>
              </div>
            )}
          </div>
          <div className={p.phInfo}>
            <span>영업 {store.hours}</span>
            <span>대표 메뉴 {store.signature}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
