// 실시간 참여 관리 (시우 W14: 참여 테이블·솔로 그룹 수·당일/누적 매칭, 성빈 S3·S4)
// + 트리 쪽지 숨김 (PoC 보완 P5). 익명 쪽지는 관리자에게도 작성 테이블을 드러내지 않는다(결정 8).

import { BrushCleaning, Coins, Eye, EyeOff, Flag, Heart, MessageCircle } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, Countdown, CreditPill, cx, Empty, GenderBar, Pill, Segmented, Sheet, TableTag } from '../../components/ui'
import { paperStyle } from '../../data/catalog'
import { activeGroups, notesOf, storeLive } from '../../domain/selectors'
import type { DB, Group, TableSpot, TreeNote } from '../../domain/types'
import { ago, hm, useNow } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './admin.module.css'
import l from './live.module.css'
import { EventStatus, PageHead, Panel } from './shared'

interface TableInfo {
  group: Group
  rooms: { id: string; other: number; endsAt: number }[]
  matches: number
}

/** 참여 중인 테이블마다 열린 채팅·매칭 상태를 모은다. (채팅은 걸면 바로 열려서 대기 중인 신청이 없다) */
function tableInfo(db: DB, storeId: string): Map<number, TableInfo> {
  const byNo = new Map<number, TableInfo>()
  const byId = new Map<string, TableInfo>()
  for (const g of activeGroups(db, storeId)) {
    const x: TableInfo = { group: g, rooms: [], matches: 0 }
    byNo.set(g.tableNo, x)
    byId.set(g.id, x)
  }
  for (const room of Object.values(db.rooms)) {
    if (room.storeId !== storeId || room.status !== 'open') continue
    const pairs: [string, string][] = [
      [room.a, room.b],
      [room.b, room.a],
    ]
    for (const [mine, other] of pairs) {
      const x = byId.get(mine)
      if (x) x.rooms.push({ id: room.id, other: db.groups[other]?.tableNo ?? 0, endsAt: room.endsAt })
    }
  }
  for (const m of Object.values(db.matches)) {
    if (m.storeId !== storeId) continue
    for (const id of [m.a, m.b]) {
      const x = byId.get(id)
      if (x) x.matches++
    }
  }
  return byNo
}

export function Live({ storeId }: { storeId: string }) {
  const db = useDB((st) => st.db)
  const store = db.stores[storeId]
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])
  const info = useMemo(() => tableInfo(db, storeId), [db, storeId])
  const chatsToday = useMemo(() => Object.values(db.rooms).filter((r) => r.storeId === storeId).length, [db.rooms, storeId])
  const unknown = useMemo(
    () => Object.values(db.groups).filter((g) => g.active && g.storeId === storeId && g.members.length === 0).length,
    [db.groups, storeId],
  )
  const now = useNow(20_000)
  const tables = useMemo(() => [...store.tables].sort((a, b) => a.no - b.no), [store.tables])

  return (
    <div className={s.page}>
      <PageHead
        title="실시간 참여 관리"
        marks={['W14']}
        sub="지금 어떤 테이블이 트리에 참여 중인지, 누가 누구와 대화 중인지 실시간으로 봐요."
        aside={<EventStatus storeId={storeId} />}
      />

      <section className={cx('patch', l.counters)} aria-label="지금 매장 숫자">
        <div className={l.counter}>
          <p className={l.counterLabel}>
            참여 테이블 <Mark items={['S3']} />
          </p>
          <p className={s.big}>
            {live.soloGroups}
            <small>/ {store.tables.length}테이블</small>
          </p>
          <p className={s.hint}>솔로 그룹 {live.soloGroups}팀이 트리에 있어요</p>
        </div>
        <div className={l.counter}>
          <p className={l.counterLabel}>지금 인원</p>
          <p className={s.big}>
            {live.people}
            <small>명</small>
          </p>
          <GenderBar male={live.male} female={live.female} />
          {unknown > 0 && <p className={s.hint}>인원 미정 {unknown}테이블은 빼고 셌어요</p>}
        </div>
        <div className={l.counter}>
          <p className={l.counterLabel}>
            오늘 합석 <Mark items={['S4']} />
          </p>
          <p className={s.big}>
            {live.matchesToday}
            <small>쌍</small>
          </p>
          <p className={s.hint}>누적 {live.matchesTotal}쌍</p>
        </div>
        <div className={l.counter}>
          <p className={l.counterLabel}>대화</p>
          <p className={s.big}>
            {live.openChats}
            <small>개 채팅 중</small>
          </p>
          <p className={s.hint}>오늘 건 채팅 {chatsToday}번</p>
        </div>
      </section>

      <Panel
        title="테이블 현황"
        sub="참여 중인 테이블은 사진과 인원, 크레딧, 입장 시각, 대화 상태를 보여줘요."
        actions={
          <div className={l.legend} aria-label="범례">
            <span>
              <i aria-hidden />
              참여 중
            </span>
            <span>
              <i className={l.lgChat} aria-hidden />
              채팅 중
            </span>
            <span>
              <i className={l.lgIdle} aria-hidden />
              참여 안 함
            </span>
          </div>
        }
      >
        <ul className={l.floor}>
          {tables.map((t) => (
            <li key={t.no} style={{ display: 'grid' }}>
              <TableCard spot={t} info={info.get(t.no)} storeId={storeId} now={now} />
            </li>
          ))}
        </ul>
      </Panel>

      <NoteModeration storeId={storeId} now={now} />
    </div>
  )
}

function TableCard({ spot, info, storeId, now }: { spot: TableSpot; info?: TableInfo; storeId: string; now: number }) {
  if (!info) {
    return (
      <div className={cx(l.table, l.tableIdle)}>
        <div className={l.tableTop}>
          <span className={l.idleNo}>
            {spot.no}
            <small>번</small>
          </span>
          <span className={l.seats}>{spot.seats}인석</span>
        </div>
        <p className={l.idleText}>트리에 참여하지 않았어요</p>
      </div>
    )
  }
  return <BusyTable spot={spot} info={info} storeId={storeId} now={now} />
}

function BusyTable({ spot, info, storeId, now }: { spot: TableSpot; info: TableInfo; storeId: string; now: number }) {
  const g = info.group
  const male = g.members.filter((m) => m.gender === '남').length
  const female = g.members.length - male
  const [confirm, setConfirm] = useState(false)
  const close = useCallback(() => setConfirm(false), [])
  const clear = () => {
    const r = actions.clearTable(g.id)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    setConfirm(false)
    toast(`${spot.no}번 테이블 자리를 정리했어요`, 'success')
  }
  return (
    <article className={cx(l.table, info.rooms.length > 0 && l.tableChat)} aria-label={`${spot.no}번 테이블, 참여 중`}>
      <div className={l.tableTop}>
        <TableTag no={spot.no} />
        <span className={l.joined}>
          <span className={s.liveDot} aria-hidden />
          참여 중
        </span>
      </div>
      <div className={l.members}>
        {g.photo && <img className={l.photo} src={g.photo} alt={`${spot.no}번 테이블 사진`} loading="lazy" />}
        {g.members.length > 0 ? (
          <span className={l.people}>
            <b>{g.members.length}명</b>
            남 {male}, 여 {female}
          </span>
        ) : (
          <span className={l.people}>
            <b>인원 미정</b>
          </span>
        )}
      </div>
      <dl className={l.facts}>
        <div>
          <dt>크레딧</dt>
          <dd>
            <CreditPill credits={g.credits} />
          </dd>
        </div>
        <div>
          <dt>입장</dt>
          <dd>
            {hm(g.createdAt)}
            <small>{ago(g.createdAt, now)}</small>
          </dd>
        </div>
      </dl>
      {(info.rooms.length > 0 || info.matches > 0) && (
        <div className={l.states}>
          {info.rooms.map((r) => (
            <span key={r.id} className={cx(l.state, l.stateChat)}>
              <MessageCircle aria-hidden />
              {r.other}번과 채팅 <Countdown until={r.endsAt} />
            </span>
          ))}
          {info.matches > 0 && (
            <span className={cx(l.state, l.stateMatch)}>
              <Heart aria-hidden />
              합석 {info.matches}번
            </span>
          )}
        </div>
      )}
      <div className={l.tableActions}>
        <Link to={`/admin/${storeId}/credits?table=${spot.no}`} className={l.orderLink}>
          <Coins aria-hidden />
          주문 입력하기
        </Link>
        <button type="button" className={l.clearBtn} onClick={() => setConfirm(true)}>
          <BrushCleaning aria-hidden />
          자리 정리
        </button>
      </div>
      <Sheet open={confirm} onClose={close} title={`${spot.no}번 테이블 자리 정리`}>
        <div className="section">
          <p style={{ color: 'var(--ink-2)', lineHeight: 1.6 }}>
            계산이 끝난 테이블을 비워요. 이 테이블의 채팅과 합석이 끝나고, 손님 폰에는 테이블 등록이 끝났다고 안내돼요. 다음 손님은 같은 QR로 새로 등록할 수 있어요.
          </p>
          {(info.rooms.length > 0 || info.matches > 0) && (
            <p style={{ color: 'var(--berry-600)', fontWeight: 700 }}>지금 채팅 중이거나 합석 중인 테이블이에요. 손님이 아직 자리에 있는지 확인해 주세요.</p>
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={close}>
              취소
            </Button>
            <Button variant="berry" onClick={clear}>
              자리 정리하기
            </Button>
          </div>
        </div>
      </Sheet>
    </article>
  )
}

type NoteFilter = 'all' | 'shown' | 'hidden' | 'reported'

function NoteModeration({ storeId, now }: { storeId: string; now: number }) {
  const db = useDB((st) => st.db)
  const notes = useMemo(() => notesOf(db, storeId, { includeHidden: true }).reverse(), [db, storeId])
  const [filter, setFilter] = useState<NoteFilter>('all')
  const counts = useMemo(
    () => ({
      all: notes.length,
      shown: notes.filter((n) => !n.hidden).length,
      hidden: notes.filter((n) => n.hidden).length,
      reported: notes.filter((n) => n.reports > 0).length,
    }),
    [notes],
  )
  const list = notes.filter((n) =>
    filter === 'shown' ? !n.hidden : filter === 'hidden' ? n.hidden : filter === 'reported' ? n.reports > 0 : true,
  )

  const toggle = (n: TreeNote) => {
    const r = actions.hideNote(n.id, !n.hidden)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    toast(n.hidden ? '쪽지를 다시 보이게 했어요' : '쪽지를 숨겼어요')
  }

  return (
    <Panel
      title="트리 쪽지 관리"
      marks={['P5']}
      sub="트리에 걸린 쪽지를 최신순으로 보여줘요. 불편한 쪽지는 숨기면 손님 트리와 매장 스크린에서 바로 사라져요."
      actions={
        <Segmented<NoteFilter>
          label="쪽지 보기"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `전체 ${counts.all}` },
            { value: 'shown', label: `보이는 쪽지 ${counts.shown}` },
            { value: 'hidden', label: `숨김 ${counts.hidden}` },
            { value: 'reported', label: `신고 ${counts.reported}` },
          ]}
        />
      }
    >
      {list.length === 0 ? (
        <Empty title={notes.length === 0 ? '아직 걸린 쪽지가 없어요' : '여기에 해당하는 쪽지가 없어요'}>
          {notes.length === 0 ? '손님이 트리에 쪽지를 걸면 여기에 바로 보여요.' : '위에서 다른 보기를 골라보세요.'}
        </Empty>
      ) : (
        <ul className={l.notes}>
          {list.map((n) => {
            const paper = paperStyle(n.paper)
            return (
              <li key={n.id} className={cx(l.note, n.hidden && l.noteHidden)}>
                <p className={l.paper} style={{ background: paper.bg, color: paper.ink }}>
                  {n.text}
                </p>
                <div className={l.meta}>
                  {n.showTable ? <TableTag no={n.fromTable} /> : <Pill>익명</Pill>}
                  {n.toTable !== undefined && <span>{n.toTable}번 테이블 지목</span>}
                  <span className={l.metaTime}>{ago(n.createdAt, now)}</span>
                  {n.reports > 0 && (
                    <Pill tone="berry" icon={<Flag aria-hidden />}>
                      신고 {n.reports}
                    </Pill>
                  )}
                  {n.hidden && <Pill className={l.hiddenPill}>숨김</Pill>}
                </div>
                <Button variant={n.hidden ? 'pine' : 'snow'} icon={n.hidden ? <Eye /> : <EyeOff />} onClick={() => toggle(n)}>
                  {n.hidden ? '다시 보이기' : '숨기기'}
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
