// 합석 성공 순간 (결정 7 + 초안 D4 즉시 쿠폰 + 초안 D6·시우 W8 2차 연계).
// 하트와 눈송이가 한 번 퍼진다. 움직임 줄이기 설정이면 퍼진 모양 그대로 멈춰 있다.

import { Footprints, Heart, Snowflake, Ticket as TicketIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Sheet, TableTag, Ticket, cx } from '../../components/ui'
import type { Coupon } from '../../domain/types'
import s from './celebrate.module.css'

const COLORS = ['var(--berry)', 'var(--gold)', 'var(--blush)', 'var(--sky)', 'var(--berry-600)']

/** 결정적인 퍼짐 모양 (렌더할 때마다 같은 자리) */
const PARTS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (((i * 37) % 10) - 5) / 24
  const dist = 92 + ((i * 53) % 64)
  return {
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist * 0.72),
    rot: ((i * 71) % 140) - 70,
    delay: (i % 6) * 40,
    size: 14 + ((i * 29) % 13),
    snow: i % 3 === 0,
    color: i % 3 === 0 ? 'var(--sky)' : COLORS[i % COLORS.length],
  }
})

export function Burst() {
  return (
    <span className={s.burst} aria-hidden>
      {PARTS.map((q, i) => (
        <span
          key={i}
          className={s.part}
          style={
            {
              '--dx': `${q.dx}px`,
              '--dy': `${q.dy}px`,
              '--rot': `${q.rot}deg`,
              '--delay': `${q.delay}ms`,
              '--size': `${q.size}px`,
              color: q.color,
            } as CSSProperties
          }
        >
          {q.snow ? <Snowflake strokeWidth={2.6} /> : <Heart fill="currentColor" strokeWidth={0} />}
        </span>
      ))}
    </span>
  )
}

interface Props {
  open: boolean
  onClose: () => void
  myNo: number
  otherNo: number | undefined
  coupon: Coupon | undefined
  storeName: string | undefined
  couponsTo: string
  /** 2차 가게 화면. 2차로 갈 다른 매장이 없으면(라이브) 비운다. */
  secondTo?: string
  secondChosen: boolean
}

export function Celebration({ open, onClose, myNo, otherNo, coupon, storeName, couponsTo, secondTo, secondChosen }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="합석 성공!">
      <div className={s.wrap}>
        <div className={s.stage}>
          <Burst />
          <span className={s.heart} aria-hidden>
            <Heart fill="currentColor" strokeWidth={0} />
          </span>
        </div>
        <p className={s.pair}>
          <TableTag no={myNo} />
          <Heart className={s.pairHeart} aria-hidden />
          {otherNo !== undefined && <TableTag no={otherNo} />}
        </p>
        <p className={s.lead}>두 테이블 모두 합석하기를 눌렀어요. 서로의 테이블로 가서 인사해요!</p>

        {coupon ? (
          <div className={s.coupon}>
            <p className={s.couponHead}>
              합석 축하 쿠폰이 두 테이블 모두에게 나왔어요
              <Mark items={['D4']} />
            </p>
            <Ticket coupon={coupon} storeName={storeName} />
          </div>
        ) : (
          <p className={s.fine}>이 매장은 지금 합석 쿠폰을 쉬고 있어요.</p>
        )}

        <div className={cx(s.actions, !secondTo && s.actionsOne)}>
          <ButtonLink to={couponsTo} icon={<TicketIcon />}>
            쿠폰 보기
          </ButtonLink>
          {secondTo && (
            <ButtonLink to={secondTo} variant="berry" icon={<Footprints />}>
              {secondChosen ? '2차 가게 보기' : '2차 가게 고르기'}
            </ButtonLink>
          )}
        </div>
        {secondTo && !secondChosen && (
          <div className={s.markRow}>
            <span className={s.fine}>2차 가게를 고르면 두 테이블 모두 웰컴 쿠폰을 받아요</span>
            <Mark items={['D6', 'W8']} />
          </div>
        )}
        <Button variant="ghost" block onClick={onClose}>
          대화 계속하기
        </Button>
      </div>
    </Sheet>
  )
}
