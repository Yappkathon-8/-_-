// 크레딧·주문 (대현 H6·H8 + 결정 3: 채팅 비용과 메뉴별 지급 크레딧은 관리자에서 설정,
// PoC 보완 P7: 채팅 시간도 여기서, 초안 D8: POS 연동 대신 직원이 주문 입력, 예원 Y6).
// 수정사항(사용자 결정): 채팅은 걸면 바로 열리고 크레딧은 돌려주지 않는다 — 응답 대기 시간 설정은 없앴다.

import { Coins, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, cx, Empty, inputClass, Segmented, Sheet } from '../../components/ui'
import { DEFAULT_POLICY, POLICY_LIMITS } from '../../domain/policy'
import { activeGroups, storeKpis } from '../../domain/selectors'
import type { MenuItem, MenuKind, Policy } from '../../domain/types'
import { ago, hm, useNow, won } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './admin.module.css'
import cr from './credits.module.css'
import { EventStatus, josa, PageHead, Panel, Stepper } from './shared'

type PolicyKey = 'entryCredits' | 'chatCost' | 'chatMinutes'
const POLICY_KEYS: PolicyKey[] = ['entryCredits', 'chatCost', 'chatMinutes']

const POLICY_HELP: Record<PolicyKey, string> = {
  entryCredits: 'QR로 처음 들어온 테이블에 주는 크레딧이에요.',
  chatCost: '채팅을 걸면 크레딧이 들어가고 돌려주지 않아요.',
  chatMinutes: '채팅을 걸면 바로 열리고, 이 시간 동안 두 테이블만 대화해요.',
}

/** 기본값으로 되돌릴 때도 화면에 있는 항목만 보낸다 */
const DEFAULT_PATCH: Pick<Policy, PolicyKey> = {
  entryCredits: DEFAULT_POLICY.entryCredits,
  chatCost: DEFAULT_POLICY.chatCost,
  chatMinutes: DEFAULT_POLICY.chatMinutes,
}

const KIND_OPTIONS: { value: MenuKind; label: string }[] = [
  { value: '술', label: '술' },
  { value: '안주', label: '안주' },
]

const defaultCredit = (k: MenuKind) => (k === '술' ? 1 : 2)
const plus = (v: number) => (v > 0 ? `+${v}` : '0')
const digits = (v: string) => v.replace(/[^0-9]/g, '')

export function CreditsPage({ storeId }: { storeId: string }) {
  return (
    <div className={s.page}>
      <PageHead
        title="크레딧·주문"
        sub="채팅에 드는 크레딧과 주문하면 주는 크레딧을 정하고, 직원이 주문을 입력해 크레딧을 줘요."
        aside={<EventStatus storeId={storeId} />}
      />
      <PolicyPanel storeId={storeId} />
      <MenuPanel storeId={storeId} />
      <div className={s.cols2}>
        <StaffOrder storeId={storeId} />
        <RecentOrders storeId={storeId} />
      </div>
    </div>
  )
}

// ───────── 채팅·크레딧 정책 (H6 + 결정 3 + P7) ─────────

function PolicyPanel({ storeId }: { storeId: string }) {
  const policy = useDB((st) => st.db.stores[storeId].policy)
  const isDefault = POLICY_KEYS.every((k) => policy[k] === DEFAULT_POLICY[k])
  const chats = Math.floor(policy.entryCredits / Math.max(1, policy.chatCost))

  const set = (k: PolicyKey, v: number) => {
    const patch: Partial<Policy> = {}
    patch[k] = v
    const r = actions.updatePolicy(storeId, patch)
    if (!r.ok) toast(r.error, 'error')
  }
  const reset = () => {
    const r = actions.updatePolicy(storeId, { ...DEFAULT_PATCH })
    if (!r.ok) return toast(r.error, 'error')
    toast('정책을 기본값으로 되돌렸어요')
  }

  return (
    <Panel
      title="채팅·크레딧 정책"
      marks={['H6', 'P7']}
      sub="바꾸면 바로 손님 화면에 적용돼요. 이미 열려 있는 채팅은 열릴 때의 시간을 그대로 따라요."
      actions={
        !isDefault && (
          <Button variant="ghost" icon={<RotateCcw />} onClick={reset}>
            기본값으로 되돌리기
          </Button>
        )
      }
    >
      <div className={cr.policies}>
        {POLICY_KEYS.map((k) => {
          const lim = POLICY_LIMITS[k]
          const changed = policy[k] !== DEFAULT_POLICY[k]
          return (
            <div key={k} className={cr.policy}>
              <div>
                <p className={cr.policyLabel}>{lim.label}</p>
                <p className={cr.policyHelp}>{POLICY_HELP[k]}</p>
                <p className={cx(cr.policyDefault, changed && cr.policyChanged)}>
                  {changed ? `기본값 ${DEFAULT_POLICY[k]}${lim.unit}에서 바꿨어요` : `기본값 ${DEFAULT_POLICY[k]}${lim.unit}`}
                </p>
              </div>
              <Stepper label={lim.label} value={policy[k]} min={lim.min} max={lim.max} step={lim.step} unit={lim.unit} onChange={(v) => set(k, v)} />
            </div>
          )
        })}
      </div>
      <p className={cr.summary}>
        <Sparkles aria-hidden />
        {chats >= 1
          ? `손님은 입장하면 ${policy.entryCredits}크레딧을 받아 채팅을 ${chats}번 걸 수 있어요. 더 하고 싶으면 주문으로 크레딧을 모아요.`
          : '입장 크레딧만으로는 채팅을 걸 수 없어요. 손님이 주문해서 크레딧을 받아야 해요.'}
      </p>
    </Panel>
  )
}

// ───────── 메뉴별 지급 크레딧 (H8 + 결정 3) ─────────

function MenuPanel({ storeId }: { storeId: string }) {
  const menu = useDB((st) => st.db.stores[storeId].menu)
  const [removing, setRemoving] = useState<MenuItem>()

  const remove = () => {
    if (!removing) return
    const r = actions.removeMenuItem(storeId, removing.id)
    setRemoving(undefined)
    if (!r.ok) return toast(r.error, 'error')
    toast(`${removing.name}${josa(removing.name, '을', '를')} 메뉴에서 지웠어요`)
  }

  return (
    <Panel
      title="메뉴별 지급 크레딧"
      marks={['H8']}
      sub="손님이 메뉴를 하나 시킬 때마다 그 테이블에 주는 크레딧이에요. 이름과 가격은 칸을 벗어나면 저장돼요."
    >
      {menu.length === 0 ? (
        <Empty title="아직 메뉴가 없어요">아래에서 첫 메뉴를 추가해보세요.</Empty>
      ) : (
        <div className={s.tableWrap}>
          <table className={cx(s.table, cr.menuTable)}>
            <thead>
              <tr>
                <th>메뉴</th>
                <th>종류</th>
                <th className={s.r}>가격</th>
                <th>1개당 크레딧</th>
                <th>
                  <span className="sr-only">지우기</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {menu.map((m) => (
                <MenuRow key={m.id} storeId={storeId} item={m} onRemove={() => setRemoving(m)} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AddMenu storeId={storeId} />
      <Sheet open={!!removing} onClose={() => setRemoving(undefined)} title="메뉴를 지울까요?">
        <div className={s.sheetBody}>
          <p>‘{removing?.name}’ 메뉴를 지워요. 직원 주문 입력에서도 사라지고, 이미 입력한 주문 기록은 남아요.</p>
          <div className={s.sheetActions}>
            <Button variant="ghost" onClick={() => setRemoving(undefined)}>
              그대로 두기
            </Button>
            <Button variant="berry" icon={<Trash2 />} onClick={remove}>
              메뉴 지우기
            </Button>
          </div>
        </div>
      </Sheet>
    </Panel>
  )
}

function MenuRow({ storeId, item, onRemove }: { storeId: string; item: MenuItem; onRemove: () => void }) {
  const [name, setName] = useState(item.name)
  const [price, setPrice] = useState(String(item.price))
  const [seen, setSeen] = useState(item)
  if (seen !== item) {
    // 다른 창에서 바뀌었을 때, 고치던 칸이 아니면 새 값을 따라간다
    setSeen(item)
    if (name === seen.name) setName(item.name)
    if (price === String(seen.price)) setPrice(String(item.price))
  }

  const update = (patch: Partial<Omit<MenuItem, 'id'>>, done?: string) => {
    const r = actions.updateMenuItem(storeId, item.id, patch)
    if (!r.ok) return toast(r.error, 'error')
    if (done) toast(done)
  }
  const commitName = () => {
    const v = name.trim()
    if (!v) {
      setName(item.name)
      toast('메뉴 이름은 비워둘 수 없어요. 원래 이름으로 돌려놨어요.', 'error')
      return
    }
    if (v !== name) setName(v)
    if (v !== item.name) update({ name: v }, '메뉴 이름을 바꿨어요')
  }
  const commitPrice = () => {
    if (!price) {
      setPrice(String(item.price))
      return
    }
    const n = Number(price)
    if (n !== item.price) update({ price: n }, `${item.name} 가격을 ${won(n)}으로 바꿨어요`)
  }
  const blurOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') e.currentTarget.blur()
  }

  return (
    <tr>
      <td>
        <input
          className={cx(inputClass, cr.cellInput, cr.nameInput)}
          value={name}
          maxLength={20}
          aria-label="메뉴 이름"
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={blurOnEnter}
        />
      </td>
      <td>
        <Segmented<MenuKind> label={`${item.name} 종류`} value={item.kind} options={KIND_OPTIONS} onChange={(k) => update({ kind: k })} />
      </td>
      <td className={s.r}>
        <span className={cr.priceWrap}>
          <input
            className={cx(inputClass, cr.cellInput, cr.priceInput)}
            inputMode="numeric"
            value={price}
            aria-label={`${item.name} 가격`}
            onChange={(e) => setPrice(digits(e.target.value))}
            onBlur={commitPrice}
            onKeyDown={blurOnEnter}
          />
          원
        </span>
      </td>
      <td>
        <Stepper size="s" label={`${item.name} 1개당 크레딧`} value={item.credit} min={0} max={10} format={plus} onChange={(v) => update({ credit: v })} />
      </td>
      <td>
        <button type="button" className={cr.removeBtn} aria-label={`${item.name} 지우기`} onClick={onRemove}>
          <Trash2 />
        </button>
      </td>
    </tr>
  )
}

function AddMenu({ storeId }: { storeId: string }) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<MenuKind>('술')
  const [price, setPrice] = useState('')
  const [credit, setCredit] = useState(defaultCredit('술'))
  const [touched, setTouched] = useState(false)
  const nameId = useId()
  const priceId = useId()

  const pickKind = (k: MenuKind) => {
    setKind(k)
    if (!touched) setCredit(defaultCredit(k))
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = name.trim()
    const r = actions.addMenuItem(storeId, { name: v, kind, price: Number(price || '0'), credit })
    if (!r.ok) return toast(r.error, 'error')
    toast(`${v}${josa(v, '을', '를')} 메뉴에 추가했어요`, 'success')
    setName('')
    setPrice('')
    setTouched(false)
    setCredit(defaultCredit(kind))
  }

  return (
    <form className={cr.addRow} onSubmit={submit} aria-label="새 메뉴 추가">
      <div className={cx(cr.addField, cr.addName)}>
        <label htmlFor={nameId}>새 메뉴 이름</label>
        <input id={nameId} className={cx(inputClass, cr.cellInput)} value={name} maxLength={20} placeholder="예: 뱅쇼" onChange={(e) => setName(e.target.value)} />
      </div>
      <div className={cr.addField}>
        <span>종류</span>
        <Segmented<MenuKind> label="새 메뉴 종류" value={kind} options={KIND_OPTIONS} onChange={pickKind} />
      </div>
      <div className={cr.addField}>
        <label htmlFor={priceId}>가격 (원)</label>
        <input
          id={priceId}
          className={cx(inputClass, cr.cellInput)}
          inputMode="numeric"
          value={price}
          placeholder="9000"
          onChange={(e) => setPrice(digits(e.target.value))}
        />
      </div>
      <div className={cr.addField}>
        <span>1개당 크레딧</span>
        <Stepper
          size="s"
          label="새 메뉴 1개당 크레딧"
          value={credit}
          min={0}
          max={10}
          format={plus}
          onChange={(v) => {
            setTouched(true)
            setCredit(v)
          }}
        />
      </div>
      <Button type="submit" variant="pine" icon={<Plus />} className={cr.addSubmit} disabled={!name.trim()}>
        메뉴 추가하기
      </Button>
    </form>
  )
}

// ───────── 직원 주문 입력 (D8 + H8) ─────────

const tableParam = (v: string | null) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : undefined
}

function StaffOrder({ storeId }: { storeId: string }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const groups = useMemo(() => activeGroups(db, storeId), [db, storeId])
  const [params] = useSearchParams()
  const fromLink = tableParam(params.get('table'))
  const [table, setTable] = useState<number | undefined>(fromLink)
  const [seenLink, setSeenLink] = useState(fromLink)
  if (seenLink !== fromLink) {
    setSeenLink(fromLink)
    if (fromLink !== undefined) setTable(fromLink)
  }
  const [qty, setQty] = useState<Record<string, number>>({})
  const [done, setDone] = useState(0)
  const ref = useRef<HTMLDivElement>(null)

  // 실시간 참여 화면의 '주문 입력하기'로 들어오면 이 칸으로 내려온다
  useEffect(() => {
    if (fromLink === undefined) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ref.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [fromLink])

  const group = groups.find((g) => g.tableNo === table)
  const lines = store.menu.map((m) => ({ m, q: qty[m.id] ?? 0 })).filter((x) => x.q > 0)
  const credits = lines.reduce((sum, x) => sum + x.m.credit * x.q, 0)
  const amount = lines.reduce((sum, x) => sum + x.m.price * x.q, 0)

  const submit = () => {
    if (!group) return toast('주문한 테이블을 먼저 골라주세요.', 'error')
    const r = actions.staffOrder(
      storeId,
      group.tableNo,
      lines.map((x) => ({ menuId: x.m.id, qty: x.q })),
    )
    if (!r.ok) return toast(r.error, 'error')
    toast(
      r.value.credits > 0
        ? `${group.tableNo}번 테이블에 크레딧 ${r.value.credits}개를 줬어요`
        : `${group.tableNo}번 테이블 주문을 입력했어요. 줄 크레딧은 없었어요`,
      'success',
    )
    setQty({})
    setDone((n) => n + 1)
  }

  return (
    <div ref={ref} style={{ scrollMarginTop: 'calc(var(--bar-h) + 16px)' }}>
      <Panel title="직원 주문 입력" marks={['D8']} sub="POS 연동 대신 직원이 주문을 직접 입력해요. 메뉴별 크레딧이 그 테이블에 바로 들어가요.">
        <div className={cr.pickHead}>주문한 테이블</div>
        {groups.length === 0 ? (
          <Empty title="지금 참여 중인 테이블이 없어요">트리에 참여한 테이블에만 크레딧을 줄 수 있어요.</Empty>
        ) : (
          <div className={cr.tablePick} role="radiogroup" aria-label="주문한 테이블">
            {groups.map((g) => (
              <button key={g.id} type="button" role="radio" aria-checked={g.tableNo === table} className={cr.tableChip} onClick={() => setTable(g.tableNo)}>
                <b>{g.tableNo}번</b>
                <small>{g.members.length > 0 ? `${g.members.length}명, ${g.credits}크레딧` : `인원 미정, ${g.credits}크레딧`}</small>
              </button>
            ))}
          </div>
        )}
        {table !== undefined && !group && groups.length > 0 && <p className={s.hint}>{table}번 테이블은 지금 참여 중이 아니에요. 다른 테이블을 골라주세요.</p>}

        <ul className={cr.orderList}>
          {store.menu.map((m) => (
            <li key={m.id} className={cr.orderItem}>
              <div>
                <p className={cr.orderName}>{m.name}</p>
                <p className={cr.orderMeta}>
                  <span className={cr.kindTag}>{m.kind}</span>
                  <span>{won(m.price)}</span>
                  <span className={cr.creditTag}>
                    <i className={cr.coin} aria-hidden />
                    {plus(m.credit)}
                  </span>
                </p>
              </div>
              <Stepper
                size="s"
                label={`${m.name} 수량`}
                value={qty[m.id] ?? 0}
                min={0}
                max={20}
                onChange={(v) => setQty((q) => ({ ...q, [m.id]: v }))}
              />
            </li>
          ))}
        </ul>

        <div key={done} className={cx(cr.total, done > 0 && cr.submitDone)}>
          <div className={cr.totalRow}>
            <span>금액</span>
            <b>{won(amount)}</b>
          </div>
          <div className={cx(cr.totalRow, cr.totalCredits)}>
            <span>줄 크레딧</span>
            <b>{plus(credits)}</b>
          </div>
          {group && credits > 0 && (
            <p className={cr.after}>
              {group.tableNo}번 테이블은 지금 {group.credits}크레딧이에요. 입력하면 {group.credits + credits}크레딧이 돼요.
            </p>
          )}
          <Button variant="berry" size="l" block icon={<Coins />} disabled={!group || lines.length === 0} onClick={submit}>
            주문 입력하고 크레딧 주기
          </Button>
        </div>
      </Panel>
    </div>
  )
}

// ───────── 크레딧 주문 기록 (Y6) ─────────

function RecentOrders({ storeId }: { storeId: string }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const k = useMemo(() => storeKpis(db, storeId), [db, storeId])
  const orders = useMemo(() => db.orders.filter((o) => o.storeId === storeId).slice(0, 12), [db.orders, storeId])
  const now = useNow(20_000)
  const nameOf = (id: string) => store.menu.find((m) => m.id === id)?.name ?? '지운 메뉴'

  return (
    <Panel title="크레딧 주문" marks={['Y6']} sub="크레딧을 받으려고 한 번 더 시키는 주문이에요. 채팅 크레딧이 모자란 소인원 테이블의 추가 주문을 끌어내요.">
      <div className={cr.y6}>
        <div className={cr.y6Item}>
          <span className={s.label}>오늘 크레딧 주문</span>
          <span className={s.big}>
            {k.creditOrders}
            <small>건</small>
          </span>
        </div>
        <div className={cr.y6Item}>
          <span className={s.label}>주문 금액</span>
          <span className={s.big} style={{ fontSize: 30 }}>
            {won(k.creditOrderAmount)}
          </span>
        </div>
      </div>
      <hr className="seam" />
      {orders.length === 0 ? (
        <Empty title="아직 입력한 주문이 없어요">직원 주문 입력에서 테이블과 메뉴를 고르면 여기에 쌓여요.</Empty>
      ) : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>시각</th>
                <th>테이블</th>
                <th>주문</th>
                <th className={s.r}>금액</th>
                <th className={s.r}>크레딧</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className={s.nowrap}>
                    {hm(o.at)}
                    <span className={s.hint} style={{ display: 'block' }}>
                      {ago(o.at, now)}
                    </span>
                  </td>
                  <td className={s.nowrap}>{o.tableNo}번</td>
                  <td className={cr.items}>{o.items.map((x) => `${nameOf(x.menuId)} ${x.qty}`).join(', ')}</td>
                  <td className={s.r}>{won(o.amount)}</td>
                  <td className={s.r}>{plus(o.credits)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
