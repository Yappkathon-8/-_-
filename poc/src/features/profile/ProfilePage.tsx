// 내 테이블 (/s/:storeId/me) — 매장 셸 안.
// 우리 테이블 카드(사진, 번호, 인원, 소개, SNS) + 어필 고치기 → 아바타 꾸미기(바로 저장)
// → 크레딧(잔액, 내역, 채팅 비용, 주문 적립) → 테이블 나가기.

import { Camera, LogOut, PenLine } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Button, Pill, cx } from '../../components/ui'
import { SCOPE_LABEL } from '../../domain/policy'
import type { Group, Store } from '../../domain/types'
import { useMe, useStore } from '../../store/useDB'
import { AppealSheet } from '../entry/AppealSheet'
import { genderCounts } from '../entry/appeal'
import { AvatarSection, useAvatarDraft } from './AvatarSection'
import { CreditsSection } from './CreditsSection'
import { LeaveSheet } from './LeaveSheet'
import s from './profile.module.css'

export function ProfilePage() {
  const { storeId = '' } = useParams()
  const me = useMe()
  const store = useStore(storeId)
  // StoreShell 이 입장한 테이블만 들여보내지만, 퇴장 직후 한 번 더 그려질 수 있어 막아 둔다
  if (!me || !store || me.storeId !== store.id) return null
  return <MyTable me={me} store={store} />
}

function MyTable({ me, store }: { me: Group; store: Store }) {
  const [appeal, setAppeal] = useState(false)
  const [leave, setLeave] = useState(false)
  const closeAppeal = useCallback(() => setAppeal(false), [])
  const closeLeave = useCallback(() => setLeave(false), [])
  const avatar = useAvatarDraft(me)
  // 시트는 열릴 때의 멤버로 시작하니, 기다리던 아바타 저장을 먼저 보낸다
  const openAppeal = () => {
    avatar.flush()
    setAppeal(true)
  }

  return (
    <div className="page">
      <TableCard me={me} store={store} onEdit={openAppeal} />
      <AvatarSection avatar={avatar} covered={appeal || leave} onSetHeadcount={openAppeal} />
      <CreditsSection me={me} store={store} />
      <section className="section">
        <Button
          variant="ghost"
          block
          icon={<LogOut />}
          onClick={() => {
            avatar.flush()
            setLeave(true)
          }}
        >
          테이블 나가기
        </Button>
      </section>

      <AppealSheet open={appeal} onClose={closeAppeal} />
      {leave && <LeaveSheet me={me} store={store} onClose={closeLeave} />}
    </div>
  )
}

function TableCard({ me, store, onEdit }: { me: Group; store: Store; onEdit: () => void }) {
  const { male, female } = genderCounts(me.members)
  const sns = me.sns?.value.trim()
  return (
    <section className="section" aria-labelledby="my-table-title">
      <div className={cx('patch', s.card)}>
        <div className={s.head}>
          <div className={s.photo}>{me.photo ? <img src={me.photo} alt="우리 테이블 사진" /> : <Camera aria-hidden />}</div>
          <div className={s.headText}>
            <p className={s.store}>{store.name}</p>
            <h1 id="my-table-title" className={s.title}>
              {me.tableNo}번 테이블
            </h1>
          </div>
        </div>

        <dl className={s.facts}>
          <div className={s.fact}>
            <dt>인원</dt>
            <dd>
              {me.members.length === 0 && <span className={s.muted}>인원 미정</span>}
              {male > 0 && <Pill className={s.male}>남 {male}</Pill>}
              {female > 0 && <Pill className={s.female}>여 {female}</Pill>}
            </dd>
          </div>
          <div className={s.fact}>
            <dt>한 줄 소개</dt>
            <dd>{me.intro ? me.intro : <span className={s.muted}>아직 없어요</span>}</dd>
          </div>
          <div className={s.fact}>
            <dt>인스타그램</dt>
            <dd>
              {sns && me.sns ? (
                <>
                  <span className={s.sns}>{sns}</span>
                  <Pill>{SCOPE_LABEL[me.sns.scope]}</Pill>
                </>
              ) : (
                <span className={s.muted}>아직 없어요</span>
              )}
            </dd>
          </div>
        </dl>

        {me.interests.length > 0 && (
          <div className={s.tags}>
            {me.interests.map((it) => (
              <span key={it} className={s.tag}>
                {it}
              </span>
            ))}
          </div>
        )}

        <Button variant="berry" block icon={<PenLine />} onClick={onEdit}>
          어필 고치기
        </Button>
      </div>
    </section>
  )
}
