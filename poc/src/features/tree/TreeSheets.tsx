// 트리 화면의 시트들 — 오너먼트 어필, 쪽지 보기, 쪽지 쓰기, AI 산타, 쪽지 모아보기.

import { Bell, Clock, Flag, Heart, MessageCircle, PenLine, Send, Sparkles, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { noteSuggestions, santaRecommend } from '../../ai'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Countdown, Empty, Field, Segmented, Sheet, cx, inputClass } from '../../components/ui'
import { NOTE_PAPERS, colorName, paperStyle, questionById, NOTE_PROMPTS } from '../../data/catalog'
import { DEFAULT_POLICY } from '../../domain/policy'
import { openRoomWith, pendingBetween } from '../../domain/selectors'
import type { Group, NotePaper, TreeNote } from '../../domain/types'
import { ago, useNow } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import { Contacts, TableLine } from '../chat/parts'
import s from './tree.module.css'

const MAX = 80

// ───────── 채팅 신청 (결정 3·7) ─────────

function ChatAction({ me, other, storeId }: { me: Group; other: Group; storeId: string }) {
  const db = useDB((st) => st.db)
  const policy = db.stores[storeId]?.policy ?? DEFAULT_POLICY
  const room = openRoomWith(db, me.id, other.id)
  const req = pendingBetween(db, me.id, other.id)

  if (room) {
    return (
      <ButtonLink to={`/s/${storeId}/chat/${room.id}`} variant="pine" block icon={<MessageCircle size={18} />}>
        열린 채팅방으로 가기
      </ButtonLink>
    )
  }
  if (req && req.from === me.id) {
    return (
      <div className={s.waiting}>
        <p>
          <Clock size={16} aria-hidden /> {other.tableNo}번 테이블의 답을 기다리고 있어요 <Countdown until={req.expiresAt} />
        </p>
        <span className={s.waitSub}>답이 없으면 크레딧 {req.cost}개가 돌아와요.</span>
        <Button
          variant="ghost"
          size="s"
          icon={<X size={16} />}
          onClick={() => {
            const r = actions.cancelRequest(req.id, me.id)
            if (r.ok) toast(`신청을 취소했어요. 크레딧 ${req.cost}개를 돌려드렸어요`, 'success')
            else toast(r.error, 'error')
          }}
        >
          신청 취소하기
        </Button>
      </div>
    )
  }
  if (req && req.from === other.id) {
    return (
      <ButtonLink to={`/s/${storeId}/chats`} variant="gold" block icon={<Bell size={18} />}>
        {other.tableNo}번 테이블이 채팅을 신청했어요
      </ButtonLink>
    )
  }
  return (
    <Button
      variant="berry"
      block
      icon={<MessageCircle size={18} />}
      onClick={() => {
        const r = actions.requestChat(me.id, other.id)
        if (r.ok) toast(`${other.tableNo}번 테이블에 채팅을 신청했어요`, 'success')
        else toast(r.error, 'error')
      }}
    >
      채팅 신청하기 (크레딧 {policy.chatCost})
    </Button>
  )
}

// ───────── 오너먼트 = 테이블 어필 ─────────

export function OrnamentSheet({
  open,
  groupId,
  me,
  storeId,
  onClose,
  onCompose,
}: {
  open: boolean
  groupId?: string
  me: Group
  storeId: string
  onClose: () => void
  onCompose: (toTable: number) => void
}) {
  const g = useDB((st) => (groupId ? st.db.groups[groupId] : undefined))
  const mine = g?.id === me.id
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          {mine ? '우리 테이블 오너먼트' : '테이블 어필'} <Mark items={['H3', 'H4', 'W5']} />
        </>
      }
    >
      {!g || !g.active ? (
        <Empty title="이 테이블은 자리를 떠났어요">트리에 걸린 다른 오너먼트를 눌러봐요.</Empty>
      ) : (
        <div className={s.sheetBody}>
          <div className={s.appealHead}>
            <span className={s.ornDot} style={{ background: g.ornament.color }} aria-hidden />
            <TableLine group={g} big />
            {mine && <span className={s.mineBadge}>우리 테이블</span>}
          </div>

          {g.intro && <p className={cx(s.intro, 'hand')}>{g.intro}</p>}

          <div className={s.tags}>
            {g.mood && <span className={s.tagMood}>{g.mood}</span>}
            {g.goal && (
              <span className={s.tagGoal}>
                오늘 목표 {g.goal} <Mark items={['Y5']} />
              </span>
            )}
            {g.interests.map((i) => (
              <span key={i} className={s.tagInt}>
                {i}
              </span>
            ))}
          </div>

          {g.answers.length > 0 && (
            <dl className={s.answers}>
              {g.answers.map((a) => (
                <div key={a.qid} className={s.answer}>
                  <dt>{questionById(a.qid)?.text ?? a.qid}</dt>
                  <dd>{a.answer}</dd>
                </div>
              ))}
            </dl>
          )}

          {!mine && <Contacts meId={me.id} other={g} title="공개된 연락처" />}

          <div className={s.sheetActions}>
            {mine ? (
              <ButtonLink to={`/s/${storeId}/me`} variant="pine" block icon={<PenLine size={18} />}>
                우리 테이블 어필 고치기
              </ButtonLink>
            ) : (
              <>
                <ChatAction me={me} other={g} storeId={storeId} />
                <Button variant="snow" block icon={<Send size={18} />} onClick={() => onCompose(g.tableNo)}>
                  이 테이블에 쪽지 걸기
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}

// ───────── 쪽지 한 장 ─────────

function NoteCard({ note, now, big }: { note: TreeNote; now: number; big?: boolean }) {
  const p = paperStyle(note.paper)
  return (
    <div className={cx(s.note, big && s.noteBig)} style={{ background: p.bg, color: p.ink }}>
      <span className={s.notePin} aria-hidden />
      {note.toTable != null && <span className={s.noteTo}>To. {note.toTable}번 테이블</span>}
      <p className={cx(s.noteText, 'hand')}>{note.text}</p>
      <span className={s.noteMeta}>
        <span>{note.showTable ? `${note.fromTable}번 테이블` : '익명'}</span>
        <span>{ago(note.createdAt, now)}</span>
      </span>
    </div>
  )
}

export function NoteSheet({ open, noteId, me, onClose }: { open: boolean; noteId?: string; me: Group; onClose: () => void }) {
  const note = useDB((st) => (noteId ? st.db.notes[noteId] : undefined))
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
        <div className={s.sheetBody}>
          <NoteCard note={note} now={now} big />
          {note.toTable === me.tableNo && <p className={s.forUs}>우리 테이블에게 온 쪽지예요</p>}
          <div className={s.reportRow}>
            {note.groupId === me.id ? (
              <span className={s.muted}>우리 테이블이 건 쪽지예요</span>
            ) : (
              <Button
                variant="ghost"
                size="s"
                icon={<Flag size={15} />}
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
  onClose,
  onOpen,
  onCompose,
}: {
  open: boolean
  notes: TreeNote[]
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
              첫 쪽지 걸기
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
                <NoteCard note={n} now={now} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}

// ───────── 쪽지 쓰기 (성빈 S6·S7, 초안 D2, 결정 3·8) ─────────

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

function ComposeForm({ initialTo, me, groups, onDone }: { initialTo?: number; me: Group; groups: Group[]; onDone: () => void }) {
  const [text, setText] = useState('')
  const [paper, setPaper] = useState<NotePaper>('kraft')
  const [author, setAuthor] = useState<'anon' | 'table'>('anon')
  const [to, setTo] = useState<string>(initialTo != null ? String(initialTo) : '')
  const others = groups.filter((g) => g.id !== me.id)
  const target = to ? others.find((g) => g.tableNo === Number(to)) : undefined
  const ai = useMemo(() => noteSuggestions(me, target), [me, target])
  const prompts = useMemo(
    () => NOTE_PROMPTS.filter((p) => target || !p.includes('{table}')).map((p) => fillPrompt(p, me, target)),
    [me, target],
  )
  const p = paperStyle(paper)
  const tooLong = text.length > MAX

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
    <div className={s.sheetBody}>
      <p className={cx(s.cheer, 'hand')}>
        <Heart size={15} aria-hidden /> 크리스마스니까 조금 용감해져도 좋아요 <Mark items={['S7']} />
      </p>

      <div className={s.paperPreview} style={{ background: p.bg, color: p.ink }}>
        <span className={s.notePin} aria-hidden />
        {target && <span className={s.noteTo}>To. {target.tableNo}번 테이블</span>}
        <textarea
          className={cx(s.textarea, 'hand')}
          value={text}
          maxLength={MAX}
          rows={3}
          placeholder="몇 번 테이블 누구에게, 어떤 마음을 걸어볼까요?"
          aria-label="쪽지 내용"
          onChange={(e) => setText(e.target.value.slice(0, MAX))}
        />
        <span className={cx(s.counter, 'num', tooLong && s.over)}>
          {text.length}/{MAX}
        </span>
      </div>

      <div className={s.chipsBlock}>
        <span className={s.chipsLabel}>
          <Sparkles size={14} aria-hidden /> AI 쪽지 도우미 <Mark items={['W10']} />
        </span>
        <div className={s.chips}>
          {ai.map((t) => (
            <button key={t} className={s.suggest} onClick={() => setText(t.slice(0, MAX))}>
              {t}
            </button>
          ))}
        </div>
        <span className={s.chipsLabel}>이런 말도 좋아요</span>
        <div className={s.chips}>
          {prompts.map((t) => (
            <button key={t} className={cx(s.suggest, s.suggestSoft)} onClick={() => setText(t.slice(0, MAX))}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <Field label="쪽지 종이">
        <div className={s.papers} role="radiogroup" aria-label="쪽지 종이">
          {NOTE_PAPERS.map((x) => (
            <button
              key={x.paper}
              role="radio"
              aria-checked={paper === x.paper}
              className={cx(s.paperBtn, paper === x.paper && s.paperOn)}
              style={{ background: x.bg, color: x.ink }}
              onClick={() => setPaper(x.paper)}
            >
              {x.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="보내는 사람">
        <Segmented
          label="보내는 사람"
          value={author}
          onChange={setAuthor}
          options={[
            { value: 'anon', label: '익명' },
            { value: 'table', label: `우리 테이블 번호 공개 (${me.tableNo}번)` },
          ]}
        />
      </Field>

      <Field label="지목할 테이블 (선택)" hint="지목하면 그 테이블 폰이 진동하고 알림이 가요." htmlFor="tree-to">
        <select id="tree-to" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">지목 안 함</option>
          {others.map((g) => (
            <option key={g.id} value={g.tableNo}>
              {g.tableNo}번 테이블 ({g.members.length}명)
            </option>
          ))}
        </select>
      </Field>

      <div className={s.sheetActions}>
        <Button variant="berry" size="l" block icon={<Send size={20} />} onClick={submit} disabled={!text.trim()}>
          쪽지 걸기
        </Button>
        <p className={s.free}>쪽지는 무료예요. 트리에 걸면 모두가 볼 수 있어요.</p>
      </div>
    </div>
  )
}

export function ComposeSheet({
  open,
  initialTo,
  me,
  groups,
  onClose,
}: {
  open: boolean
  initialTo?: number
  me: Group
  groups: Group[]
  onClose: () => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          트리에 쪽지 걸기 <Mark items={['S6', 'D2']} />
        </>
      }
    >
      <ComposeForm key={initialTo ?? 'none'} initialTo={initialTo} me={me} groups={groups} onDone={onClose} />
    </Sheet>
  )
}

// ───────── AI 산타 (시우 W9) ─────────

export function SantaSheet({
  open,
  me,
  storeId,
  onClose,
  onCompose,
}: {
  open: boolean
  me: Group
  storeId: string
  onClose: () => void
  onCompose: (toTable: number) => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          AI 산타의 추천 <Mark items={['W9']} />
        </>
      }
    >
      {open && <SantaBody me={me} storeId={storeId} onCompose={onCompose} />}
    </Sheet>
  )
}

function SantaBody({ me, storeId, onCompose }: { me: Group; storeId: string; onCompose: (toTable: number) => void }) {
  const db = useDB((st) => st.db)
  // 열 때 한 번 고른다 (봇이 움직여도 추천이 흔들리지 않게)
  const [picks] = useState(() => santaRecommend(db, me, 3))
  return (
    <div className={s.sheetBody}>
      <p className={cx(s.santaIntro, 'hand')}>호호호, 오늘 {me.tableNo}번 테이블이랑 잘 맞을 것 같은 테이블을 골라봤어요.</p>
      {picks.length === 0 ? (
        <Empty title="아직 다른 테이블이 없어요">조금 있으면 손님이 들어올 거예요. 그동안 트리에 쪽지를 걸어볼까요?</Empty>
      ) : (
        <ol className={s.picks}>
          {picks.map((p, i) => {
            const g = db.groups[p.group.id] ?? p.group
            return (
              <li key={g.id} className={s.pick}>
                <div className={s.pickHead}>
                  <span className={cx(s.rank, 'display')}>{i + 1}</span>
                  <TableLine group={g} />
                </div>
                <ul className={s.reasons}>
                  {p.reasons.map((r) => (
                    <li key={r}>
                      <Sparkles size={13} aria-hidden /> {r}
                    </li>
                  ))}
                </ul>
                {g.intro && <p className={cx(s.pickIntro, 'hand')}>“{g.intro}”</p>}
                {g.active ? (
                  <div className={s.pickActions}>
                    <ChatAction me={me} other={g} storeId={storeId} />
                    <Button variant="snow" icon={<Send size={18} />} onClick={() => onCompose(g.tableNo)}>
                      쪽지 걸기
                    </Button>
                  </div>
                ) : (
                  <p className={s.muted}>이 테이블은 자리를 떠났어요.</p>
                )}
              </li>
            )
          })}
        </ol>
      )}
      <p className={s.mock}>
        AI 산타는 관심사, 인원, 분위기, 오늘 목표, 질문 답을 비교하는 규칙 기반 목업 AI예요.{' '}
        <Link to={`/s/${storeId}/me`}>우리 어필 채우기</Link>
      </p>
    </div>
  )
}
