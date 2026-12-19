// 테이블 나가기 확인. 열린 채팅은 끝나고, 같은 테이블 일행의 폰도 함께 나가진다(테이블 하나 = 그룹 하나).

import { Coins, LogOut, MessageCircle, Ticket, TreePine, Users } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Sheet } from '../../components/ui'
import { couponState, couponsOf } from '../../domain/selectors'
import type { Group, Store } from '../../domain/types'
import { useNow } from '../../lib/time'
import { toast } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './profile.module.css'

export function LeaveSheet({ me, store, onClose }: { me: Group; store: Store; onClose: () => void }) {
  const nav = useNavigate()
  const db = useDB((st) => st.db)
  const now = useNow(10_000)
  const { open, coupons } = useMemo(
    () => ({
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
          <span>트리에서 {me.tableNo}번 테이블이 내려가요. 이미 건 쪽지는 그대로 남아요.</span>
        </li>
        <li>
          <Users aria-hidden />
          <span>같은 테이블 일행의 폰에서도 함께 나가져요.</span>
        </li>
        <li>
          <MessageCircle aria-hidden />
          <span>{open > 0 ? `지금 열린 채팅 ${open}개가 바로 끝나요.` : '열려 있는 채팅이 있으면 바로 끝나요.'}</span>
        </li>
        {me.credits > 0 && (
          <li>
            <Coins aria-hidden />
            <span>남은 크레딧 {me.credits}개도 함께 사라져요.</span>
          </li>
        )}
        {coupons > 0 && (
          <li className={s.leaveWarn}>
            <Ticket aria-hidden />
            <span>아직 안 쓴 쿠폰 {coupons}장은 나가면 다시 볼 수 없어요. 나가기 전에 직원에게 보여주세요.</span>
          </li>
        )}
      </ul>
      <div className={s.sheetBtns}>
        <Button variant="ghost" onClick={onClose}>
          계속 있을게요
        </Button>
        <Button variant="berry" block icon={<LogOut />} onClick={leave}>
          나가기
        </Button>
      </div>
    </Sheet>
  )
}
