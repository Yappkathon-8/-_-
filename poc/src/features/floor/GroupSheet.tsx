// 테이블을 누르면 뜨는 그룹 시트 — 프로필과 크레딧 채팅 신청 (성빈 S8 조정, 결정 3·4·7).

import { Bell, Check, Clock, MessageCircle, X } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Countdown, CreditPill, GenderBar, Sheet } from '../../components/ui'
import { questionById } from '../../data/catalog'
import { openRoomWith, pendingBetween, relation, visibleMeta } from '../../domain/selectors'
import type { DB, Group, Store } from '../../domain/types'
import { toast } from '../../lib/toast'
import { actions } from '../../store/useDB'
import s from './floor.module.css'

interface Props {
  db: DB
  store: Store
  me?: Group
  groupId: string | null
  onClose: () => void
}

export function GroupSheet({ db, store, me, groupId, onClose }: Props) {
  const g = groupId ? db.groups[groupId] : undefined
  const open = !!g && g.active
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        g ? (
          <span className={s.sheetTitle}>
            {g.tableNo}번 테이블
            <Mark items={['S8', 'S9']} />
          </span>
        ) : undefined
      }
    >
      {g && <Body db={db} store={store} me={me} g={g} onClose={onClose} />}
    </Sheet>
  )
}

function Body({ db, store, me, g, onClose }: { db: DB; store: Store; me?: Group; g: Group; onClose: () => void }) {
  const navigate = useNavigate()
  const self = me?.id === g.id
  const rel = relation(db, me?.id, g.id)
  const room = useMemo(() => (me && !self ? openRoomWith(db, me.id, g.id) : undefined), [db, me, g.id, self])
  const pending = useMemo(() => (me && !self ? pendingBetween(db, me.id, g.id) : undefined), [db, me, g.id, self])
  const male = g.members.filter((m) => m.gender === '남').length
  const female = g.members.length - male
  const { chatCost, chatMinutes, requestTimeoutSec } = store.policy
  const short = !!me && me.credits < chatCost

  const request = () => {
    if (!me) return
    const r = actions.requestChat(me.id, g.id)
    if (!r.ok) {
      toast(r.code === 'credits' ? `${r.error} 주문하면 직원이 크레딧을 넣어줘요.` : r.error, 'error')
      return
    }
    toast(`${g.tableNo}번 테이블에 채팅을 신청했어요. 수락하면 ${chatMinutes}분 동안 대화할 수 있어요`, 'success')
  }
  const cancel = () => {
    if (!me || !pending) return
    const r = actions.cancelRequest(pending.id, me.id)
    if (!r.ok) return toast(r.error, 'error')
    toast(`신청을 취소했어요. ${pending.cost}크레딧을 돌려받았어요`, 'success')
  }
  const respond = (accept: boolean) => {
    if (!me || !pending) return
    const r = actions.respondRequest(pending.id, me.id, accept)
    if (!r.ok) return toast(r.error, 'error')
    if (accept && r.value) {
      onClose()
      navigate(`/s/${store.id}/chat/${r.value}`)
    } else toast('신청을 거절했어요. 상대 테이블은 크레딧을 돌려받아요')
  }

  return (
    <div className={s.sheet}>
      <div className={s.who}>
        <div className={s.headcount}>
          <span className="display">{g.members.length}명</span>
          <span className={s.muted}>남 {male}, 여 {female}</span>
        </div>
        <GenderBar male={male} female={female} />
        <ul className={s.members}>
          {g.members.map((m) => {
            const meta = visibleMeta(rel, m)
            return (
              <li key={m.id} className={s.member}>
                <span className={m.gender === '남' ? s.chipM : s.chipF} style={{ background: m.outfit.topColor }} aria-hidden />
                <span className={s.nick}>{m.nickname}</span>
                {meta.map((x) => (
                  <span key={x.key} className={s.meta}>
                    {x.label} {x.value}
                  </span>
                ))}
              </li>
            )
          })}
        </ul>
      </div>

      {g.intro && <p className={`hand ${s.intro}`}>“{g.intro}”</p>}

      <div className={s.facts}>
        {g.goal && (
          <div>
            <span className={s.factLabel}>오늘의 목표</span>
            <strong>{g.goal}</strong>
          </div>
        )}
        {g.mood && (
          <div>
            <span className={s.factLabel}>좋아하는 분위기</span>
            <strong>{g.mood}</strong>
          </div>
        )}
      </div>

      {g.interests.length > 0 && (
        <div className={s.tags}>
          {g.interests.map((t) => (
            <span key={t} className={s.tag}>
              {t}
            </span>
          ))}
        </div>
      )}

      {g.answers.length > 0 && (
        <ul className={`patch ${s.answers}`}>
          {g.answers.map((a) => (
            <li key={a.qid}>
              <span className={s.q}>{questionById(a.qid)?.text ?? a.qid}</span>
              <span className={s.a}>{a.answer}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="seam" />

      {self ? (
        <ButtonLink to={`/s/${store.id}/me`} variant="gold" block size="l">
          우리 테이블 꾸미기
        </ButtonLink>
      ) : !me ? (
        <p className={s.muted}>테이블 QR로 들어오면 채팅을 신청할 수 있어요.</p>
      ) : room ? (
        <ButtonLink to={`/s/${store.id}/chat/${room.id}`} variant="berry" block size="l" icon={<MessageCircle size={18} aria-hidden />}>
          채팅방 열기
        </ButtonLink>
      ) : pending && pending.from === me.id ? (
        <div className={s.waiting}>
          <div className={s.waitRow}>
            <Clock size={18} aria-hidden />
            <span>
              답을 기다리는 중이에요 <Countdown until={pending.expiresAt} />
            </span>
            <Mark items={['P4']} />
          </div>
          <p className={s.muted}>답이 없으면 {pending.cost}크레딧을 자동으로 돌려받아요.</p>
          <Button variant="snow" block onClick={cancel} icon={<X size={18} aria-hidden />}>
            신청 취소하기
          </Button>
        </div>
      ) : pending ? (
        <div className={s.waiting}>
          <div className={s.waitRow}>
            <Bell size={18} aria-hidden />
            <span>
              이 테이블이 채팅을 신청했어요 <Countdown until={pending.expiresAt} />
            </span>
          </div>
          <div className={s.twin}>
            <Button variant="snow" onClick={() => respond(false)}>
              거절하기
            </Button>
            <Button variant="berry" onClick={() => respond(true)} icon={<Check size={18} aria-hidden />}>
              수락하기
            </Button>
          </div>
        </div>
      ) : (
        <div className={s.ask}>
          <div className={s.askHead}>
            <CreditPill credits={me.credits} />
            <Mark items={['H7', 'W7', 'D3', 'S12', 'P4']} />
          </div>
          <Button variant="berry" block size="l" onClick={request} disabled={short} icon={<MessageCircle size={18} aria-hidden />}>
            채팅 신청하기 (크레딧 {chatCost})
          </Button>
          {short ? (
            <p className={s.hint}>크레딧이 {chatCost - me.credits}개 모자라요. 주문하면 직원이 크레딧을 넣어줘요.</p>
          ) : (
            <p className={s.hint}>
              신청하면 상대 테이블 핸드폰이 진동하고 푸시 알림이 가요. 수락하면 {chatMinutes}분 동안 둘만 보는 채팅이 열리고, 거절하거나 {requestTimeoutSec}초 안에
              답이 없으면 크레딧을 돌려받아요.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
