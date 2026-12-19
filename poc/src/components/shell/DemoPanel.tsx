// 데모 컨트롤 (PoC 보완 P2) — 발표 중에 장면을 바로 만든다.

import { DEMO_STORE_ID, DEMO_TABLES } from '../../data/seed'
import { toast } from '../../lib/toast'
import { demoBotRequestsMe, demoBotTagsMe, demoOtherStoreMatch, demoSpeedUpChat, demoStaffOrder } from '../../sim/demo'
import { resetDemo, useMe } from '../../store/useDB'
import { Mark } from '../mark/Mark'
import { Button, Sheet } from '../ui'
import s from './shell.module.css'

export function DemoPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe()
  const run = (fn: () => { ok: boolean; error?: string } | void, okText: string) => {
    const r = fn()
    if (r && !r.ok) toast(r.error ?? '실행하지 못했어요', 'error')
    else toast(okText, 'success')
  }
  const otherTable = me && me.storeId === DEMO_STORE_ID && me.tableNo === DEMO_TABLES[0] ? DEMO_TABLES[1] : DEMO_TABLES[0]
  const otherUrl = `${location.origin}${location.pathname}#/qr/${me?.storeId ?? DEMO_STORE_ID}/${otherTable}`

  return (
    <Sheet open={open} onClose={onClose} title="데모 컨트롤">
      <div className={s.demoGrid}>
        <p className={s.demoLead}>
          발표 중에 원하는 장면을 바로 만드는 버튼이에요. 봇 테이블은 실제 손님처럼 답장하고 합석을 눌러요. <Mark items={['P2']} />
        </p>
        <div className={s.demoItem}>
          <div>
            <p className={s.demoTitle}>봇 테이블이 우리에게 채팅 걸기</p>
            <p>내 폰에 진동과 푸시 배너가 오고, 바로 채팅방이 열려요.</p>
          </div>
          <Button size="s" variant="berry" disabled={!me} onClick={() => run(demoBotRequestsMe, '봇 테이블이 채팅을 걸었어요')}>
            실행
          </Button>
        </div>
        <div className={s.demoItem}>
          <div>
            <p className={s.demoTitle}>봇이 우리 테이블을 지목한 쪽지</p>
            <p>트리에 공개 쪽지가 걸리고 우리 테이블에 알림이 와요.</p>
          </div>
          <Button size="s" variant="berry" disabled={!me} onClick={() => run(demoBotTagsMe, '지목 쪽지를 걸었어요')}>
            실행
          </Button>
        </div>
        <div className={s.demoItem}>
          <div>
            <p className={s.demoTitle}>직원이 우리 테이블 주문 입력</p>
            <p>술 1, 안주 1 주문으로 메뉴별 크레딧이 들어와요.</p>
          </div>
          <Button size="s" variant="gold" disabled={!me} onClick={() => run(demoStaffOrder, '주문 크레딧이 들어왔어요')}>
            실행
          </Button>
        </div>
        <div className={s.demoItem}>
          <div>
            <p className={s.demoTitle}>내 채팅 남은 시간 15초로</p>
            <p>5분을 기다리지 않고 채팅 종료를 보여줄 때.</p>
          </div>
          <Button size="s" variant="ghost" disabled={!me} onClick={() => run(demoSpeedUpChat, '15초 남았어요')}>
            실행
          </Button>
        </div>
        <div className={s.demoItem}>
          <div>
            <p className={s.demoTitle}>다른 매장에서 매칭 발생</p>
            <p>홈의 ‘오늘 산타가 이어준 인연’ 숫자가 올라가요.</p>
          </div>
          <Button size="s" variant="ghost" onClick={() => run(demoOtherStoreMatch, '매칭 1건이 늘었어요')}>
            실행
          </Button>
        </div>
        <div className={s.demoItem}>
          <div>
            <p className={s.demoTitle}>두 번째 기기(창)로 {otherTable}번 테이블 열기</p>
            <p>같은 브라우저 창 두 개가 실시간으로 이어져요. 링크를 새 창에 붙여넣어도 돼요.</p>
          </div>
          <div className={s.demoRow}>
            <Button size="s" variant="snow" onClick={() => window.open(otherUrl, '_blank', 'popup,width=440,height=900')}>
              새 창
            </Button>
            <Button
              size="s"
              variant="ghost"
              onClick={() =>
                navigator.clipboard?.writeText(otherUrl).then(
                  () => toast('링크를 복사했어요', 'success'),
                  () => toast(otherUrl),
                )
              }
            >
              링크 복사
            </Button>
          </div>
        </div>
        <div className={s.demoItem} style={{ borderBottom: 0 }}>
          <div>
            <p className={s.demoTitle}>데모 데이터 처음으로</p>
            <p>모든 창의 테이블·쪽지·채팅·쿠폰이 시드 상태로 돌아가요.</p>
          </div>
          <Button
            size="s"
            variant="ghost"
            onClick={() => {
              resetDemo()
              toast('데모 데이터를 초기화했어요', 'success')
              onClose()
            }}
          >
            초기화
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
