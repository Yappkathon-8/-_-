// 이벤트 개설 + 테이블 QR (시우 W12·W0, 예원 Y7, 대현 H1·H2, 초안 D1).
// QR 은 브라우저에서 바로 만들고, 인쇄할 때는 QR 카드만 종이에 나온다.

import { CircleAlert, Copy, ExternalLink, Power, Printer, Sparkles } from 'lucide-react'
import { useId, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, cx, Field, inputClass, Pill, Sheet } from '../../components/ui'
import { activeGroups } from '../../domain/selectors'
import type { TableSpot, TreeTheme } from '../../domain/types'
import { hm } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './admin.module.css'
import es from './event.module.css'
import { storePageUrl, tableQrUrl, useQrImages } from './qr'
import { EventStatus, PageHead, Panel, ro } from './shared'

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
        title="이벤트 개설"
        marks={['W12']}
        sub="오늘 이 매장의 크리스마스 트리 이벤트를 열고, 테이블마다 붙일 QR을 만들어요."
        aside={<EventStatus storeId={storeId} />}
      />

      <Panel title="트리 이벤트" marks={['W0']}>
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
        <p className={es.w0}>이벤트를 열면 이 매장이 오늘 하루 솔로들의 만남 공간이 돼요.</p>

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

      <Panel
        title="테이블 QR 발급"
        marks={['H1', 'H2', 'D1']}
        sub="테이블마다 QR을 붙여두면 손님이 테이블오더 QR처럼 찍고 바로 이 매장 트리로 들어와요. ‘이 QR로 입장해보기’는 새 창에서 열려서 다른 손님 폰처럼 입장해볼 수 있어요."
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
