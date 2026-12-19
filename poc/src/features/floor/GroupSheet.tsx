// 테이블을 누르면 뜨는 그룹 시트 — 테이블 사진·SNS·인원과 크레딧 채팅 걸기 (성빈 S8 조정, 결정 3·4·7).
// 수정사항(사용자): 수락·거절 단계가 없다. 채팅을 걸면 크레딧을 쓰고 바로 5분 채팅방이 열린다.
// 인원은 선택 입력이라 비어 있을 수 있다 → '인원 미정'.
// 2차 수정사항: 합석 중인 테이블에는 채팅을 걸 수 없고, 우리가 합석 중이면 다른 테이블에 채팅을 걸 수 없다
// → 채팅 걸기 버튼을 막고 이유를 한 줄로 보여준다. 그래도 실패하면(동기화 지연) requestChat 의 오류를 토스트로 띄운다.

import { AtSign, MessageCircle } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Countdown, CreditPill, GenderBar, Sheet } from '../../components/ui'
import { questionById } from '../../data/catalog'
import { activeMatchOf, canSee, isJoined, openRoomWith, relation, visibleMeta } from '../../domain/selectors'
import type { DB, Group, Store } from '../../domain/types'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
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
            {isJoined(db, g.id) && <span className={s.joinedTag}>합석 중</span>}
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
  const members = g.members ?? []
  const known = members.length
  const male = members.filter((m) => m.gender === '남').length
  const female = known - male
  const sns = g.sns && g.sns.value.trim() && canSee(g.sns.scope, rel) ? g.sns.value.trim() : undefined
  const { chatCost, chatMinutes } = store.policy
  const short = !!me && me.credits < chatCost
  // 합석 규칙: 우리와 합석 중 / 우리가 다른 테이블과 합석 중 / 상대가 합석 중
  const theirMatch = activeMatchOf(db, g.id)
  const withUs = !!me && !!theirMatch && (theirMatch.a === me.id || theirMatch.b === me.id)
  const blocked =
    !me || self
      ? undefined
      : withUs
        ? '지금 우리와 합석 중인 테이블이에요'
        : isJoined(db, me.id)
          ? '합석 중에는 다른 테이블에 채팅을 걸 수 없어요'
          : theirMatch
            ? '지금 합석 중인 테이블이에요'
            : undefined

  const goRoom = (roomId: string) => {
    onClose()
    navigate(`/s/${store.id}/chat/${roomId}`)
  }

  const startChat = () => {
    if (!me) return
    const r = actions.requestChat(me.id, g.id)
    if (r.ok) return goRoom(r.value)
    if (r.code === 'open') {
      const existing = openRoomWith(useDB.getState().db, me.id, g.id)
      if (existing) return goRoom(existing.id)
    }
    toast(r.error, 'error')
  }

  return (
    <div className={s.sheet}>
      <div className={s.profile}>
        {g.photo ? (
          <img className={s.photo} src={g.photo} alt={`${g.tableNo}번 테이블 사진`} />
        ) : (
          <span className={s.photoEmpty} aria-hidden>
            {g.tableNo}
          </span>
        )}
        <div className={s.profileText}>
          {known > 0 ? (
            <div className={s.count}>
              <span className={s.countTotal}>{known}명</span>
              <span className={s.countM}>남 {male}</span>
              <span className={s.countF}>여 {female}</span>
            </div>
          ) : (
            <p className={s.unknown}>인원 미정</p>
          )}
          {sns && (
            <p className={s.sns}>
              <AtSign size={16} strokeWidth={2.4} aria-hidden />
              <span className={s.sr}>SNS</span>
              {sns}
            </p>
          )}
        </div>
      </div>

      {known > 0 && (
        <div className={s.who}>
          <GenderBar male={male} female={female} />
          <ul className={s.members}>
            {members.map((m) => {
              const meta = visibleMeta(rel, m)
              return (
                <li key={m.id} className={s.member}>
                  <span className={m.gender === '남' ? s.chipM : s.chipF} style={{ background: m.outfit?.topColor }} aria-hidden />
                  <span className={s.nick}>{m.nickname || (m.gender === '남' ? '남자 일행' : '여자 일행')}</span>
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
      )}

      {g.intro && <p className={s.intro}>{g.intro}</p>}

      {(g.goal || g.mood) && (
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
      )}

      {g.interests?.length > 0 && (
        <div className={s.tags}>
          {g.interests.map((t) => (
            <span key={t} className={s.tag}>
              {t}
            </span>
          ))}
        </div>
      )}

      {g.answers?.length > 0 && (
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
        <p className={s.hint}>테이블 QR로 들어오면 채팅을 걸 수 있어요.</p>
      ) : room ? (
        <div className={s.ask}>
          <ButtonLink to={`/s/${store.id}/chat/${room.id}`} variant="berry" block size="l" icon={<MessageCircle size={18} aria-hidden />}>
            채팅방 열기
          </ButtonLink>
          <p className={s.hint}>
            지금 이 테이블과 대화 중이에요. 남은 시간 <Countdown until={room.endsAt} />
          </p>
        </div>
      ) : blocked ? (
        <div className={s.ask}>
          <Button variant="berry" block size="l" disabled icon={<MessageCircle size={18} aria-hidden />}>
            채팅 걸기 (크레딧 {chatCost})
          </Button>
          <p className={s.hint}>{blocked}</p>
        </div>
      ) : (
        <div className={s.ask}>
          <div className={s.askHead}>
            <span className={s.askLabel}>우리 크레딧</span>
            <CreditPill credits={me.credits} />
            <Mark items={['H7', 'W7', 'D3', 'S12']} />
          </div>
          <Button variant="berry" block size="l" onClick={startChat} disabled={short} icon={<MessageCircle size={18} aria-hidden />}>
            채팅 걸기 (크레딧 {chatCost})
          </Button>
          <p className={s.hint}>
            {short
              ? `크레딧이 ${chatCost - me.credits}개 모자라요. 술이나 안주를 주문하면 직원이 크레딧을 넣어줘요.`
              : `걸면 바로 ${chatMinutes}분 동안 두 테이블만 보는 채팅방이 열려요. 상대 테이블 핸드폰에는 진동과 알림이 가요.`}
          </p>
        </div>
      )}
    </div>
  )
}
