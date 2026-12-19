// 이벤트 개설 + 테이블 QR (시우 W12·W0, 예원 Y7, 대현 H1·H2, 초안 D1).
// QR 은 브라우저에서 바로 만들고, 인쇄할 때는 QR 카드만 종이에 나온다.

import { CircleAlert, Copy, ExternalLink, MapPin, Power, Printer, Sparkles, Trash2 } from 'lucide-react'
import { useCallback, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { appUrl, IS_LIVE } from '../../app/mode'
import { Mark } from '../../components/mark/Mark'
import { Button, cx, Field, inputClass, Pill, Sheet } from '../../components/ui'
import { MAX_TABLES } from '../../domain/layout'
import { activeGroups } from '../../domain/selectors'
import type { Store, TableSpot, TreeTheme } from '../../domain/types'
import { hm } from '../../lib/time'
import { toast } from '../../lib/toast'
import { resetLive } from '../../store/live'
import { actions, useDB } from '../../store/useDB'
import s from './admin.module.css'
import es from './event.module.css'
import { storePageUrl, tableQrUrl, useQrImages } from './qr'
import { EventStatus, PageHead, Panel, ro, Stepper } from './shared'

const THEMES: { id: TreeTheme; label: string; desc: string }[] = [
  { id: 'classic', label: '클래식', desc: '솔잎 트리에 크랜베리 방울' },
  { id: 'snow', label: '눈꽃', desc: '눈이 소복한 하얀 트리' },
  { id: 'gold', label: '골드', desc: '반짝이는 금빛 장식' },
]

export function EventPage({ storeId }: { storeId: string }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const ev = store.event
  const participating = useMemo(() => new Set(activeGroups(db, storeId).map((g) => g.tableNo)), [db, storeId])
  const tables = useMemo(() => [...store.tables].sort((a, b) => a.no - b.no), [store.tables])
  const urls = useMemo(() => tables.map((t) => tableQrUrl(storeId, t.no)), [tables, storeId])
  const images = useQrImages(urls)
  const [askClose, setAskClose] = useState(false)
  const [name, setName] = useState(ev.name)
  const nameId = useId()
  const nameTrim = name.trim()
  const nameDirty = nameTrim.length > 0 && nameTrim !== ev.name

  const openEvent = () => {
    const r = actions.updateEvent(storeId, { active: true })
    if (!r.ok) return toast(r.error, 'error')
    toast('이벤트를 열었어요. 이제 테이블 QR로 들어올 수 있어요', 'success')
  }
  const closeEvent = () => {
    setAskClose(false)
    const r = actions.updateEvent(storeId, { active: false })
    if (!r.ok) return toast(r.error, 'error')
    toast('이벤트를 닫았어요')
  }
  const saveName = (e: FormEvent) => {
    e.preventDefault()
    if (!nameTrim) return toast('이벤트 이름을 적어주세요.', 'error')
    const r = actions.updateEvent(storeId, { name: nameTrim })
    if (!r.ok) return toast(r.error, 'error')
    setName(nameTrim)
    toast('이벤트 이름을 바꿨어요', 'success')
  }
  const pickTheme = (id: TreeTheme, label: string) => {
    if (id === ev.theme) return
    const r = actions.updateEvent(storeId, { theme: id })
    if (!r.ok) return toast(r.error, 'error')
    toast(`트리 테마를 ${label}${ro(label)} 바꿨어요`, 'success')
  }

  return (
    <div className={s.page}>
      <PageHead
        title="이벤트·QR 발급"
        marks={['W12']}
        sub="트리 이벤트를 열고, 매장 정보와 테이블 수를 정한 뒤 테이블마다 붙일 QR을 만들어요."
        aside={<EventStatus storeId={storeId} />}
      />

      <Panel title="트리 이벤트" marks={['W0']} sub="이벤트를 열면 이 매장이 오늘 하루 솔로들의 만남 공간이 돼요.">
        <div className={cx(es.status, ev.active ? es.statusOn : es.statusOff)}>
          <MiniTree theme={ev.theme} className={es.statusTree} />
          <div>
            <p className={es.statusTitle}>{ev.active ? '이벤트가 열려 있어요' : '이벤트가 닫혀 있어요'}</p>
            <p className={es.statusText}>
              {ev.active
                ? `${hm(ev.startedAt)}부터 열려 있어요. 지금 ${participating.size}테이블이 트리에 참여 중이에요.`
                : '열면 손님이 테이블 QR로 들어와 트리에 오너먼트를 걸 수 있어요.'}
            </p>
          </div>
          <div className={es.statusAction}>
            {ev.active ? (
              <Button variant="snow" icon={<Power />} onClick={() => setAskClose(true)}>
                이벤트 닫기
              </Button>
            ) : (
              <Button variant="berry" size="l" icon={<Sparkles />} onClick={openEvent}>
                이벤트 열기
              </Button>
            )}
          </div>
        </div>

        <form onSubmit={saveName}>
          <Field label="이벤트 이름" htmlFor={nameId}>
            <div className={es.nameRow}>
              <input
                id={nameId}
                className={inputClass}
                value={name}
                maxLength={30}
                placeholder={`예: ${store.name} 크리스마스 트리`}
                onChange={(e) => setName(e.target.value)}
              />
              <Button type="submit" variant="pine" disabled={!nameDirty}>
                이름 저장하기
              </Button>
            </div>
          </Field>
        </form>

        <div className={es.themeHead}>
          트리 테마 <Mark items={['Y7']} />
        </div>
        <div role="radiogroup" aria-label="트리 테마" className={es.themes}>
          {THEMES.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={ev.theme === t.id} className={es.theme} onClick={() => pickTheme(t.id, t.label)}>
              <MiniTree theme={t.id} className={es.themeTree} />
              <span className={es.themeLabel}>{t.label}</span>
              <span className={es.themeDesc}>{t.desc}</span>
            </button>
          ))}
        </div>
      </Panel>

      <StoreInfoPanel store={store} busy={participating} />

      <Panel
        title="테이블 QR 발급"
        marks={['H1', 'H2', 'D1']}
        sub="테이블마다 QR을 붙여두면 손님이 테이블오더 QR처럼 찍고 바로 이 매장 트리로 들어와요. ‘이 QR로 입장해보기’는 새 창에서 열려서 다른 손님 폰처럼 입장해볼 수 있어요. QR 카드 수는 위의 테이블 수를 따라가요."
        actions={
          <Button variant="berry" icon={<Printer />} onClick={() => window.print()}>
            QR 카드 인쇄하기
          </Button>
        }
      >
        {!ev.active && (
          <p className={s.warn}>
            <CircleAlert aria-hidden />
            이벤트가 닫혀 있으면 QR을 찍어도 들어올 수 없어요. 위에서 이벤트를 먼저 열어주세요.
          </p>
        )}
        <div className={es.links}>
          <LinkRow label="매장 소개 링크" url={storePageUrl(storeId)} />
          <LinkRow label="테이블 QR 모음" url={appUrl(`#/tables/${storeId}`)} />
          <p className={s.hint}>
            테이블 QR 주소는 가게마다, 테이블마다 달라요. 주소 끝에 #/qr/{storeId}/테이블번호가 붙어요.
          </p>
        </div>
        <ul className={es.qrGrid}>
          {tables.map((t, i) => (
            <li key={t.no} className={es.qrItem}>
              <QrCard storeName={store.name} tableNo={t.no} src={images[urls[i]]} />
              <div className={es.qrFoot}>
                {participating.has(t.no) ? <Pill className={es.busy}>참여 중</Pill> : <span className={s.hint}>{t.seats}인석</span>}
                <a className={es.tryLink} href={urls[i]} target="_blank" rel="noopener noreferrer">
                  이 QR로 입장해보기
                  <ExternalLink aria-hidden />
                  <span className="sr-only">(새 창)</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      {IS_LIVE && <ResetPanel storeId={storeId} />}

      <PrintSheet storeName={store.name} tables={tables} urls={urls} images={images} />

      <Sheet open={askClose} onClose={() => setAskClose(false)} title="이벤트를 닫을까요?">
        <div className={s.sheetBody}>
          <p>
            닫으면 새 테이블은 QR로 들어올 수 없어요. 지금 참여 중인 {participating.size}테이블은 그대로 트리에 남아요. 언제든 다시 열 수 있어요.
          </p>
          <div className={s.sheetActions}>
            <Button variant="ghost" onClick={() => setAskClose(false)}>
              그대로 두기
            </Button>
            <Button variant="berry" icon={<Power />} onClick={closeEvent}>
              이벤트 닫기
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

// ───────── 매장 정보 (이름·주소·지도 좌표·테이블 수) ─────────

type StoreInfoPatch = Parameters<typeof actions.updateStoreInfo>[1]
const TEXT_KEYS = ['name', 'category', 'area', 'address', 'hours'] as const
type TextKey = (typeof TEXT_KEYS)[number]
type InfoDraft = Record<TextKey | 'lat' | 'lng', string>

const infoOf = (st: Store): InfoDraft => ({
  name: st.name,
  category: st.category,
  area: st.area,
  address: st.address,
  hours: st.hours,
  lat: String(st.geo.lat),
  lng: String(st.geo.lng),
})
const sameInfo = (a: InfoDraft, b: InfoDraft) => [...TEXT_KEYS, 'lat', 'lng'].every((k) => a[k as keyof InfoDraft] === b[k as keyof InfoDraft])

/** 빈 칸이거나 범위를 벗어나면 undefined */
function parseCoord(v: string, min: number, max: number): number | undefined {
  const t = v.trim()
  if (!t) return undefined
  const n = Number(t)
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined
}

const osmUrl = (lat: number, lng: number) => {
  const la = lat.toFixed(6)
  const lo = lng.toFixed(6)
  return `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=17/${la}/${lo}`
}

function StoreInfoPanel({ store, busy }: { store: Store; busy: Set<number> }) {
  const base = infoOf(store)
  const [draft, setDraft] = useState(base)
  const [seen, setSeen] = useState(base)
  if (!sameInfo(seen, base)) {
    // 다른 기기에서 바뀌었을 때, 고치던 중이 아니면 새 값을 따라간다
    setSeen(base)
    if (sameInfo(draft, seen)) setDraft(base)
  }
  const [error, setError] = useState<string>()
  const [tableError, setTableError] = useState<string>()
  const id = useId()

  const clean = Object.fromEntries(TEXT_KEYS.map((k) => [k, draft[k].trim()])) as Record<TextKey, string>
  const lat = parseCoord(draft.lat, -90, 90)
  const lng = parseCoord(draft.lng, -180, 180)
  const geoChanged = lat !== undefined && lng !== undefined ? lat !== store.geo.lat || lng !== store.geo.lng : draft.lat !== base.lat || draft.lng !== base.lng
  const dirty = TEXT_KEYS.some((k) => clean[k] !== store[k]) || geoChanged
  const count = store.tables.length
  const maxBusy = busy.size ? Math.max(...busy) : 0

  const set = (k: keyof InfoDraft, v: string) => setDraft((d) => ({ ...d, [k]: v }))
  const fail = (msg: string) => {
    setError(msg)
    toast(msg, 'error')
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!clean.name) return fail('매장 이름을 적어주세요.')
    if (lat === undefined) return fail('위도는 -90에서 90 사이의 숫자로 적어주세요. 예: 37.5563')
    if (lng === undefined) return fail('경도는 -180에서 180 사이의 숫자로 적어주세요. 예: 126.9236')
    const patch: StoreInfoPatch = {}
    for (const k of TEXT_KEYS) if (clean[k] !== store[k]) patch[k] = clean[k]
    if (lat !== store.geo.lat || lng !== store.geo.lng) patch.geo = { lat, lng }
    if (Object.keys(patch).length === 0) return
    const r = actions.updateStoreInfo(store.id, patch)
    if (!r.ok) return fail(r.error)
    setError(undefined)
    setDraft({ ...clean, lat: String(lat), lng: String(lng) })
    toast('매장 정보를 저장했어요', 'success')
  }
  const undo = () => {
    setDraft(base)
    setError(undefined)
  }
  const setCount = (n: number) => {
    const r = actions.setTableCount(store.id, n)
    if (!r.ok) {
      setTableError(r.error)
      toast(r.error, 'error')
      return
    }
    setTableError(undefined)
  }

  const text = (k: TextKey, label: string, placeholder: string, max: number, wide?: boolean) => (
    <div className={cx(wide && es.infoWide)}>
      <Field label={label} htmlFor={`${id}-${k}`}>
        <input
          id={`${id}-${k}`}
          className={inputClass}
          value={draft[k]}
          maxLength={max}
          placeholder={placeholder}
          aria-invalid={k === 'name' && !!error && !clean.name ? true : undefined}
          onChange={(e) => set(k, e.target.value)}
        />
      </Field>
    </div>
  )

  return (
    <Panel title="매장 정보" sub="손님 지도와 매장 소개, 매장 스크린에 보이는 정보예요. 고친 뒤 저장하기를 눌러주세요.">
      <form className={es.infoForm} onSubmit={save} noValidate>
        <div className={es.infoGrid}>
          {text('name', '매장 이름', '예: 술로지옥', 20)}
          {text('category', '분류', '예: 이자카야', 20)}
          {text('area', '동네', '예: 연남동', 20)}
          {text('hours', '영업시간', '예: 18:00 – 24:00', 30)}
          {text('address', '주소', '예: 서울 마포구 연남로 1', 60, true)}
        </div>

        <fieldset className={es.geo}>
          <legend className={es.geoLegend}>지도 위치</legend>
          <p className={s.hint}>지도 앱에서 가게 자리를 길게 누르면 위도와 경도가 보여요. 숫자를 넣고 지도에서 맞는지 확인해 보세요.</p>
          <div className={es.geoRow}>
            <Field label="위도" htmlFor={`${id}-lat`}>
              <input
                id={`${id}-lat`}
                className={cx(inputClass, es.coord)}
                type="number"
                step="any"
                inputMode="decimal"
                value={draft.lat}
                placeholder="37.5563"
                aria-invalid={lat === undefined ? true : undefined}
                onChange={(e) => set('lat', e.target.value)}
              />
            </Field>
            <Field label="경도" htmlFor={`${id}-lng`}>
              <input
                id={`${id}-lng`}
                className={cx(inputClass, es.coord)}
                type="number"
                step="any"
                inputMode="decimal"
                value={draft.lng}
                placeholder="126.9236"
                aria-invalid={lng === undefined ? true : undefined}
                onChange={(e) => set('lng', e.target.value)}
              />
            </Field>
            {lat !== undefined && lng !== undefined ? (
              <a className={es.mapLink} href={osmUrl(lat, lng)} target="_blank" rel="noopener noreferrer">
                <MapPin aria-hidden />
                지도에서 확인하기
                <ExternalLink aria-hidden />
                <span className="sr-only">(새 창)</span>
              </a>
            ) : (
              <p className={es.mapOff}>위도와 경도를 숫자로 넣으면 지도에서 확인할 수 있어요.</p>
            )}
          </div>
        </fieldset>

        {error && (
          <p className={s.warn} role="alert">
            <CircleAlert aria-hidden />
            {error}
          </p>
        )}
        <div className={es.infoActions}>
          <Button type="submit" variant="pine" disabled={!dirty}>
            매장 정보 저장하기
          </Button>
          {dirty && (
            <Button variant="ghost" onClick={undo}>
              되돌리기
            </Button>
          )}
        </div>
      </form>

      <hr className="seam" />

      <div className={es.countRow}>
        <div className={es.countText}>
          <p className={es.countLabel}>테이블 수</p>
          <p className={s.hint}>
            1번부터 {count}번 테이블까지 QR이 만들어져요. 줄이면 뒤 번호부터 빠지고, 바로 적용돼요.
          </p>
          {maxBusy > 0 && (
            <p className={s.hint}>
              지금 {maxBusy}번 테이블까지 참여 중이라 {maxBusy}개보다 적게 줄일 수 없어요.
            </p>
          )}
        </div>
        <Stepper label="테이블 수" value={count} min={1} max={MAX_TABLES} unit="개" onChange={setCount} />
      </div>
      {tableError && (
        <p className={s.warn} role="alert">
          <CircleAlert aria-hidden />
          {tableError}
        </p>
      )}
    </Panel>
  )
}

// ───────── 라이브 전용: 테스트 데이터 지우기 ─────────

function ResetPanel({ storeId }: { storeId: string }) {
  const db = useDB((st) => st.db)
  const counts = useMemo(
    () => ({
      groups: Object.values(db.groups).filter((g) => g.active && g.storeId === storeId).length,
      notes: Object.values(db.notes).filter((n) => n.storeId === storeId).length,
      chats: Object.values(db.rooms).filter((r) => r.storeId === storeId).length,
      coupons: Object.keys(db.coupons).length,
      orders: db.orders.filter((o) => o.storeId === storeId).length,
      notis: Object.keys(db.notis).length,
    }),
    [db, storeId],
  )
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const busyRef = useRef(false)
  const pinId = useId()

  // Sheet 는 onClose 가 바뀌면 다시 포커스를 잡으므로 안정된 함수를 넘긴다 (PIN 입력 중 포커스 유지)
  const close = useCallback(() => {
    if (busyRef.current) return
    setOpen(false)
    setPin('')
    setError(undefined)
  }, [])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(undefined)
    const r = await resetLive(pin.trim() || undefined)
    busyRef.current = false
    setBusy(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setOpen(false)
    setPin('')
    toast('테스트 데이터를 지웠어요. 깨끗한 상태로 시작해요', 'success')
  }

  return (
    <Panel
      className={es.danger}
      title="테스트 데이터 지우기"
      sub="행사 전에 시험해 본 기록을 지우고 깨끗한 상태로 시작해요. 연결된 모든 폰과 매장 스크린에서 바로 사라지고, 되돌릴 수 없어요."
    >
      <div className={es.resetGrid}>
        <div className={es.resetBox}>
          <p className={es.resetHead}>지워지는 것</p>
          <ul className={es.resetList}>
            <li>
              참여 테이블 <b className="num">{counts.groups}테이블</b>
            </li>
            <li>
              트리 쪽지 <b className="num">{counts.notes}장</b>
            </li>
            <li>
              채팅 <b className="num">{counts.chats}개</b>
            </li>
            <li>
              쿠폰 <b className="num">{counts.coupons}장</b>
            </li>
            <li>
              주문 <b className="num">{counts.orders}건</b>
            </li>
            <li>
              알림 <b className="num">{counts.notis}개</b>
            </li>
            <li>활동 기록과 손님이 올린 사진</li>
          </ul>
        </div>
        <div className={cx(es.resetBox, es.resetKeep)}>
          <p className={es.resetHead}>그대로 남는 것</p>
          <ul className={es.resetList}>
            <li>매장 정보, 지도 위치, 테이블 수</li>
            <li>메뉴와 메뉴별 크레딧</li>
            <li>쿠폰 설정</li>
            <li>채팅과 크레딧 정책</li>
            <li>홍보 문구와 트리 이벤트 설정</li>
          </ul>
        </div>
      </div>
      <div>
        <Button variant="berry" icon={<Trash2 />} onClick={() => setOpen(true)}>
          테스트 데이터 지우기
        </Button>
      </div>

      <Sheet open={open} onClose={close} title="테스트 데이터를 지울까요?">
        <form className={s.sheetBody} onSubmit={submit}>
          <p>
            참여 중인 {counts.groups}테이블과 쪽지 {counts.notes}장, 채팅 {counts.chats}개, 쿠폰 {counts.coupons}장, 주문 {counts.orders}건, 알림이 모든 폰에서 사라져요. 매장 정보와 메뉴, 쿠폰 설정, 정책은 남아요.
          </p>
          <Field label="관리자 PIN (선택)" htmlFor={pinId} hint="서버에 PIN을 정해 두었다면 입력해 주세요. 정하지 않았다면 비워 두세요.">
            <input
              id={pinId}
              className={inputClass}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={32}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
            />
          </Field>
          {error && (
            <p className={s.warn} role="alert">
              <CircleAlert aria-hidden />
              {error}
            </p>
          )}
          <div className={s.sheetActions}>
            <Button variant="ghost" onClick={close} disabled={busy}>
              그대로 두기
            </Button>
            <Button type="submit" variant="berry" icon={<Trash2 />} disabled={busy}>
              {busy ? '지우는 중이에요' : '모두 지우기'}
            </Button>
          </div>
        </form>
      </Sheet>
    </Panel>
  )
}

function LinkRow({ label, url }: { label: string; url: string }) {
  const id = useId()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast('링크를 복사했어요', 'success')
    } catch {
      toast('복사하지 못했어요. 주소 칸을 눌러 직접 복사해주세요.', 'error')
    }
  }
  return (
    <div className={es.linkRow}>
      <label htmlFor={id} className={es.linkLabel}>
        {label}
      </label>
      <input id={id} className={cx(inputClass, es.linkInput)} value={url} readOnly onFocus={(e) => e.currentTarget.select()} />
      <Button variant="snow" icon={<Copy />} onClick={copy}>
        링크 복사하기
      </Button>
    </div>
  )
}

function QrCard({ storeName, tableNo, src, print }: { storeName: string; tableNo: number; src?: string; print?: boolean }) {
  return (
    <div className={print ? es.printCard : es.qrCard}>
      <p className={es.qrStore}>{storeName}</p>
      <p className={es.qrNo}>
        <span>{tableNo}</span>번 테이블
      </p>
      <div className={es.qrImg}>
        {src ? <img src={src} alt={print ? '' : `${tableNo}번 테이블 입장 QR`} /> : <span className={es.qrLoading}>QR 만드는 중</span>}
      </div>
      <p className={es.qrCaption}>QR을 찍고 우리 테이블 트리에 들어와요</p>
    </div>
  )
}

/** 인쇄할 때만 보이는 QR 카드 시트. body 바로 아래에 붙여 앱 화면과 따로 인쇄된다. */
function PrintSheet({ storeName, tables, urls, images }: { storeName: string; tables: TableSpot[]; urls: string[]; images: Record<string, string> }) {
  return createPortal(
    <div className={cx(es.printSheet, 'tt-admin-print-sheet')} aria-hidden>
      <div className={es.printHead}>
        <b>{storeName} 테이블 QR</b>
        <span>점선을 따라 잘라 테이블마다 붙여주세요</span>
      </div>
      <div className={es.printGrid}>
        {tables.map((t, i) => (
          <QrCard key={t.no} print storeName={storeName} tableNo={t.no} src={images[urls[i]]} />
        ))}
      </div>
    </div>,
    document.body,
  )
}

// ───────── 미니 트리 (테마 미리보기) ─────────

const TREE: Record<TreeTheme, { leaf: [string, string, string]; edge?: string; balls: string[]; star: string; trunk: string; glow: string; garland?: string }> = {
  classic: { leaf: ['#3e9a6c', '#2e7a57', '#256a4b'], balls: ['#d63447', '#ffc447', '#fff7f2', '#d63447'], star: '#ffc447', trunk: '#8a5a3c', glow: '#fff0c8' },
  snow: { leaf: ['#ffffff', '#f4faf7', '#eaf5f0'], edge: '#c9e0d6', balls: ['#86bfe8', '#ff9fb6', '#c9b2ff', '#86bfe8'], star: '#ffd86b', trunk: '#a5806f', glow: '#e3f0fa' },
  gold: { leaf: ['#2f7556', '#245f45', '#1d4f39'], balls: ['#ffc447', '#fff0c8', '#e09e18', '#ffc447'], star: '#ffc447', trunk: '#6d4334', glow: '#ffe6a1', garland: '#ffd86b' },
}

const TIERS: { pts: [number, number][]; y: number; x0: number; x1: number }[] = [
  { pts: [[40, 40], [10, 78], [70, 78]], y: 78, x0: 12, x1: 68 },
  { pts: [[40, 27], [16, 58], [64, 58]], y: 58, x0: 18, x1: 62 },
  { pts: [[40, 15], [23, 40], [57, 40]], y: 40, x0: 25, x1: 55 },
]

const BALLS: [number, number][] = [
  [31, 35], [47, 33], [25, 53], [41, 51], [56, 54], [19, 72], [34, 70], [50, 73], [62, 70],
]

function starPoints(cx: number, cy: number, R: number, r: number): string {
  const out: string[] = []
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r : R
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    out.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`)
  }
  return out.join(' ')
}

function MiniTree({ theme, className }: { theme: TreeTheme; className?: string }) {
  const t = TREE[theme]
  return (
    <svg className={className} viewBox="0 0 80 96" aria-hidden>
      <circle cx="40" cy="52" r="36" fill={t.glow} opacity=".85" />
      <rect x="35" y="78" width="10" height="12" rx="3" fill={t.trunk} />
      {TIERS.map((tier, i) => {
        const pts = tier.pts.map((p) => p.join(',')).join(' ')
        const color = t.leaf[i]
        const fluff: number[] = []
        for (let x = tier.x0; x <= tier.x1; x += 7) fluff.push(x)
        return (
          <g key={i}>
            {t.edge && <polygon points={pts} fill={t.edge} stroke={t.edge} strokeWidth="10" strokeLinejoin="round" />}
            <polygon points={pts} fill={color} stroke={color} strokeWidth="7" strokeLinejoin="round" />
            {/* 아래 가장자리 털 방울 */}
            {fluff.map((x) => (
              <circle key={x} cx={x} cy={tier.y + 2} r="4.2" fill={color} />
            ))}
          </g>
        )
      })}
      {t.garland && (
        <g fill="none" stroke={t.garland} strokeWidth="2.2" strokeLinecap="round" strokeDasharray="0.1 4.2">
          <path d="M22 50 Q40 60 60 47" />
          <path d="M16 68 Q40 80 66 64" />
        </g>
      )}
      {BALLS.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="3.8" fill={t.balls[i % t.balls.length]} />
          <circle cx={x - 1.2} cy={y - 1.3} r="1.1" fill="#fff" opacity=".75" />
        </g>
      ))}
      <polygon points={starPoints(40, 12, 9, 4)} fill={t.star} stroke={t.star} strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  )
}
