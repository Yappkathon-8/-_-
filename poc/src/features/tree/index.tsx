// 트리 화면 (/s/:storeId/tree) — 3D 트리가 주인공.
// 오너먼트 = 테이블 어필(대현 H3·H4, 시우 W5), 쪽지 = 공개 쪽지(초안 D2, 성빈 S6), 별 = AI 산타(시우 W9).

import { Gift, List, MessageCircle, Snowflake, Sparkles, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, Empty } from '../../components/ui'
import { activeGroups, notesOf, storeLive } from '../../domain/selectors'
import type { Group } from '../../domain/types'
import { useDB, useMe } from '../../store/useDB'
import { NOTE_SLOTS, TreeStage, type StageNote, type StageOrnament } from '../../three/TreeStage'
import { ComposeSheet, NoteListSheet, NoteSheet, OrnamentSheet, SantaSheet } from './TreeSheets'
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

function Tree({ storeId, me }: { storeId: string; me: Group }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const [sel, setSel] = useState<TreeSel | null>(null)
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

  const close = useCallback(() => {
    setSel(null)
    if (params.has('note')) {
      const next = new URLSearchParams(params)
      next.delete('note')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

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
  const onOrnament = useCallback((id: string) => setSel({ kind: 'ornament', id }), [])
  const onNote = useCallback((id: string) => setSel({ kind: 'note', id }), [])
  const onTree = useCallback(() => setSel({ kind: 'compose' }), [])

  if (!store) {
    return (
      <div className={s.empty}>
        <Empty title="매장을 찾지 못했어요">QR을 다시 찍어 주세요.</Empty>
      </div>
    )
  }

  return (
    <div className={s.page}>
      <div className={s.stage}>
        <TreeStage
          ornaments={ornaments}
          notes={stageNotes}
          slots={slots}
          mood="day"
          starHint={!santaSeen}
          hintStar={santaSeen ? undefined : '별을 눌러봐요'}
          hintTree={notes.length === 0 ? '여기 쪽지를 걸어요' : undefined}
          paused={sel !== null}
          onOrnament={onOrnament}
          onNote={onNote}
          onTree={onTree}
          onStar={openSanta}
        />

        {/* 위: 이 매장 실시간 숫자 */}
        <div className={s.hudTop}>
          <div className={s.live}>
            <span className={s.chip}>
              <Users size={15} aria-hidden />
              솔로 <b className="num">{live.soloGroups}</b>팀 참여 중
            </span>
            <span className={`${s.chip} ${s.chipBerry}`}>
              <Gift size={15} aria-hidden />
              오늘 <b className="num">{live.matchesToday}</b>쌍 매칭
            </span>
            <Mark items={['W4', 'D1']} />
          </div>
          <p className={`${s.title} display`}>
            {store.name} 트리 <Mark items={['S5', 'H9', 'Y1', 'Y3']} />
          </p>
        </div>

        <Mark items={['H3', 'H4', 'W5']} float style={{ top: 92, right: 12 }} />

        {/* 아래: 힌트 + 쪽지 버튼 */}
        <div className={s.hudBottom}>
          <ul className={`${s.hints} hand`}>
            <li>
              <Snowflake size={14} aria-hidden /> 트리를 누르면 쪽지를 걸 수 있어요
            </li>
            <li>
              <Sparkles size={14} aria-hidden /> 꼭대기 별을 누르면 AI 산타가 추천해줘요
            </li>
            <li>
              <Gift size={14} aria-hidden /> 오너먼트를 누르면 그 테이블 어필이 보여요
            </li>
          </ul>
          <div className={s.actions}>
            <Button variant="snow" size="m" icon={<List size={18} />} onClick={() => setSel({ kind: 'notes' })}>
              쪽지 모아보기 <span className="num">{notes.length}</span>
            </Button>
            <Button variant="berry" size="l" icon={<MessageCircle size={20} />} onClick={() => setSel({ kind: 'compose' })}>
              쪽지 걸기
            </Button>
            <Mark items={['S6', 'D2']} />
          </div>
        </div>
      </div>

      <OrnamentSheet
        open={sel?.kind === 'ornament'}
        groupId={sel?.kind === 'ornament' ? sel.id : undefined}
        me={me}
        storeId={storeId}
        onClose={close}
        onCompose={(toTable) => setSel({ kind: 'compose', toTable })}
      />
      <NoteSheet open={sel?.kind === 'note'} noteId={sel?.kind === 'note' ? sel.id : undefined} me={me} onClose={close} />
      <ComposeSheet
        open={sel?.kind === 'compose'}
        initialTo={sel?.kind === 'compose' ? sel.toTable : undefined}
        me={me}
        groups={groups}
        onClose={close}
      />
      <SantaSheet
        open={sel?.kind === 'santa'}
        me={me}
        storeId={storeId}
        onClose={close}
        onCompose={(toTable) => setSel({ kind: 'compose', toTable })}
      />
      <NoteListSheet
        open={sel?.kind === 'notes'}
        notes={notes}
        onClose={close}
        onOpen={(id) => setSel({ kind: 'note', id })}
        onCompose={() => setSel({ kind: 'compose' })}
      />
    </div>
  )
}
