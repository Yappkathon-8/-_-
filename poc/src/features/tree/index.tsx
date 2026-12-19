// 트리 화면 (/s/:storeId/tree) — 3D 트리가 주인공. 화면 위 HUD 는 최소로 (예원 문제2).
// 오너먼트 = 테이블 하나 (시우: 누르면 바텀시트에서 소개 보고 바로 채팅, 이전/다음으로 계속 둘러보기).
// 쪽지 = 공개 쪽지 (초안 D2, 성빈 S6), 별 = AI 산타 (시우 W9).
// '?compose=1' 로 들어오면 (QR 등록 직후) 쪽지 쓰기 시트가 바로 열린다 (예원).

import { Heart, PenLine, Sparkles, StickyNote, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, Empty } from '../../components/ui'
import { activeGroups, notesOf, storeLive } from '../../domain/selectors'
import type { Group } from '../../domain/types'
import { useDB, useMe } from '../../store/useDB'
import { NOTE_SLOTS, TreeStage, type StageNote, type StageOrnament } from '../../three/TreeStage'
import { AppealSheet } from '../entry'
import { TableSheet } from './TableSheet'
import { ComposeSheet, NoteListSheet, NoteSheet, SantaSheet } from './TreeSheets'
import s from './tree.module.css'

export type TreeSel =
  | { kind: 'ornament'; id: string }
  | { kind: 'note'; id: string }
  | { kind: 'compose'; toTable?: number }
  | { kind: 'santa' }
  | { kind: 'notes' }

export function TreePage() {
  const { storeId = '' } = useParams()
  const me = useMe()
  if (!me) {
    return (
      <div className={s.empty}>
        <Empty title="테이블에 먼저 앉아 주세요">테이블 QR을 찍으면 트리에 우리 오너먼트를 걸 수 있어요.</Empty>
      </div>
    )
  }
  return <Tree storeId={storeId} me={me} />
}

const seenKey = (id: string) => `tt-santa-seen:${id}`

/** 어필 모달을 한 번이라도 채웠는지 (사진, 인원, 소개 중 하나라도) */
function hasAppeal(g: Group) {
  return !!g.photo || g.members.length > 0 || !!(g.intro ?? '').trim()
}

function Tree({ storeId, me }: { storeId: string; me: Group }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const [sel, setSel] = useState<TreeSel | null>(null)
  const [appealOpen, setAppealOpen] = useState(false)
  const [params, setParams] = useSearchParams()
  const [santaSeen, setSantaSeen] = useState(() => {
    try {
      return localStorage.getItem(seenKey(me.id)) === '1'
    } catch {
      return false
    }
  })

  // 알림에서 온 '?note=<id>' → 그 쪽지를 바로 연다
  const noteParam = params.get('note')
  useEffect(() => {
    if (noteParam) setSel({ kind: 'note', id: noteParam })
  }, [noteParam])

  // 등록 직후 '?compose=1' → 쪽지 쓰기를 바로 열고 주소에서는 지운다
  const composeParam = params.get('compose')
  useEffect(() => {
    if (!composeParam) return
    setSel({ kind: 'compose' })
    const next = new URLSearchParams(params)
    next.delete('compose')
    setParams(next, { replace: true })
  }, [composeParam, params, setParams])

  const close = useCallback(() => {
    setSel(null)
    if (params.has('note')) {
      const next = new URLSearchParams(params)
      next.delete('note')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  const openAppeal = useCallback(() => setAppealOpen(true), [])
  const closeAppeal = useCallback(() => setAppealOpen(false), [])

  const groups = useMemo(() => activeGroups(db, storeId), [db, storeId])
  const notes = useMemo(() => notesOf(db, storeId), [db, storeId])
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])

  const ornaments = useMemo<StageOrnament[]>(
    () =>
      groups.map((g) => ({
        id: g.id,
        tableNo: g.tableNo,
        shape: g.ornament.shape,
        color: g.ornament.color,
        mine: g.id === me.id,
        at: g.createdAt,
      })),
    [groups, me.id],
  )

  // 최근 16장만 트리에. 전체 순번 % 16 이라 새 쪽지가 와도 기존 쪽지 자리는 그대로다.
  const stageNotes = useMemo<StageNote[]>(() => {
    const start = Math.max(0, notes.length - NOTE_SLOTS)
    return notes.slice(start).map((n, i) => ({ id: n.id, paper: n.paper, slot: (start + i) % NOTE_SLOTS, at: n.createdAt }))
  }, [notes])

  const slots = useMemo(() => {
    const maxNo = Math.max(0, ...groups.map((g) => g.tableNo))
    return Math.max(store?.tables.length ?? 0, maxNo, 1)
  }, [groups, store])

  const openSanta = useCallback(() => {
    setSel({ kind: 'santa' })
    setSantaSeen(true)
    try {
      localStorage.setItem(seenKey(me.id), '1')
    } catch {
      /* 저장 못 해도 괜찮다 */
    }
  }, [me.id])
  const openTable = useCallback((id: string) => setSel({ kind: 'ornament', id }), [])
  const openNote = useCallback((id: string) => setSel({ kind: 'note', id }), [])
  const openCompose = useCallback((toTable?: number) => setSel({ kind: 'compose', toTable }), [])
  const onTree = useCallback(() => setSel({ kind: 'compose' }), [])

  if (!store) {
    return (
      <div className={s.empty}>
        <Empty title="매장을 찾지 못했어요">QR을 다시 찍어 주세요.</Empty>
      </div>
    )
  }

  const others = groups.length - 1
  const appealed = hasAppeal(me)

  return (
    <div className={s.page}>
      <div className={s.stage}>
        <TreeStage
          ornaments={ornaments}
          notes={stageNotes}
          slots={slots}
          mood="day"
          starHint={!santaSeen}
          hintStar={santaSeen ? undefined : 'AI 산타 추천'}
          paused={sel !== null || appealOpen}
          onOrnament={openTable}
          onNote={openNote}
          onTree={onTree}
          onStar={openSanta}
        />

        {/* 위: 한 줄 숫자 + 쪽지 모아보기 */}
        <div className={s.hudTop}>
          <div className={s.topRow}>
            <div className={s.stats}>
              <span className={s.stat}>
                <Users size={16} aria-hidden />
                솔로 <b className="num">{live.soloGroups}</b>팀<span className="sr-only"> 참여 중</span>
              </span>
              <span className={s.statLine} aria-hidden />
              <span className={s.stat}>
                <Heart size={16} aria-hidden />
                오늘 <b className="num">{live.matchesToday}</b>쌍<span className="sr-only"> 매칭</span>
              </span>
              <Mark items={['W4', 'D1', 'S5', 'H9', 'Y1', 'Y3']} />
            </div>
            <button className={s.notesBtn} onClick={() => setSel({ kind: 'notes' })} aria-label={`쪽지 모아보기, ${notes.length}장`}>
              <StickyNote size={18} aria-hidden />
              쪽지 <b className="num">{notes.length}</b>
            </button>
          </div>
          {!appealed && (
            <button className={s.appealChip} onClick={openAppeal}>
              <Sparkles size={16} aria-hidden />
              우리 테이블 어필하기
            </button>
          )}
        </div>

        <Mark items={['H3', 'H4', 'W5']} float style={{ top: 120, right: 12 }} />

        {/* 아래: 힌트 한 줄 + 쪽지 쓰기 */}
        <div className={s.hudBottom}>
          <p className={s.hint}>
            {others > 0 ? '오너먼트를 누르면 그 테이블 소개가 보여요' : '다른 테이블이 들어오면 오너먼트가 걸려요'}
          </p>
          <div className={s.fabRow}>
            <Button variant="berry" size="l" className={s.fab} icon={<PenLine size={20} />} onClick={() => openCompose()}>
              쪽지 쓰기
            </Button>
            <Mark items={['S6', 'D2']} />
          </div>
        </div>
      </div>

      <TableSheet
        open={sel?.kind === 'ornament'}
        groupId={sel?.kind === 'ornament' ? sel.id : undefined}
        groups={groups}
        me={me}
        storeId={storeId}
        onClose={close}
        onNavigate={openTable}
        onCompose={openCompose}
        onAppeal={openAppeal}
      />
      <NoteSheet open={sel?.kind === 'note'} noteId={sel?.kind === 'note' ? sel.id : undefined} me={me} onClose={close} onOpenTable={openTable} />
      <ComposeSheet
        open={sel?.kind === 'compose'}
        initialTo={sel?.kind === 'compose' ? sel.toTable : undefined}
        me={me}
        groups={groups}
        onClose={close}
        onAppeal={openAppeal}
      />
      <SantaSheet open={sel?.kind === 'santa'} me={me} storeId={storeId} onClose={close} onOpenTable={openTable} onAppeal={openAppeal} />
      <NoteListSheet open={sel?.kind === 'notes'} notes={notes} me={me} onClose={close} onOpen={openNote} onCompose={() => openCompose()} />
      {/* 다른 시트 위에 겹쳐 열리도록 마지막에 둔다 */}
      <AppealSheet open={appealOpen} onClose={closeAppeal} />
    </div>
  )
}
