// 크레딧 (대현 H6: 입장 무료 크레딧 / H8: 모자라면 술·안주 주문 → 직원이 크레딧 추가 / 결정 3: 채팅은 크레딧으로만)
// + 초안 D8: POS 연동 대신 직원 수기 입력. 잔액, 내역, 채팅 규칙(관리자 설정), 메뉴별 지급 크레딧.

import { Beer, Gift, MessageCircle, Timer, Undo2, type LucideIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Mark } from '../../components/mark/Mark'
import { Button, CreditPill, cx } from '../../components/ui'
import { txsOf } from '../../domain/selectors'
import type { CreditReason, Group, MenuKind, Store } from '../../domain/types'
import { hm, won } from '../../lib/time'
import { useDB } from '../../store/useDB'
import s from './profile.module.css'

const REASON: Record<CreditReason, { label: string; Icon: LucideIcon; tone: string }> = {
  entry: { label: '입장 선물', Icon: Gift, tone: s.txGold },
  chat: { label: '채팅 신청', Icon: MessageCircle, tone: s.txBerry },
  refund: { label: '돌려받은 크레딧', Icon: Undo2, tone: s.txPine },
  order: { label: '주문 적립', Icon: Beer, tone: s.txGold },
}

const KINDS: MenuKind[] = ['술', '안주']
const FIRST = 5

export function CreditsSection({ me, store }: { me: Group; store: Store }) {
  const db = useDB((st) => st.db)
  const txs = useMemo(() => [...txsOf(db, me.id)].sort((a, b) => b.at - a.at), [db, me.id])
  const [all, setAll] = useState(false)
  const shown = all ? txs : txs.slice(0, FIRST)
  const p = store.policy
  const menu = useMemo(
    () => KINDS.map((kind) => ({ kind, items: store.menu.filter((m) => m.kind === kind) })).filter((g) => g.items.length > 0),
    [store.menu],
  )

  return (
    <section className={s.section} aria-labelledby="credit-title">
      <div className={s.sectionHead}>
        <h2 id="credit-title" className={s.sectionTitle}>
          크레딧
        </h2>
        <Mark items={['H6']} />
      </div>

      <div className={s.wallet}>
        <div className={s.walletTop}>
          <span className={s.walletLabel}>남은 크레딧</span>
          <span className={s.bigCredit}>
            <CreditPill credits={me.credits} />
          </span>
        </div>
        <ul className={s.rules}>
          <li>
            <MessageCircle aria-hidden />
            <span>
              채팅 신청 1번에 <b>{p.chatCost}크레딧</b>이 들어요
            </span>
          </li>
          <li>
            <Timer aria-hidden />
            <span>
              상대가 수락하면 <b>{p.chatMinutes}분</b> 동안 두 테이블만 보는 채팅이 열려요
            </span>
          </li>
          <li>
            <Undo2 aria-hidden />
            <span>거절되거나 {p.requestTimeoutSec}초 안에 답이 없으면 크레딧을 돌려드려요</span>
          </li>
        </ul>
      </div>

      <h3 className={s.subTitle}>크레딧 내역</h3>
      {txs.length === 0 ? (
        <p className={s.muted}>아직 크레딧 내역이 없어요. 술이나 안주를 주문하면 여기에 쌓여요.</p>
      ) : (
        <ul className={s.txList}>
          {shown.map((tx) => {
            const r = REASON[tx.reason]
            const title = tx.reason === 'entry' ? '입장 선물 크레딧' : tx.note || r.label
            return (
              <li key={tx.id} className={s.tx}>
                <span className={cx(s.txIcon, r.tone)} aria-hidden>
                  <r.Icon />
                </span>
                <span className={s.txMain}>
                  <span className={s.txTitle}>{title}</span>
                  <span className={s.txSub}>
                    {tx.reason !== 'entry' && <span>{r.label}</span>}
                    <span>{hm(tx.at)}</span>
                  </span>
                </span>
                <span className={cx(s.txDelta, tx.delta > 0 ? s.plus : s.minus)}>
                  {tx.delta > 0 ? `+${tx.delta}` : `−${Math.abs(tx.delta)}`}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {txs.length > FIRST && (
        <Button variant="ghost" className={s.moreBtn} onClick={() => setAll((v) => !v)}>
          {all ? `최근 ${FIRST}개만 보기` : `내역 ${txs.length}개 모두 보기`}
        </Button>
      )}

      <div className={s.menuHead}>
        <h3 className={s.subTitle}>주문하면 크레딧이 쌓여요</h3>
        <Mark items={['H8', 'D8']} />
      </div>
      <p className={s.sectionLead}>술이나 안주를 주문하면 직원이 크레딧을 넣어줘요.</p>
      <div className={s.menuBox}>
        <table className={s.menuTable}>
          <caption className="sr-only">{store.name} 메뉴별 가격과 지급 크레딧</caption>
          <thead>
            <tr>
              <th scope="col">메뉴</th>
              <th scope="col">가격</th>
              <th scope="col">크레딧</th>
            </tr>
          </thead>
          {menu.map((g) => (
            <tbody key={g.kind}>
              <tr className={s.kindRow}>
                <th scope="rowgroup" colSpan={3}>
                  {g.kind}
                </th>
              </tr>
              {g.items.map((m) => (
                <tr key={m.id}>
                  <th scope="row">{m.name}</th>
                  <td className="num">{won(m.price)}</td>
                  <td>
                    {m.credit > 0 ? (
                      <span className={s.creditGain}>+{m.credit}</span>
                    ) : (
                      <span className={s.muted}>없음</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  )
}
