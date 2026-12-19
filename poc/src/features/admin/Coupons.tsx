// 쿠폰 관리 (시우 W15: 쿠폰별 혜택 설정·발급/사용 처리, 초안 D7: 매장 관리자용 쿠폰 확인 페이지,
// 초안 D8: POS 연동 대신 직원이 코드 확인, 초안 D9: 자동 정산 대신 사용 내역 집계까지만).

import { CircleAlert, CircleX, RotateCcw, ScanLine, TicketCheck } from 'lucide-react'
import { useId, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Button, cx, Empty, Field, inputClass, Pill, Segmented, Ticket } from '../../components/ui'
import { normalizeCode } from '../../domain/ids'
import { couponState, lookupCoupon, type CouponState } from '../../domain/selectors'
import type { Coupon, CouponKind, CouponTemplate } from '../../domain/types'
import { hm, pct, useNow } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './admin.module.css'
import c from './coupons.module.css'
import { EventStatus, minutesText, PageHead, Panel, remainText, Stepper, Switch } from './shared'

const KIND_NAME: Record<CouponKind, string> = { match: '합석 축하 쿠폰', welcome: '2차 웰컴 쿠폰' }
const KIND_SHORT: Record<CouponKind, string> = { match: '합석 축하', welcome: '2차 웰컴' }
const STATE_NAME: Record<CouponState, string> = { ready: '사용 가능', used: '사용 완료', expired: '유효시간 지남' }
const STATE_CLASS: Record<CouponState, string> = { ready: c.stateReady, used: c.stateUsed, expired: c.stateExpired }
const CODE_RE = /^[A-Z0-9]{3}-[A-Z0-9]{3}$/

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function CouponsPage({ storeId }: { storeId: string }) {
  const [code, setCode] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const pick = (value: string) => {
    setCode(value)
    const el = inputRef.current
    if (!el) return
    el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  }
  return (
    <div className={s.page}>
      <PageHead
        title="쿠폰 관리"
        marks={['W15']}
        sub="손님이 보여준 쿠폰 코드를 확인해 사용 처리하고, 쿠폰 혜택과 사용 내역을 관리해요."
        aside={<EventStatus storeId={storeId} />}
      />
      <CouponCheck storeId={storeId} code={code} setCode={setCode} inputRef={inputRef} />
      <div className={s.cols2}>
        <TemplateEditor storeId={storeId} kind="match" />
        <TemplateEditor storeId={storeId} kind="welcome" />
      </div>
      <CouponLog storeId={storeId} onPick={pick} />
    </div>
  )
}

// ───────── 쿠폰 확인 (D7 + D8) ─────────

function CouponCheck({
  storeId,
  code,
  setCode,
  inputRef,
}: {
  storeId: string
  code: string
  setCode: (v: string) => void
  inputRef: RefObject<HTMLInputElement | null>
}) {
  const db = useDB((st) => st.db)
  const norm = normalizeCode(code)
  const complete = CODE_RE.test(norm)
  const coupon = useMemo(() => (complete ? lookupCoupon(db, norm) : undefined), [db, norm, complete])
  const now = useNow(1000)
  const [fresh, setFresh] = useState<string>()
  const inputId = useId()
  const typed = norm.replace('-', '').length

  const redeem = (e?: FormEvent) => {
    e?.preventDefault()
    if (!complete) {
      toast('쿠폰 코드 6자리를 모두 입력해주세요.', 'error')
      return
    }
    const r = actions.redeemCoupon(norm, storeId)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    setFresh(r.value.id)
    toast(`쿠폰을 사용 처리했어요. ${r.value.benefit}`, 'success')
  }
  const next = () => {
    setCode('')
    setFresh(undefined)
    inputRef.current?.focus()
  }

  return (
    <Panel
      title="쿠폰 확인"
      marks={['D7', 'D8']}
      sub="손님 쿠폰함의 코드를 넣고 확인한 뒤 사용 처리해요. POS 연동 없이 직원이 직접 확인해요."
    >
      <div className={c.check}>
        <form className={c.codeForm} onSubmit={redeem}>
          <label htmlFor={inputId} className={c.codeLabel}>
            쿠폰 코드
          </label>
          <input
            ref={inputRef}
            id={inputId}
            className={cx(inputClass, c.codeInput)}
            value={code}
            maxLength={9}
            placeholder="K7Q-2MX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="done"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onBlur={() => {
              if (complete && code !== norm) setCode(norm)
            }}
          />
          <p className={c.codeHint}>소문자나 대시 없이 넣어도 돼요. 예: k7q2mx</p>
          {code && (
            <div className={c.codeActions}>
              <Button variant="ghost" icon={<RotateCcw />} onClick={next}>
                {coupon?.usedAt ? '다음 쿠폰 확인하기' : '코드 지우기'}
              </Button>
            </div>
          )}
        </form>

        <div aria-live="polite">
          {!code ? (
            <div className={c.previewIdle}>
              <ScanLine aria-hidden />
              코드를 넣으면 여기에 쿠폰이 보여요
            </div>
          ) : !complete ? (
            <div className={c.previewIdle}>
              <ScanLine aria-hidden />
              코드 6자리 중 {Math.min(typed, 6)}자리를 넣었어요
            </div>
          ) : !coupon ? (
            <div className={cx(c.previewIdle, c.previewMiss)}>
              <CircleX aria-hidden />
              없는 쿠폰 코드예요. 손님 화면의 코드를 다시 확인해주세요.
            </div>
          ) : (
            <CouponPreview coupon={coupon} storeId={storeId} now={now} fresh={fresh === coupon.id} onRedeem={() => redeem()} />
          )}
        </div>
      </div>
    </Panel>
  )
}

function CouponPreview({ coupon, storeId, now, fresh, onRedeem }: { coupon: Coupon; storeId: string; now: number; fresh: boolean; onRedeem: () => void }) {
  const db = useDB((st) => st.db)
  const st = couponState(coupon, now)
  const owner = db.groups[coupon.groupId]
  const origin = db.stores[coupon.originStoreId]
  const usable = db.stores[coupon.storeId]
  const here = coupon.storeId === storeId
  const ownerText = owner
    ? coupon.originStoreId !== coupon.storeId && origin
      ? `${origin.name} ${owner.tableNo}번 테이블`
      : `${owner.tableNo}번 테이블`
    : '퇴장한 테이블'
  const canUse = here && st === 'ready'
  return (
    <div className={cx(c.preview, coupon.kind === 'match' ? c.previewMatch : c.previewWelcome)}>
      <div className={c.pvTop}>
        <span className={cx(c.kind, coupon.kind === 'welcome' && c.kindWelcome)}>{KIND_NAME[coupon.kind]}</span>
        <Pill className={STATE_CLASS[st]}>{STATE_NAME[st]}</Pill>
      </div>
      <p className={c.benefit}>{coupon.benefit}</p>
      <p className={c.pvTitle}>{coupon.title}</p>
      <dl className={c.facts}>
        <div>
          <dt>받은 테이블</dt>
          <dd>{ownerText}</dd>
        </div>
        <div>
          <dt>발급</dt>
          <dd>{hm(coupon.issuedAt)}</dd>
        </div>
        <div>
          <dt>유효시간</dt>
          <dd>
            {st === 'ready' && (
              <>
                {hm(coupon.expiresAt)}까지<small>{remainText(coupon.expiresAt - now)} 남음</small>
              </>
            )}
            {st === 'used' && `${hm(coupon.usedAt!)}에 사용했어요`}
            {st === 'expired' && `${hm(coupon.expiresAt)}에 끝났어요`}
          </dd>
        </div>
        <div>
          <dt>쓸 수 있는 곳</dt>
          <dd>
            {usable?.name ?? '알 수 없는 매장'}
            {here && <small>이 매장</small>}
          </dd>
        </div>
      </dl>
      {!here && (
        <p className={s.warn}>
          <CircleAlert aria-hidden />
          {usable?.name ?? '다른 매장'}에서만 쓸 수 있는 쿠폰이에요. 이 매장에서는 사용 처리할 수 없어요.
        </p>
      )}
      {here && st === 'expired' && (
        <p className={s.warn}>
          <CircleAlert aria-hidden />
          유효시간이 지난 쿠폰이라 사용 처리할 수 없어요.
        </p>
      )}
      {here && st === 'used' && !fresh && (
        <p className={s.warn}>
          <CircleAlert aria-hidden />
          이미 사용 처리된 쿠폰이에요. 같은 코드는 한 번만 쓸 수 있어요.
        </p>
      )}
      {canUse && (
        <Button variant="berry" size="l" block icon={<TicketCheck />} onClick={onRedeem}>
          사용 처리하기
        </Button>
      )}
      {st === 'used' && (
        <span className={cx(c.stamp, fresh && c.stampFresh)} aria-hidden>
          사용
          <br />
          완료
        </span>
      )}
    </div>
  )
}

// ───────── 혜택 설정 (W15) ─────────

type Draft = Pick<CouponTemplate, 'title' | 'benefit' | 'validMinutes'>
const draftOf = (t: CouponTemplate): Draft => ({ title: t.title, benefit: t.benefit, validMinutes: t.validMinutes })
const sameDraft = (a: Draft, b: Draft) => a.title === b.title && a.benefit === b.benefit && a.validMinutes === b.validMinutes

const KIND_HELP: Record<CouponKind, string> = {
  match: '두 테이블이 채팅 중에 함께 합석하기를 누르면 양쪽 테이블에 하나씩 나가요.',
  welcome: '다른 매장에서 매칭된 손님이 2차로 우리 가게를 고르면 두 테이블 모두에게 나가요.',
}

function TemplateEditor({ storeId, kind }: { storeId: string; kind: CouponKind }) {
  const tpl = useDB((st) => st.db.stores[storeId].coupons[kind])
  const storeName = useDB((st) => st.db.stores[storeId].name)
  const [draft, setDraft] = useState<Draft>(() => draftOf(tpl))
  const [seen, setSeen] = useState(tpl)
  if (seen !== tpl) {
    // 다른 창에서 바뀌었을 때, 고치던 중이 아니면 새 값을 따라간다
    setSeen(tpl)
    if (sameDraft(draft, draftOf(seen))) setDraft(draftOf(tpl))
  }
  const now = useNow(30_000)
  const titleId = useId()
  const benefitId = useId()
  const name = KIND_NAME[kind]
  const clean: Draft = { title: draft.title.trim(), benefit: draft.benefit.trim(), validMinutes: draft.validMinutes }
  const dirty = !sameDraft(clean, draftOf(tpl))
  const valid = clean.title.length > 0 && clean.benefit.length > 0

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) {
      toast('쿠폰 이름과 혜택을 모두 적어주세요.', 'error')
      return
    }
    const r = actions.updateCouponTemplate(storeId, kind, clean)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    setDraft(clean)
    toast(`${name}을 저장했어요`, 'success')
  }
  const toggle = (enabled: boolean) => {
    const r = actions.updateCouponTemplate(storeId, kind, { enabled })
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    toast(enabled ? `${name}을 다시 발급해요` : `${name} 발급을 껐어요`)
  }

  const preview: Coupon = {
    id: `preview-${kind}`,
    code: 'MRY-XMS',
    kind,
    storeId,
    originStoreId: storeId,
    groupId: '',
    matchId: '',
    title: clean.title,
    benefit: clean.benefit || '혜택을 적어주세요',
    issuedAt: now,
    expiresAt: now + clean.validMinutes * 60_000,
  }

  return (
    <Panel
      title={name}
      sub={KIND_HELP[kind]}
      actions={<Switch checked={tpl.enabled} onChange={toggle} label={`${name} 발급`} onText="발급 중" offText="발급 꺼짐" />}
    >
      <form className={c.tplFields} onSubmit={save}>
        <Field label="쿠폰 이름" htmlFor={titleId}>
          <input id={titleId} className={inputClass} value={draft.title} maxLength={20} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </Field>
        <Field label="혜택" htmlFor={benefitId} hint="손님 쿠폰에 가장 크게 보이는 글이에요.">
          <input
            id={benefitId}
            className={inputClass}
            value={draft.benefit}
            maxLength={30}
            placeholder="예: 감자튀김 1개 서비스"
            onChange={(e) => setDraft({ ...draft, benefit: e.target.value })}
          />
        </Field>
        <div className={c.tplRow}>
          <span className={s.label}>유효시간</span>
          <Stepper
            label="유효시간"
            value={draft.validMinutes}
            min={30}
            max={720}
            step={30}
            format={minutesText}
            onChange={(v) => setDraft({ ...draft, validMinutes: v })}
          />
        </div>
        <div className={c.tplActions}>
          <Button type="submit" variant="pine" disabled={!dirty || !valid}>
            쿠폰 저장하기
          </Button>
          {dirty && (
            <Button variant="ghost" onClick={() => setDraft(draftOf(tpl))}>
              되돌리기
            </Button>
          )}
        </div>
      </form>
      <div className={c.tplPreview}>
        <span className={s.label}>손님에게는 이렇게 보여요</span>
        <div className={cx(!tpl.enabled && c.tplOff)}>
          <Ticket coupon={preview} storeName={storeName} notch="var(--wool)" />
        </div>
        {!tpl.enabled && <p className={s.hint}>발급이 꺼져 있어서 지금은 이 쿠폰이 나가지 않아요.</p>}
      </div>
    </Panel>
  )
}

// ───────── 사용 내역 집계 (D9) ─────────

type LogFilter = 'all' | CouponState

function CouponLog({ storeId, onPick }: { storeId: string; onPick: (code: string) => void }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const now = useNow(15_000)
  const list = useMemo(
    () =>
      Object.values(db.coupons)
        .filter((x) => x.storeId === storeId)
        .sort((a, b) => b.issuedAt - a.issuedAt),
    [db.coupons, storeId],
  )
  const [filter, setFilter] = useState<LogFilter>('all')
  const counts = { ready: 0, used: 0, expired: 0 }
  for (const x of list) counts[couponState(x, now)]++
  const issued = store.base.couponsIssued + list.length
  const used = store.base.couponsUsed + counts.used
  const rate = issued ? used / issued : 0
  const total = Math.max(1, list.length)
  const shown = filter === 'all' ? list : list.filter((x) => couponState(x, now) === filter)

  return (
    <Panel
      title="사용 내역 집계"
      marks={['D9']}
      sub="자동 정산은 하지 않고, 발급과 사용 내역을 모아서 보여줘요. 위 숫자에는 오늘 앞서 집계된 쿠폰도 들어 있고, 목록에는 새로 나간 쿠폰이 보여요."
    >
      <div className={c.sums}>
        <div className={c.sum}>
          <span className={s.label}>발급</span>
          <span className={s.big}>
            {issued}
            <small>장</small>
          </span>
        </div>
        <div className={c.sum}>
          <span className={s.label}>사용</span>
          <span className={s.big}>
            {used}
            <small>장</small>
          </span>
        </div>
        <div className={c.sum}>
          <span className={s.label}>사용률</span>
          <span className={s.big}>{pct(rate)}</span>
        </div>
        <div className={c.sumBar}>
          <span className={s.label}>새로 나간 쿠폰 {list.length}장</span>
          <div className={c.stack} role="img" aria-label={`사용 가능 ${counts.ready}장, 사용 완료 ${counts.used}장, 유효시간 지남 ${counts.expired}장`}>
            {counts.used > 0 && <i style={{ width: `${(counts.used / total) * 100}%`, background: 'var(--pine)' }} />}
            {counts.ready > 0 && <i style={{ width: `${(counts.ready / total) * 100}%`, background: 'var(--gold)' }} />}
            {counts.expired > 0 && <i style={{ width: `${(counts.expired / total) * 100}%`, background: 'var(--ink-3)' }} />}
          </div>
          <div className={c.legend}>
            <span>
              <i style={{ background: 'var(--pine)' }} />
              사용 완료 {counts.used}
            </span>
            <span>
              <i style={{ background: 'var(--gold)' }} />
              사용 가능 {counts.ready}
            </span>
            <span>
              <i style={{ background: 'var(--ink-3)' }} />
              유효시간 지남 {counts.expired}
            </span>
          </div>
        </div>
      </div>

      <hr className="seam" />

      {list.length === 0 ? (
        <Empty title="아직 새로 나간 쿠폰이 없어요">합석 매칭이 생기거나 2차 손님이 오면 여기에 쌓여요.</Empty>
      ) : (
        <>
          <div className={s.panelHead}>
            <span className={s.hint}>코드를 누르면 위 쿠폰 확인 칸에 들어가요.</span>
            <Segmented<LogFilter>
              label="쿠폰 상태로 보기"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: `전체 ${list.length}` },
                { value: 'ready', label: `사용 가능 ${counts.ready}` },
                { value: 'used', label: `사용 완료 ${counts.used}` },
                { value: 'expired', label: `지남 ${counts.expired}` },
              ]}
            />
          </div>
          {shown.length === 0 ? (
            <Empty title="여기에 해당하는 쿠폰이 없어요">다른 상태를 골라보세요.</Empty>
          ) : (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>코드</th>
                    <th>종류</th>
                    <th>혜택</th>
                    <th>받은 테이블</th>
                    <th>발급</th>
                    <th>상태</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.slice(0, 60).map((x) => {
                    const st = couponState(x, now)
                    const owner = db.groups[x.groupId]
                    const origin = x.originStoreId !== x.storeId ? db.stores[x.originStoreId] : undefined
                    return (
                      <tr key={x.id}>
                        <td>
                          <button type="button" className={c.code} onClick={() => onPick(x.code)} aria-label={`${x.code} 코드 확인하기`}>
                            {x.code}
                          </button>
                        </td>
                        <td>
                          <Pill className={x.kind === 'match' ? c.kindPill : c.kindPillWelcome}>{KIND_SHORT[x.kind]}</Pill>
                        </td>
                        <td>{x.benefit}</td>
                        <td className={s.nowrap}>
                          {owner ? `${owner.tableNo}번 테이블` : '퇴장한 테이블'}
                          {origin && <span className={c.from}>{origin.name}에서 매칭</span>}
                        </td>
                        <td className={s.r}>{hm(x.issuedAt)}</td>
                        <td>
                          <Pill className={STATE_CLASS[st]}>
                            {st === 'used' ? `${hm(x.usedAt!)} 사용` : STATE_NAME[st]}
                          </Pill>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Panel>
  )
}
