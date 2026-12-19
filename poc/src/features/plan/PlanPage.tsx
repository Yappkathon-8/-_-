import { ExternalLink } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MarkLegend, Tag } from '../../components/mark/Mark'
import { Segmented, cx } from '../../components/ui'
import { DEMO_STORE_ID } from '../../data/seed'
import { DECISIONS, PROPOSERS, resolvePath, type PlanItem, type PlanStatus } from '../../data/planItems'
import type { Proposer } from '../../domain/types'
import {
  BY_PROPOSER,
  COUNTS,
  EXTRA_WHERE,
  ITEMS_BY_DECISION,
  MAX_PER_PROPOSER,
  NOTE_LABEL,
  STATUSES,
  STATUS_MEANING,
  TOTAL,
  decisionDomId,
  decisionTopic,
  groupDomId,
  itemDomId,
} from './planData'
import s from './plan.module.css'

type WhoFilter = Proposer | 'all'
type StatusFilter = PlanStatus | 'all'

const STATUS_CLASS: Record<PlanStatus, string> = { 반영: s.chipOk, 조정: s.chipAdj, 제외: s.chipOut }

export function StatusChip({ status }: { status: PlanStatus }) {
  return <span className={cx(s.chip, STATUS_CLASS[status])}>{status}</span>
}

function jump(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function PlanPage() {
  const [who, setWho] = useState<WhoFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')

  const groups = useMemo(
    () =>
      BY_PROPOSER.filter((g) => who === 'all' || g.id === who)
        .map((g) => ({ ...g, shown: g.items.filter((i) => status === 'all' || i.status === status) }))
        .filter((g) => g.shown.length > 0),
    [who, status],
  )

  return (
    <div className={s.page}>
      <header className={s.hero}>
        <h1 className={cx('display', s.title)}>기획 반영표</h1>
        <p className={s.lead}>
          노션 「테이블 트리」의 모든 기획 항목을 누구의 기획인지와 함께 정리했어요. 앱 곳곳에 붙은 이름표(마커)를 누르면 여기 적힌 원문이 보여요.
        </p>
        <ul className={s.statusList}>
          {STATUSES.map((st) => (
            <li key={st}>
              <StatusChip status={st} />
              <span className={s.num}>{COUNTS[st]}</span>
              <span className={s.meaning}>{STATUS_MEANING[st]}</span>
            </li>
          ))}
        </ul>
        <p className={cx('hand', s.total)}>모두 {TOTAL}개 항목</p>
      </header>

      <section className={cx('patch', s.card)} aria-labelledby="plan-by">
        <h2 id="plan-by" className={s.h2}>
          기획자별 항목
        </h2>
        <div className={s.bars}>
          {BY_PROPOSER.map((g) => (
            <button key={g.id} type="button" className={s.barRow} onClick={() => jump(groupDomId(g.id))}>
              <Tag who={g.id} />
              <span className={s.barTrack} aria-hidden>
                {STATUSES.map((st) =>
                  g.counts[st] ? (
                    <span key={st} className={cx(s.barSeg, STATUS_CLASS[st])} style={{ width: `${(g.counts[st] / MAX_PER_PROPOSER) * 100}%` }} />
                  ) : null,
                )}
              </span>
              <span className={s.barNum}>{g.items.length}</span>
            </button>
          ))}
        </div>
        <div className={s.legendRow}>
          <span className={s.muted}>마커 색</span>
          <MarkLegend />
        </div>
      </section>

      <section aria-labelledby="plan-decisions" className={s.section}>
        <h2 id="plan-decisions" className={s.h2}>
          결정 8가지
        </h2>
        <p className={s.muted}>기획끼리 부딪힌 부분은 직접 정해주신 대로 반영했어요.</p>
        <ol className={s.decisions}>
          {DECISIONS.map((d) => (
            <li key={d.no} id={decisionDomId(d.no)} className={s.decision}>
              <span className="pom" aria-hidden>
                {d.no}
              </span>
              <div>
                <h3 className={s.h3}>{d.topic}</h3>
                <p className={s.between}>부딪힌 기획: {d.between}</p>
                <p className={s.decided}>{d.decided}</p>
                {ITEMS_BY_DECISION[d.no]?.length ? (
                  <div className={s.idRow}>
                    {ITEMS_BY_DECISION[d.no].map((i) => (
                      <button key={i.id} type="button" className={s.idLink} onClick={() => jump(itemDomId(i.id))}>
                        {i.id}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="plan-items" className={s.section}>
        <div className={s.filterHead}>
          <h2 id="plan-items" className={s.h2}>
            전체 항목
          </h2>
          <div className={s.filters}>
            <Segmented<WhoFilter>
              label="기획자로 거르기"
              value={who}
              onChange={setWho}
              options={[{ value: 'all', label: '모두' }, ...PROPOSERS.map((p) => ({ value: p.id as WhoFilter, label: p.label }))]}
            />
            <Segmented<StatusFilter>
              label="상태로 거르기"
              value={status}
              onChange={setStatus}
              options={[{ value: 'all', label: '모두' }, ...STATUSES.map((st) => ({ value: st as StatusFilter, label: st }))]}
            />
          </div>
        </div>

        {groups.length === 0 && <p className={s.muted}>이 조건에 맞는 항목이 없어요. 거르기를 바꿔보세요.</p>}

        {groups.map((g) => (
          <div key={g.id} id={groupDomId(g.id)} className={s.group}>
            <div className={s.groupHead}>
              <Tag who={g.id} />
              <span className={s.groupCount}>{g.shown.length}개</span>
            </div>
            <ul className={s.items}>
              {g.shown.map((i) => (
                <ItemRow key={i.id} item={i} />
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  )
}

function ItemRow({ item }: { item: PlanItem }) {
  const where = item.where ?? EXTRA_WHERE[item.id] ?? []
  return (
    <li id={itemDomId(item.id)} className={cx(s.item, item.status === '제외' && s.itemOut)}>
      <div className={s.itemTop}>
        <span className={cx('num', s.itemId)}>{item.id}</span>
        <Tag who={item.by} />
        <StatusChip status={item.status} />
      </div>
      <p className={s.quote}>{item.text}</p>
      {item.note && (
        <p className={s.note}>
          <b>{NOTE_LABEL[item.status]}</b> {item.note}
        </p>
      )}
      {(item.decisions?.length || where.length) ? (
        <div className={s.itemFoot}>
          {item.decisions?.map((no) => (
            <button key={no} type="button" className={s.decLink} onClick={() => jump(decisionDomId(no))}>
              결정 {no} {decisionTopic(no)}
            </button>
          ))}
          {where.map((w) =>
            w.to ? (
              <Link key={w.label + w.to} to={resolvePath(w.to, DEMO_STORE_ID)} className={s.where}>
                <ExternalLink size={14} aria-hidden />
                {w.label}
              </Link>
            ) : (
              <span key={w.label} className={cx(s.where, s.whereStatic)}>
                {w.label}
              </span>
            ),
          )}
        </div>
      ) : null}
    </li>
  )
}
