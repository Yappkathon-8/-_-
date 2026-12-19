// 내 테이블 (/s/:storeId/me) — 매장 셸 안.
// 우리 테이블 카드(멤버 아바타 3D, 어필) → 바꾸기(입장 화면의 등록 폼 조각 재사용)
// → 다른 테이블에 보이는 모습(공개 범위) → 크레딧 → 테이블 나가기.

import { ChevronRight, Lock, LogOut, PenLine, Shirt } from 'lucide-react'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, Pill, cx } from '../../components/ui'
import { questionById } from '../../data/catalog'
import type { Group, Store } from '../../domain/types'
import { useMe, useStore } from '../../store/useDB'
import { filledMetaCount, memberName } from '../entry/draft'
import { AvatarStage, GoalIcon, OrnamentArt, budgetParts, ornamentColorName, ornamentShapeLabel } from '../entry/editors'
import { CreditsSection } from './CreditsSection'
import { AppealSheet, ContactsSheet, LeaveSheet, MembersSheet, OrnamentSheet } from './EditSheets'
import s from './profile.module.css'
import { SeenByOthers } from './SeenByOthers'

type SheetKind = 'members' | 'appeal' | 'ornament' | 'contacts' | 'leave'

export function ProfilePage() {
  const { storeId = '' } = useParams()
  const me = useMe()
  const store = useStore(storeId)
  // StoreShell 이 입장한 테이블만 들여보내지만, 퇴장 직후 한 번 더 그려질 수 있어 막아 둔다
  if (!me || !store || me.storeId !== store.id) return null
  return <MyTable me={me} store={store} />
}

function MyTable({ me, store }: { me: Group; store: Store }) {
  const [sheet, setSheet] = useState<SheetKind | null>(null)
  const close = useCallback(() => setSheet(null), [])

  return (
    <div className={s.page}>
      <TableCard me={me} store={store} paused={sheet !== null} />

      <section className={s.section} aria-labelledby="edit-title">
        <h2 id="edit-title" className={s.sectionTitle}>
          우리 테이블 바꾸기
        </h2>
        <div className={s.editList}>
          <EditRow
            icon={<Shirt />}
            title="멤버와 아바타"
            sub={`멤버 ${me.members.length}명의 이름, 성별, 옷차림`}
            onClick={() => setSheet('members')}
          />
          <EditRow
            icon={<PenLine />}
            title="질문과 어필"
            sub={`질문 ${me.answers.length}개, 관심사 ${me.interests.length}개, 오늘의 목표`}
            onClick={() => setSheet('appeal')}
          />
          <EditRow
            icon={<OrnamentArt shape={me.ornament.shape} color={me.ornament.color} size={32} face={false} />}
            title="트리 오너먼트"
            sub={`${ornamentColorName(me.ornament.color)} ${ornamentShapeLabel(me.ornament.shape)}`}
            marks={['H3']}
            onClick={() => setSheet('ornament')}
          />
          <ContactsRow me={me} onClick={() => setSheet('contacts')} />
        </div>
      </section>

      <section className={s.section} aria-labelledby="seen-title">
        <div className={s.sectionHead}>
          <h2 id="seen-title" className={s.sectionTitle}>
            다른 테이블에는 이렇게 보여요
          </h2>
          <Mark items={['W6']} />
        </div>
        <p className={s.sectionLead}>연락처는 공개 범위에 따라 보이는 테이블이 달라요. 보는 테이블을 바꿔가며 확인해보세요.</p>
        <SeenByOthers members={me.members} tableNo={me.tableNo} />
        <Button variant="snow" icon={<Lock />} className={s.inlineBtn} onClick={() => setSheet('contacts')}>
          공개 범위 바꾸기
        </Button>
      </section>

      <CreditsSection me={me} store={store} />

      <div className={s.leave}>
        <Button variant="ghost" icon={<LogOut />} className={s.leaveBtn} onClick={() => setSheet('leave')}>
          테이블 나가기
        </Button>
      </div>

      {sheet === 'members' && <MembersSheet me={me} onClose={close} />}
      {sheet === 'appeal' && <AppealSheet me={me} onClose={close} />}
      {sheet === 'ornament' && <OrnamentSheet me={me} onClose={close} />}
      {sheet === 'contacts' && <ContactsSheet me={me} onClose={close} />}
      {sheet === 'leave' && <LeaveSheet me={me} store={store} onClose={close} />}
    </div>
  )
}

// ───────────────────────── 우리 테이블 카드 ─────────────────────────

function TableCard({ me, store, paused }: { me: Group; store: Store; paused: boolean }) {
  const male = me.members.filter((m) => m.gender === '남').length
  const female = me.members.length - male
  const stageMembers = useMemo(() => me.members.map((m, i) => ({ id: m.id, outfit: m.outfit, name: memberName(m, i) })), [me.members])
  const [budget] = budgetParts(me.budget)

  return (
    <section className={cx(s.card, 'patch')} aria-labelledby="my-table-title">
      <div className={s.cardHead}>
        <div className={s.cardTitleWrap}>
          <p className={s.cardStore}>{store.name}</p>
          <h1 id="my-table-title" className={s.cardTitle}>
            {me.tableNo}번 테이블
          </h1>
          <div className={s.pills}>
            <Pill>{me.members.length}명</Pill>
            {male > 0 && <Pill className={s.pillMale}>남 {male}</Pill>}
            {female > 0 && <Pill className={s.pillFemale}>여 {female}</Pill>}
          </div>
        </div>
        <div className={s.cardOrnament}>
          <OrnamentArt
            shape={me.ornament.shape}
            color={me.ornament.color}
            tableNo={me.tableNo}
            size={88}
            title={`트리에 걸린 ${ornamentColorName(me.ornament.color)} ${ornamentShapeLabel(me.ornament.shape)} 오너먼트`}
          />
        </div>
      </div>

      <div className={s.stageBox}>
        <AvatarStage members={stageMembers} height={210} paused={paused} />
        <Mark items={['S9']} float style={{ top: 12, left: 12 }} />
      </div>

      <div className={s.appeal}>
        <div className={s.appealHead}>
          <h2 className={s.appealTitle}>우리 어필</h2>
          <Mark items={['H5', 'W5', 'Y5']} />
        </div>
        {me.intro ? (
          <p className={cx(s.intro, 'hand')}>“{me.intro}”</p>
        ) : (
          <p className={s.introEmpty}>한 줄 소개를 적으면 오너먼트에 함께 보여요.</p>
        )}
        <div className={s.tagRow}>
          {me.goal && (
            <span className={s.goalTag}>
              <GoalIcon goal={me.goal} size={16} />
              {me.goal}
            </span>
          )}
          {me.mood && <span className={s.moodTag}>{me.mood}</span>}
          {me.interests.map((it) => (
            <span key={it} className={s.interestTag}>
              {it}
            </span>
          ))}
        </div>
        {me.answers.length > 0 && (
          <ul className={s.qa}>
            {me.answers.map((a) => (
              <li key={a.qid} className={s.qaItem}>
                <span className={s.qaQ}>{questionById(a.qid)?.text ?? a.qid}</span>
                <span className={s.qaA}>{a.answer}</span>
              </li>
            ))}
          </ul>
        )}
        <p className={s.budgetLine}>
          2차 예산 <b>{budget}</b>
        </p>
      </div>
    </section>
  )
}

// ───────────────────────── 바꾸기 줄 ─────────────────────────

function EditRow({ icon, title, sub, marks, onClick }: { icon: ReactNode; title: string; sub: string; marks?: string[]; onClick: () => void }) {
  return (
    <div className={s.editRow}>
      <button type="button" className={s.editBtn} onClick={onClick}>
        <span className={s.editIcon} aria-hidden>
          {icon}
        </span>
        <span className={s.editText}>
          <span className={s.editTitle}>{title}</span>
          <span className={s.editSub}>{sub}</span>
        </span>
        <ChevronRight className={s.editChevron} aria-hidden />
      </button>
      {marks && <Mark items={marks} float style={{ top: -10, right: 18 }} />}
    </div>
  )
}

function ContactsRow({ me, onClick }: { me: Group; onClick: () => void }) {
  const filled = me.members.reduce((n, m) => n + filledMetaCount(m), 0)
  return (
    <EditRow
      icon={<Lock />}
      title="연락처와 공개 범위"
      sub={filled ? `연락처 ${filled}개를 남겼어요` : '남긴 연락처가 없어요'}
      marks={['W6', 'S10']}
      onClick={onClick}
    />
  )
}
