// 트리 화면의 시트들 — 쪽지 보기, 쪽지 모아보기, 쪽지 쓰기(받는 테이블은 매장 평면도에서), AI 산타. (오너먼트 시트는 TableSheet.tsx)

import { Flag, Send, Sparkles, TreePine } from 'lucide-react'
import { useMemo, useState } from 'react'
import { noteSuggestions, santaRecommend } from '../../ai'
import { Mark } from '../../components/mark/Mark'
import { Button, Empty, Segmented, Sheet, cx } from '../../components/ui'
import { NOTE_PAPERS, NOTE_PROMPTS, colorName, paperStyle } from '../../data/catalog'
import { DEFAULT_POLICY, NOTE_MAX } from '../../domain/policy'
import { isJoined } from '../../domain/selectors'
import type { Group, NotePaper, TableSpot, TreeNote } from '../../domain/types'
import { ago, useNow } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import { ChatAction, Headcount, JoinedBadge, TableAvatar } from './TableSheet'
import s from './tree.module.css'

// ───────── 쪽지 한 장 (쪽지 위 글씨만 손글씨) ─────────

function NoteCard({ note, now, big, forUs }: { note: TreeNote; now: number; big?: boolean; forUs?: boolean }) {
  const p = paperStyle(note.paper)
  return (
    <div className={cx(s.note, big && s.noteBig)} style={{ background: p.bg, color: p.ink }}>
      <span className={s.notePin} aria-hidden />
      {note.toTable != null && <span className={s.noteTo}>{forUs ? '우리 테이블에게' : `${note.toTable}번 테이블에게`}</span>}
      <p className={cx(s.noteText, 'hand')}>{note.text}</p>
      <span className={s.noteMeta}>
        <span>{note.showTable ? `${note.fromTable}번 테이블` : '익명'}</span>
        <span>{ago(note.createdAt, now)}</span>
      </span>
    </div>
  )
}

export function NoteSheet({
  open,
  noteId,
  me,
  onClose,
  onOpenTable,
}: {
  open: boolean
  noteId?: string
  me: Group
  onClose: () => void
  onOpenTable: (groupId: string) => void
}) {
  const note = useDB((st) => (noteId ? st.db.notes[noteId] : undefined))
  // 테이블을 공개한 쪽지만 보낸 테이블을 알려준다 (익명이면 절대 드러내지 않는다)
  const sender = useDB((st) => (note?.showTable ? st.db.groups[note.groupId] : undefined))
  const now = useNow(30_000)
  const [reported, setReported] = useState<string | null>(null)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          트리에 걸린 쪽지 <Mark items={['D2', 'S6']} />
        </>
      }
    >
      {!note || note.hidden ? (
        <Empty title="지금은 볼 수 없는 쪽지예요">신고가 쌓여 가려졌거나 사라진 쪽지예요. 다른 쪽지를 둘러봐요.</Empty>
      ) : (
        <div className={s.body}>
          <NoteCard note={note} now={now} big forUs={note.toTable === me.tableNo} />
          {sender && sender.active && sender.id !== me.id && (
            <Button variant="berry" block onClick={() => onOpenTable(sender.id)}>
              {sender.tableNo}번 테이블 소개 보기
            </Button>
          )}
          <div className={s.reportRow}>
            {note.groupId === me.id ? (
              <span className={s.muted}>우리 테이블이 건 쪽지예요</span>
            ) : (
              <Button
                variant="ghost"
                icon={<Flag size={16} />}
                disabled={reported === note.id}
                onClick={() => {
                  const r = actions.reportNote(note.id)
                  if (r.ok) {
                    setReported(note.id)
                    toast('신고했어요. 매장에서 확인할게요', 'success')
                  } else toast(r.error, 'error')
                }}
              >
                {reported === note.id ? '신고했어요' : '신고하기'}
              </Button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}

export function NoteListSheet({
  open,
  notes,
  me,
  onClose,
  onOpen,
  onCompose,
}: {
  open: boolean
  notes: TreeNote[]
  me: Group
  onClose: () => void
  onOpen: (id: string) => void
  onCompose: () => void
}) {
  const now = useNow(30_000)
  const list = useMemo(() => [...notes].reverse(), [notes])
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          쪽지 모아보기 <Mark items={['D2']} />
        </>
      }
    >
      {list.length === 0 ? (
        <Empty
          title="아직 걸린 쪽지가 없어요"
          action={
            <Button variant="berry" icon={<Send size={18} />} onClick={onCompose}>
              첫 쪽지 쓰기
            </Button>
          }
        >
          첫 쪽지의 주인공이 되어볼까요?
        </Empty>
      ) : (
        <ul className={s.noteList}>
          {list.map((n) => (
            <li key={n.id}>
              <button className={s.noteBtn} onClick={() => onOpen(n.id)}>
                <NoteCard note={n} now={now} forUs={n.toTable === me.tableNo} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}

// ───────── 쪽지 쓰기 (성빈 S6·S7, 초안 D2, 결정 3·8, 예원: 쪽지 밑에 어필하기) ─────────

function fillPrompt(t: string, me: Group, target?: Group): string {
  const m = target?.members[0]
  const game = me.answers.find((a) => a.qid === 'game')?.answer ?? '밸런스 게임'
  return t
    .replace('{table}', String(target?.tableNo ?? '옆'))
    .replace('{color}', m ? colorName(m.outfit.topColor) || '빨간' : '빨간')
    .replace('{top}', m?.outfit.top ?? '니트')
    .replace('{mine}', String(me.tableNo))
    .replace('{game}', game)
}

function ComposeForm({
  initialTo,
  me,
  groups,
  onDone,
  onAppeal,
}: {
  initialTo?: number
  me: Group
  groups: Group[]
  onDone: () => void
  onAppeal: () => void
}) {
  const [text, setText] = useState('')
  const [paper, setPaper] = useState<NotePaper>('kraft')
  const [author, setAuthor] = useState<'anon' | 'table'>('anon')
  const [to, setTo] = useState<number | undefined>(initialTo)
  const target = to != null ? groups.find((g) => g.id !== me.id && g.tableNo === to) : undefined

  // AI 추천 + 예시 문구를 한 줄로. 모르는 정보(빈 분위기, 모르는 옷차림)로 지어낸 문구는 뺀다.
  const chips = useMemo(() => {
    const ai = noteSuggestions(me, target).filter((t) => !t.includes('  '))
    const prompts = NOTE_PROMPTS.filter((p) => (target || !p.includes('{table}')) && (target?.members.length || !p.includes('{color}'))).map((p) =>
      fillPrompt(p, me, target),
    )
    return [...new Set([...ai, ...prompts])].slice(0, 6)
  }, [me, target])

  const p = paperStyle(paper)

  const submit = () => {
    const body = text.trim()
    if (!body) {
      toast('쪽지에 한 줄만 적어 주세요', 'error')
      return
    }
    const r = actions.postNote(me.id, body, { showTable: author === 'table', toTable: target?.tableNo, paper })
    if (r.ok) {
      toast(target ? `트리에 쪽지를 걸었어요. ${target.tableNo}번 테이블에 알렸어요` : '트리에 쪽지를 걸었어요', 'success')
      onDone()
    } else toast(r.error, 'error')
  }

  return (
    <div className={s.body}>
      <div className={s.paperPreview} style={{ background: p.bg, color: p.ink }}>
        <span className={s.notePin} aria-hidden />
        {target && <span className={s.noteTo}>{target.tableNo}번 테이블에게</span>}
        <textarea
          className={cx(s.textarea, 'hand')}
          value={text}
          maxLength={NOTE_MAX}
          rows={3}
          placeholder="크리스마스니까 조금 용감해져도 좋아요"
          aria-label="쪽지 내용"
          onChange={(e) => setText(e.target.value.slice(0, NOTE_MAX))}
        />
        <span className={cx(s.counter, 'num')}>
          {text.length}/{NOTE_MAX}
        </span>
      </div>

      <div className={s.chipsBlock}>
        <span className={s.rowLabel}>
          <Sparkles size={14} aria-hidden /> AI 추천 문구 <Mark items={['W10', 'S7']} />
        </span>
        <div className={s.chips}>
          {chips.map((t) => (
            <button key={t} className={s.suggest} onClick={() => setText(t.slice(0, NOTE_MAX))}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className={s.row}>
        <span className={s.rowLabel} id="tree-paper">
          종이
        </span>
        <div className={s.papers} role="radiogroup" aria-labelledby="tree-paper">
          {NOTE_PAPERS.map((x) => (
            <button
              key={x.paper}
              role="radio"
              aria-checked={paper === x.paper}
              aria-label={x.label}
              title={x.label}
              className={cx(s.swatch, paper === x.paper && s.swatchOn)}
              onClick={() => setPaper(x.paper)}
            >
              <span style={{ background: x.bg }} />
            </button>
          ))}
        </div>
      </div>

      <div className={s.row}>
        <span className={s.rowLabel}>보내는 사람</span>
        <Segmented
          label="보내는 사람"
          value={author}
          onChange={setAuthor}
          options={[
            { value: 'anon', label: '익명' },
            { value: 'table', label: `${me.tableNo}번 공개` },
          ]}
        />
      </div>

      <FloorPicker me={me} groups={groups} value={target?.tableNo} onChange={setTo} />
      {target && <p className={s.subNote}>{target.tableNo}번 테이블 폰에 진동과 알림이 가요.</p>}

      <div className={s.actions}>
        <Button variant="berry" size="l" block icon={<Send size={20} />} onClick={submit} disabled={!text.trim()}>
          트리에 걸기
        </Button>
        <p className={s.subNote}>쪽지는 무료예요. 트리에 걸면 모두가 볼 수 있어요.</p>
        <Button variant="snow" block icon={<Sparkles size={18} />} onClick={onAppeal}>
          어필하기
          <span className={s.newBadge}>NEW</span>
        </Button>
      </div>
    </div>
  )
}

// ───────── 받는 테이블: 매장 평면도 (2차 수정사항: 쪽지 걸기 전에 테이블 번호를 한눈에) ─────────
// 위에서 내려다본 매장. 트리가 안쪽 벽에 서 있고, 손님이 앉은 테이블만 고를 수 있다.
// 합석 중인 테이블에도 쪽지는 걸 수 있다 (쪽지는 무료이고 모두가 보는 공개 쪽지라서).

const NO_TABLES: TableSpot[] = []
const EDGE = 1.6 // 평면 가장자리 여백(m)

function FloorPicker({
  me,
  groups,
  value,
  onChange,
}: {
  me: Group
  /** 참여 중인 테이블 (우리 포함) */
  groups: Group[]
  value?: number
  onChange: (tableNo: number | undefined) => void
}) {
  const db = useDB((st) => st.db)
  const store = db.stores[me.storeId]
  const tables = store?.tables ?? NO_TABLES
  const tree = store?.treeSpot
  const byNo = useMemo(() => new Map(groups.map((g) => [g.tableNo, g])), [groups])
  const joined = useMemo(() => new Set(groups.filter((g) => isJoined(db, g.id)).map((g) => g.id)), [db, groups])

  // 매장 평면(가로 14m × 세로 10m)을 기본으로, 밖에 놓인 테이블이 있으면 넓힌다
  const box = useMemo(() => {
    let x0 = -7
    let x1 = 7
    let z0 = -5
    let z1 = 5
    for (const p of tree ? [...tables, tree] : tables) {
      x0 = Math.min(x0, p.x - EDGE)
      x1 = Math.max(x1, p.x + EDGE)
      z0 = Math.min(z0, p.z - EDGE)
      z1 = Math.max(z1, p.z + EDGE)
    }
    return { x0, z0, w: x1 - x0, h: z1 - z0 }
  }, [tables, tree])
  const at = (p: { x: number; z: number }) => ({ left: `${((p.x - box.x0) / box.w) * 100}%`, top: `${((p.z - box.z0) / box.h) * 100}%` })

  // 평면에 자리가 없는 테이블 번호(테이블 수를 줄인 뒤 남은 손님 등)는 아래에 칩으로
  const offPlan = groups.filter((g) => g.id !== me.id && !tables.some((t) => t.no === g.tableNo))
  const pick = (no: number) => onChange(value === no ? undefined : no)

  return (
    <div className={s.toBlock} role="radiogroup" aria-labelledby="tree-to">
      <div className={s.row}>
        <span className={s.rowLabel} id="tree-to">
          받는 테이블
        </span>
        <button role="radio" aria-checked={value == null} className={cx(s.noTarget, value == null && s.noTargetOn)} onClick={() => onChange(undefined)}>
          지목 안 함
        </button>
      </div>

      {tables.length > 0 && (
        <div className={s.floor} style={{ aspectRatio: `${box.w} / ${box.h}` }}>
          {tree && (
            <span className={s.floorTree} style={at(tree)} aria-hidden>
              <TreePine size={22} />
            </span>
          )}
          {tables.map((t) => {
            const g = byNo.get(t.no)
            const mine = g?.id === me.id
            const open = !!g && !mine
            const on = open && value === t.no
            const busy = !!g && joined.has(g.id)
            const label = `${t.no}번 테이블${mine ? ', 우리 테이블' : !g ? ', 빈 자리' : ''}${busy ? ', 합석 중' : ''}`
            return (
              <button
                key={t.no}
                role="radio"
                aria-checked={on}
                aria-label={label}
                disabled={!open}
                className={cx(
                  s.spot,
                  t.shape === 'round' && s.spotRound,
                  t.shape === 'bar' && s.spotBar,
                  !g && s.spotEmpty,
                  mine && s.spotMine,
                  on && s.spotOn,
                )}
                style={at(t)}
                onClick={() => pick(t.no)}
              >
                {mine && <span className={s.spotTag}>우리</span>}
                <span className="num">{t.no}</span>
                {g && !mine && <span className={s.spotDot} style={{ background: g.ornament.color }} aria-hidden />}
                {busy && <span className={s.spotBusy}>합석 중</span>}
              </button>
            )
          })}
        </div>
      )}

      {offPlan.length > 0 && (
        <div className={s.offPlan}>
          {offPlan.map((g) => (
            <button key={g.id} role="radio" aria-checked={value === g.tableNo} className={cx(s.noTarget, value === g.tableNo && s.noTargetOn)} onClick={() => pick(g.tableNo)}>
              {g.tableNo}번{joined.has(g.id) ? ' · 합석 중' : ''}
            </button>
          ))}
        </div>
      )}

      <p className={s.floorLegend} aria-hidden>
        <span>
          <i className={s.legendOpen} />
          손님 있는 테이블
        </span>
        <span>
          <i className={s.legendEmpty} />
          빈 자리
        </span>
        <span>
          <TreePine size={14} />
          트리
        </span>
      </p>
    </div>
  )
}

export function ComposeSheet({
  open,
  initialTo,
  me,
  groups,
  onClose,
  onAppeal,
}: {
  open: boolean
  initialTo?: number
  me: Group
  groups: Group[]
  onClose: () => void
  onAppeal: () => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          쪽지 쓰기 <Mark items={['S6', 'D2']} />
        </>
      }
    >
      <ComposeForm key={initialTo ?? 'none'} initialTo={initialTo} me={me} groups={groups} onDone={onClose} onAppeal={onAppeal} />
    </Sheet>
  )
}

// ───────── AI 산타 (시우 W9) ─────────

export function SantaSheet({
  open,
  me,
  storeId,
  onClose,
  onOpenTable,
  onAppeal,
}: {
  open: boolean
  me: Group
  storeId: string
  onClose: () => void
  onOpenTable: (groupId: string) => void
  onAppeal: () => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          AI 산타 추천 <Mark items={['W9']} />
        </>
      }
    >
      {open && <SantaBody me={me} storeId={storeId} onOpenTable={onOpenTable} onAppeal={onAppeal} />}
    </Sheet>
  )
}

function SantaBody({
  me,
  storeId,
  onOpenTable,
  onAppeal,
}: {
  me: Group
  storeId: string
  onOpenTable: (groupId: string) => void
  onAppeal: () => void
}) {
  const groups = useDB((st) => st.db.groups)
  const policy = useDB((st) => st.db.stores[storeId]?.policy) ?? DEFAULT_POLICY
  // 열 때 한 번 고른다 (다른 테이블이 움직여도 추천이 흔들리지 않게)
  const [picks] = useState(() => santaRecommend(useDB.getState().db, me, 3))
  return (
    <div className={s.body}>
      <p className={s.lead}>오늘 {me.tableNo}번 테이블과 잘 맞을 것 같은 테이블을 골라봤어요.</p>
      {picks.length === 0 ? (
        <Empty title="아직 다른 테이블이 없어요">조금 있으면 손님이 들어올 거예요. 그동안 트리에 쪽지를 걸어볼까요?</Empty>
      ) : (
        <ol className={s.picks}>
          {picks.map((p, i) => {
            const g = groups[p.group.id] ?? p.group
            // 인원을 모르는 테이블끼리 '0:0' 같은 이유는 보이지 않게
            const reasons = p.reasons.filter((r) => !(r.startsWith('인원이') && (me.members.length === 0 || g.members.length === 0)))
            const intro = (g.intro ?? '').trim()
            return (
              <li key={g.id} className={s.pick}>
                <button className={s.pickHead} onClick={() => onOpenTable(g.id)}>
                  <span className={s.rank}>{i + 1}</span>
                  <TableAvatar group={g} small />
                  <span className={s.pickWho}>
                    <span className={s.pickName}>
                      <b>{g.tableNo}번 테이블</b>
                      {g.active && <JoinedBadge groupId={g.id} />}
                    </span>
                    <Headcount group={g} />
                  </span>
                  <span className={s.pickMore}>소개 보기</span>
                </button>
                {reasons.length > 0 && (
                  <ul className={s.reasons}>
                    {reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                )}
                {intro && <p className={s.pickIntro}>{intro}</p>}
                {g.active ? <ChatAction me={me} other={g} storeId={storeId} hint={false} /> : <p className={s.muted}>이 테이블은 자리를 떠났어요.</p>}
              </li>
            )
          })}
        </ol>
      )}
      <p className={s.subNote}>
        채팅을 걸면 크레딧 {policy.chatCost}개가 들어가고 바로 {policy.chatMinutes}분 채팅이 열려요.
      </p>
      <p className={s.subNote}>
        AI 산타는 관심사, 분위기, 오늘 목표, 질문 답을 비교해서 골라요.{' '}
        <button className={s.linkBtn} onClick={onAppeal}>
          우리 어필 채우기
        </button>
      </p>
    </div>
  )
}
