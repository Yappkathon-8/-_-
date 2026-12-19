// 매장 TV 화면 (/screen/:storeId) — 대현 H3: 가게 화면에 크리스마스 트리.
// 따뜻한 코코아 밤(.night) 위에 저절로 도는 트리, 실시간 숫자(시우 W19), 공개 쪽지, 합석 축하, 입장 QR.
// 큰 TV 에서는 한 화면에 고정되고 양옆 칸이 넘치면 칸 안에서 스크롤된다. 낮은·좁은 화면에서는 페이지 전체가 스크롤된다.
// 입장 QR 은 테이블 QR 모음(#/tables/:storeId)으로 간다 — 찍고 내 테이블 번호를 누르면 바로 들어온다.

import { ChevronLeft, Heart, QrCode, Snowflake, Sparkles, Users } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { appUrl } from '../../app/mode'
import { Empty, GenderBar } from '../../components/ui'
import { activeGroups, notesOf, storeLive } from '../../domain/selectors'
import type { Match, NotePaper } from '../../domain/types'
import { ago, useNow } from '../../lib/time'
import { useDB } from '../../store/useDB'
import { NOTE_SLOTS, TreeStage, type StageNote, type StageOrnament } from '../../three/TreeStage'
import css from './Screen.module.css'

const PAPER_CLASS: Record<NotePaper, string> = {
  kraft: css.kraft,
  snow: css.snow,
  berry: css.berry,
  pine: css.pine,
}

interface Banner {
  key: string
  a: number
  b: number
}

export function ScreenPage() {
  const { storeId = '' } = useParams()
  const db = useDB((s) => s.db)
  const store = db.stores[storeId]
  const now = useNow(15000)

  const groups = useMemo(() => activeGroups(db, storeId), [db, storeId])
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])
  const notes = useMemo(() => notesOf(db, storeId), [db, storeId])

  const ornaments = useMemo<StageOrnament[]>(
    () => groups.map((g) => ({ id: g.id, tableNo: g.tableNo, shape: g.ornament.shape, color: g.ornament.color, at: g.createdAt })),
    [groups],
  )
  const stageNotes = useMemo<StageNote[]>(
    () => notes.slice(-NOTE_SLOTS).map((n, i) => ({ id: n.id, paper: n.paper, slot: i % NOTE_SLOTS, at: n.createdAt })),
    [notes],
  )
  const recentNotes = useMemo(() => notes.slice(-12).reverse(), [notes])

  // 이 매장에서 새 합석이 생기면 축하 배너
  const storeMatches = useMemo<Match[]>(
    () => Object.values(db.matches).filter((m) => m.storeId === storeId).sort((a, b) => a.at - b.at),
    [db.matches, storeId],
  )
  const seen = useRef<Set<string> | null>(null)
  const [banner, setBanner] = useState<Banner | null>(null)
  const [celebrate, setCelebrate] = useState(0)
  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(storeMatches.map((m) => m.id))
      return
    }
    const fresh = storeMatches.filter((m) => !seen.current!.has(m.id))
    if (fresh.length === 0) return
    for (const m of fresh) seen.current.add(m.id)
    const m = fresh[fresh.length - 1]
    setBanner({ key: m.id, a: db.groups[m.a]?.tableNo ?? 0, b: db.groups[m.b]?.tableNo ?? 0 })
    setCelebrate((c) => c + 1)
  }, [storeMatches, db.groups])
  useEffect(() => {
    if (!banner) return
    const t = window.setTimeout(() => setBanner(null), 7000)
    return () => window.clearTimeout(t)
  }, [banner])

  // 입장 QR — 테이블 QR 모음으로 (찍고 내 테이블을 고른다)
  const [qr, setQr] = useState('')
  const joinUrl = appUrl(`#/tables/${storeId}`)
  useEffect(() => {
    let alive = true
    QRCode.toDataURL(joinUrl, { margin: 1, width: 320, color: { dark: '#4A2B22', light: '#FFFFFF' } })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(''))
    return () => {
      alive = false
    }
  }, [joinUrl])

  if (!store) {
    return (
      <div className={`night ${css.page} ${css.missing}`}>
        <Empty title="매장을 찾지 못했어요" action={<Link to="/admin" className={css.back}>관리자로 돌아가기</Link>}>
          주소의 매장 번호를 확인해 주세요.
        </Empty>
      </div>
    )
  }

  return (
    <div className={`night ${css.page}`}>
      <Link to={`/admin/${storeId}`} className={css.back}>
        <ChevronLeft size={14} aria-hidden />
        관리자로 돌아가기
      </Link>

      <aside className={css.left}>
        <header className={css.brand}>
          <span className={css.brandIcon}>
            <Snowflake size={22} aria-hidden />
          </span>
          <div>
            <p className={css.event}>{store.event.active ? store.event.name : '테이블 트리'}</p>
            <h1 className={`display ${css.storeName}`}>{store.name}</h1>
          </div>
        </header>

        <section className={css.liveCard}>
          <div className={css.markRow}>
            <Mark items={['W19', 'S4', 'S3']} />
          </div>
          <Heart className={css.liveHeart} size={34} fill="currentColor" aria-hidden />
          <p className={css.copy}>
            오늘 이곳에서 <strong className={`num ${css.big}`}>{live.matchesToday}</strong>쌍이 매칭됐어요!
          </p>
          <p className={css.copy}>
            현재 <strong className={`num ${css.big} ${css.pineNum}`}>{live.soloGroups}</strong>팀의 솔로가 참여하고 있어요.
          </p>
          <div className={css.gender}>
            <span className={css.genderLabel}>
              <Users size={16} aria-hidden /> 성비
            </span>
            <GenderBar male={live.male} female={live.female} />
          </div>
        </section>

        <section className={css.qrCard}>
          <div className={css.qrHead}>
            <QrCode size={18} aria-hidden />
            <span>QR을 찍고 트리에 참여하세요</span>
            <Mark items={['D1', 'H1']} />
          </div>
          <div className={css.qrBox}>{qr ? <img src={qr} alt={`${store.name} 테이블 QR 모음으로 가는 QR`} /> : <span className={css.qrWait} />}</div>
          <p className={css.qrNote}>내 테이블 번호를 누르면 바로 들어와요</p>
        </section>
      </aside>

      <main className={css.center}>
        <div className={css.stage}>
          <TreeStage
            ornaments={ornaments}
            notes={stageNotes}
            slots={store.tables.length}
            mood="night"
            bloom
            interactive={false}
            celebrate={celebrate}
            snow={420}
            spin={0.12}
          />
          <Mark items={['H3', 'S5', 'H9']} float style={{ top: 12, right: 12 }} />
        </div>
      </main>

      <aside className={css.right}>
        <h2 className={`display ${css.notesTitle}`}>
          <Sparkles size={20} aria-hidden /> 트리에 걸린 쪽지
        </h2>
        {recentNotes.length === 0 ? (
          <p className={css.noNotes}>첫 쪽지를 기다리고 있어요. 트리에 마음을 걸어 보세요!</p>
        ) : (
          <ol className={css.notes}>
            {recentNotes.map((n, i) => (
              <li key={n.id} className={`${css.note} ${PAPER_CLASS[n.paper]}`} style={{ animationDelay: `${Math.min(i, 5) * 120}ms` }}>
                <span className={css.pin} aria-hidden />
                {n.toTable != null && <p className={css.to}>{n.toTable}번 테이블에게</p>}
                <p className={css.noteText}>{n.text}</p>
                <p className={css.from}>
                  {n.showTable ? `${n.fromTable}번 테이블` : '익명'}
                  <span className={css.ago}>{ago(n.createdAt, now)}</span>
                </p>
              </li>
            ))}
          </ol>
        )}
      </aside>

      {banner && (
        <div key={banner.key} className={css.banner} role="status">
          <Heart size={30} fill="currentColor" aria-hidden className={css.bannerHeart} />
          <span className="display">
            {banner.a}번 테이블 <Heart size={22} fill="currentColor" aria-label="와" className={css.inlineHeart} /> {banner.b}번 테이블 합석!
          </span>
        </div>
      )}
    </div>
  )
}
