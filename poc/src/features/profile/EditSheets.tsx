// 내 테이블 고치기 시트 — 입장 화면의 등록 폼 조각을 그대로 다시 쓴다.
// 열 때마다 지금 값으로 초안을 만들고, 저장하면 actions.updateGroup → '저장했어요'.
// 테이블 나가기 확인도 여기 있다 (대기 중인 신청은 환불, 열린 채팅은 종료).

import { Coins, LogOut, MessageCircle, Ticket, TreePine, Undo2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, Sheet } from '../../components/ui'
import type { GroupProfile } from '../../domain/logic'
import { couponState, couponsOf } from '../../domain/selectors'
import type { Group, Store } from '../../domain/types'
import { useNow } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import { appealIssue, appealOf, appealPatch, draftMembersOf, finalizeMembers, membersIssue, type DraftMember } from '../entry/draft'
import { AppealEditor, ContactEditor, MembersEditor, OrnamentPicker, OutfitEditor } from '../entry/editors'
import s from './profile.module.css'
import { SeenByOthers } from './SeenByOthers'

interface SheetProps {
  me: Group
  onClose: () => void
}

function save(id: string, patch: Partial<GroupProfile>, done: () => void) {
  const r = actions.updateGroup(id, patch)
  if (!r.ok) {
    toast(r.error, 'error')
    return
  }
  toast('저장했어요', 'success')
  done()
}

function SheetActions({ onClose, onSave, issue }: { onClose: () => void; onSave: () => void; issue?: string }) {
  return (
    <div className={s.sheetActions}>
      {issue && (
        <p className={s.sheetIssue} role="status">
          {issue}
        </p>
      )}
      <div className={s.sheetBtns}>
        <Button variant="ghost" onClick={onClose}>
          닫기
        </Button>
        <Button variant="berry" block onClick={onSave}>
          저장하기
        </Button>
      </div>
    </div>
  )
}

function SheetTitle({ children, marks }: { children: ReactNode; marks: string[] }) {
  return (
    <span className={s.sheetTitle}>
      {children}
      <Mark items={marks} />
    </span>
  )
}

/** 멤버와 아바타 (성빈 S9, 대현 H4) */
export function MembersSheet({ me, onClose }: SheetProps) {
  const [members, setMembers] = useState<DraftMember[]>(() => draftMembersOf(me))
  const issue = membersIssue(members)
  return (
    <Sheet open onClose={onClose} title={<SheetTitle marks={['S9', 'H4']}>멤버와 아바타</SheetTitle>}>
      <div className={s.sheetBody}>
        <MembersEditor members={members} onChange={setMembers} />
        <hr className="seam" />
        <OutfitEditor members={members} onChange={setMembers} stickyTop="30px" stageHeight={190} />
      </div>
      <SheetActions
        issue={issue}
        onClose={onClose}
        onSave={() => {
          if (issue) {
            toast(issue, 'error')
            return
          }
          save(me.id, { members: finalizeMembers(members) }, onClose)
        }}
      />
    </Sheet>
  )
}

/** 질문과 어필 (대현 H5, 시우 W5, 예원 Y5 — Y5 마커는 편집기 안 '오늘의 목표'에) */
export function AppealSheet({ me, onClose }: SheetProps) {
  const [appeal, setAppeal] = useState(() => appealOf(me))
  const issue = appealIssue(appeal)
  return (
    <Sheet open onClose={onClose} title={<SheetTitle marks={['H5', 'W5']}>질문과 어필</SheetTitle>}>
      <div className={s.sheetBody}>
        <AppealEditor value={appeal} onChange={setAppeal} />
      </div>
      <SheetActions
        issue={issue}
        onClose={onClose}
        onSave={() => {
          if (issue) {
            toast(issue, 'error')
            return
          }
          save(me.id, appealPatch(appeal), onClose)
        }}
      />
    </Sheet>
  )
}

/** 트리 오너먼트 (대현 H3) */
export function OrnamentSheet({ me, onClose }: SheetProps) {
  const [ornament, setOrnament] = useState(() => ({ ...me.ornament }))
  return (
    <Sheet open onClose={onClose} title={<SheetTitle marks={['H3']}>트리 오너먼트</SheetTitle>}>
      <div className={s.sheetBody}>
        <OrnamentPicker value={ornament} onChange={setOrnament} tableNo={me.tableNo} />
      </div>
      <SheetActions onClose={onClose} onSave={() => save(me.id, { ornament }, onClose)} />
    </Sheet>
  )
}

/** 연락처와 공개 범위 (시우 W6, 성빈 S10) — 고치는 동안 다른 테이블에 어떻게 보일지 바로 보여준다 */
export function ContactsSheet({ me, onClose }: SheetProps) {
  const [members, setMembers] = useState<DraftMember[]>(() => draftMembersOf(me))
  return (
    <Sheet open onClose={onClose} title={<SheetTitle marks={['W6', 'S10']}>연락처와 공개 범위</SheetTitle>}>
      <div className={s.sheetBody}>
        <p className={s.sheetLead}>남기고 싶은 것만 적어요. 항목마다 누구에게 보일지 고를 수 있어요.</p>
        <ContactEditor members={members} onChange={setMembers} alwaysOpen />
        <hr className="seam" />
        <h3 className={s.subTitle}>저장하면 이렇게 보여요</h3>
        <SeenByOthers members={members} tableNo={me.tableNo} />
      </div>
      <SheetActions onClose={onClose} onSave={() => save(me.id, { members: finalizeMembers(members) }, onClose)} />
    </Sheet>
  )
}

/** 테이블 나가기 확인 */
export function LeaveSheet({ me, store, onClose }: SheetProps & { store: Store }) {
  const nav = useNavigate()
  const db = useDB((st) => st.db)
  const now = useNow(10_000)
  const { pending, open, coupons } = useMemo(
    () => ({
      pending: Object.values(db.requests).filter((r) => r.status === 'pending' && (r.from === me.id || r.to === me.id)).length,
      open: Object.values(db.rooms).filter((r) => r.status === 'open' && (r.a === me.id || r.b === me.id)).length,
      coupons: couponsOf(db, me.id).filter((c) => couponState(c, now) === 'ready').length,
    }),
    [db, me.id, now],
  )

  const leave = () => {
    const r = actions.leaveTable(me.id)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    toast('테이블에서 나왔어요')
    nav(`/store/${store.id}`)
  }

  return (
    <Sheet open onClose={onClose} title="테이블에서 나갈까요?">
      <ul className={s.leaveList}>
        <li>
          <TreePine aria-hidden />
          <span>트리에서 {me.tableNo}번 테이블 오너먼트가 내려가요. 이미 건 쪽지는 그대로 남아요.</span>
        </li>
        <li>
          <Undo2 aria-hidden />
          <span>
            {pending > 0
              ? `답을 기다리는 채팅 신청 ${pending}건은 취소되고, 신청한 테이블에 크레딧을 돌려드려요.`
              : '답을 기다리는 채팅 신청이 있으면 취소되고, 신청한 테이블에 크레딧을 돌려드려요.'}
          </span>
        </li>
        <li>
          <MessageCircle aria-hidden />
          <span>{open > 0 ? `지금 열린 채팅 ${open}개가 바로 끝나요.` : '열려 있는 채팅이 있으면 바로 끝나요.'}</span>
        </li>
        {me.credits > 0 && (
          <li>
            <Coins aria-hidden />
            <span>남은 크레딧 {me.credits}개는 이 테이블과 함께 사라져요.</span>
          </li>
        )}
        {coupons > 0 && (
          <li className={s.leaveWarn}>
            <Ticket aria-hidden />
            <span>아직 안 쓴 쿠폰 {coupons}장은 나가면 이 화면에서 다시 볼 수 없어요. 나가기 전에 직원에게 보여주세요.</span>
          </li>
        )}
      </ul>
      <div className={s.sheetBtns}>
        <Button variant="ghost" onClick={onClose}>
          계속 있을게요
        </Button>
        <Button variant="berry" block icon={<LogOut />} onClick={leave}>
          테이블 나가기
        </Button>
      </div>
    </Sheet>
  )
}
