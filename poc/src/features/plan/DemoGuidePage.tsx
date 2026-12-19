import { Bell, ExternalLink, MessageCircle, QrCode, RotateCcw, Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Sheet, TableTag, cx } from '../../components/ui'
import { DEMO_STORE_ID } from '../../data/seed'
import type { Result } from '../../domain/types'
import { toast } from '../../lib/toast'
import {
  demoBotRequestsMe,
  demoBotTagsMe,
  demoOtherStoreMatch,
  demoQuickJoin,
  demoSpeedUpChat,
  demoStaffOrder,
} from '../../sim/demo'
import { resetDemo, useDB, useMe } from '../../store/useDB'
import s from './plan.module.css'

const SID = DEMO_STORE_ID

function openSecondWindow(tableNo: number) {
  const url = `${location.origin}${location.pathname}#/qr/${SID}/${tableNo}`
  const w = window.open(url, '_blank', 'popup,width=440,height=900')
  if (!w) toast('팝업이 막혔어요. 주소창의 팝업 허용을 켜고 다시 눌러주세요.', 'error')
}

function run(r: Result<unknown>, ok: string) {
  if (r.ok) toast(ok, 'success')
  else toast(r.error, 'error')
}

interface Step {
  title: string
  marks: string[]
  needsMe?: boolean
  window?: 3 | 7
  doIt: string
  see: string
  actions: ReactNode
}

export function DemoGuidePage() {
  const me = useMe()
  const storeName = useDB((st) => st.db.stores[SID]?.name ?? '펍 루돌프')
  const nav = useNavigate()
  const [confirm, setConfirm] = useState(false)

  const quickJoin = (no: number) => {
    const r = demoQuickJoin(SID, no)
    if (!r.ok) return toast(r.error, 'error')
    toast(`${no}번 테이블로 입장했어요`, 'success')
    nav(`/s/${SID}/tree`)
  }

  const steps: Step[] = [
    {
      title: '홈의 ‘산타가 이어준 인연’',
      marks: ['W1', 'W18'],
      doIt: '홈을 열고 오늘 전체 매칭 수를 보여주세요. 다른 매장 매칭 버튼을 누르면 숫자가 바로 올라가요.',
      see: '모든 제휴 매장의 오늘 매칭 수가 실시간으로 늘어나요.',
      actions: (
        <>
          <ButtonLink to="/" size="s">홈 열기</ButtonLink>
          <Button size="s" variant="gold" onClick={() => { demoOtherStoreMatch(); toast('다른 매장에서 매칭이 생겼어요', 'success') }}>
            다른 매장 매칭 만들기
          </Button>
        </>
      ),
    },
    {
      title: '솔로 밀도 지도',
      marks: ['D5', 'W2', 'H11', 'D12'],
      doIt: '지도에서 매장 핀을 눌러보세요.',
      see: '솔로 그룹 수, 오늘 매칭 수, 남녀 성비가 보여요. 빈자리는 보여주지 않아요.',
      actions: <ButtonLink to="/map" size="s">지도 열기</ButtonLink>,
    },
    {
      title: `${storeName} 3번 테이블 QR 입장`,
      marks: ['D1', 'H1', 'H5'],
      window: 3,
      doIt: '테이블 QR을 찍은 것처럼 들어가서 등록하기를 한 번 눌러요. 바로 첫 쪽지를 쓰고, 어필하기에서 사진·인원·소개를 더할 수 있어요.',
      see: '트리에 3번 테이블 오너먼트가 걸리고 입장 크레딧이 들어와요.',
      actions: (
        <>
          <ButtonLink to={`/qr/${SID}/3`} size="s" variant="berry" icon={<QrCode size={16} />}>3번 QR로 입장하기</ButtonLink>
          <Button size="s" onClick={() => quickJoin(3)}>빠르게 입장하기</Button>
        </>
      ),
    },
    {
      title: '두 번째 창에서 7번 테이블 입장',
      marks: ['D11', 'P3'],
      window: 7,
      doIt: '새 창을 열어 7번 테이블로 입장해요. 두 창을 나란히 놓으면 두 대의 폰처럼 보여요.',
      see: '3번 창의 트리와 3D 매장에 7번 테이블이 곧바로 나타나요.',
      actions: (
        <Button size="s" variant="pine" icon={<ExternalLink size={16} />} onClick={() => openSecondWindow(7)}>
          7번 창 열기
        </Button>
      ),
    },
    {
      title: '트리에 7번을 지목한 쪽지 걸기',
      marks: ['S6', 'D2'],
      needsMe: true,
      window: 3,
      doIt: '3번 창에서 트리를 누르고 쪽지를 써요. 익명이나 테이블 공개를 고르고, 받는 테이블에 7번을 지목해요.',
      see: '쪽지는 무료이고 트리에 모두에게 보여요.',
      actions: <ButtonLink to={`/s/${SID}/tree`} size="s">트리 열기</ButtonLink>,
    },
    {
      title: '7번 창에 진동과 알림',
      marks: ['S12'],
      window: 7,
      doIt: '7번 창을 보여주세요.',
      see: '지목되면 폰이 진동하고 푸시 배너가 떠요. 알림 센터에도 쌓여요.',
      actions: (
        <Button size="s" icon={<Bell size={16} />} onClick={() => run(demoBotTagsMe(), '봇이 내 테이블을 지목한 쪽지를 걸었어요')}>
          혼자라면: 봇이 나를 지목하기
        </Button>
      ),
    },
    {
      title: '3D 매장에서 채팅 걸기',
      marks: ['S8', 'S11', 'S2'],
      needsMe: true,
      window: 3,
      doIt: '3D 매장에서 7번 테이블을 누르거나, 조이스틱으로 다가가 말을 걸어요. 채팅 걸기를 누르면 크레딧이 들어가고 바로 채팅방이 열려요.',
      see: '7번 창이 진동하고 채팅 알림이 떠요. 크레딧은 돌려받지 않아요.',
      actions: (
        <>
          <ButtonLink to={`/s/${SID}/floor`} size="s">3D 매장 열기</ButtonLink>
          <Button size="s" icon={<MessageCircle size={16} />} onClick={() => run(demoBotRequestsMe(), '봇 테이블이 채팅을 걸었어요')}>
            혼자라면: 봇이 채팅 걸기
          </Button>
        </>
      ),
    },
    {
      title: '5분 채팅',
      marks: ['H7', 'P7'],
      needsMe: true,
      window: 7,
      doIt: '7번 창에서 상단의 채팅 아이콘을 눌러 답장해요. 시간이 빠듯하면 남은 시간을 15초로 줄여요.',
      see: '두 테이블만 보는 채팅방에서 남은 시간이 줄어들어요.',
      actions: (
        <>
          <ButtonLink to={`/s/${SID}/chats`} size="s">채팅 열기</ButtonLink>
          <Button size="s" onClick={() => run(demoSpeedUpChat(), '채팅 시간을 15초로 줄였어요')}>
            남은 시간 줄이기
          </Button>
        </>
      ),
    },
    {
      title: '양쪽 합석하기, 그리고 쿠폰',
      marks: ['D4', 'D3'],
      needsMe: true,
      doIt: '채팅 중 두 창에서 모두 합석하기를 눌러요.',
      see: '매칭 1건이 올라가고 두 테이블 모두 쿠폰을 받아요.',
      actions: <ButtonLink to={`/s/${SID}/coupons`} size="s">쿠폰함 열기</ButtonLink>,
    },
    {
      title: 'AI 2차 추천과 웰컴 쿠폰',
      marks: ['W11', 'D6', 'W8'],
      needsMe: true,
      doIt: '매칭 화면에서 2차 가게 추천을 열고 한 곳을 골라요.',
      see: '두 테이블의 취향과 예산으로 고른 가게와 추천 이유, 웰컴 쿠폰이 나와요.',
      actions: <ButtonLink to={`/s/${SID}/chats`} size="s" icon={<Sparkles size={16} />}>매칭 보러 가기</ButtonLink>,
    },
    {
      title: '사장님 관리자',
      marks: ['D7', 'H8', 'P7'],
      doIt: '쿠폰 코드를 사용 처리하고, 직원 주문을 넣어 크레딧을 주고, 채팅 비용을 바꿔보세요.',
      see: '주문한 테이블에 메뉴별 크레딧이 바로 들어가요. 바뀐 채팅 비용은 손님 화면에 곧장 반영돼요.',
      actions: (
        <>
          <ButtonLink to={`/admin/${SID}/coupons`} size="s">쿠폰 관리</ButtonLink>
          <ButtonLink to={`/admin/${SID}/credits`} size="s">크레딧·주문</ButtonLink>
          <Button
            size="s"
            variant="gold"
            onClick={() => {
              const r = demoStaffOrder()
              if (r.ok) toast(`주문을 넣었어요. 크레딧 ${r.value.credits}개가 들어갔어요`, 'success')
              else toast(r.error, 'error')
            }}
          >
            내 테이블 주문 넣기
          </Button>
        </>
      ),
    },
    {
      title: '매장 TV 스크린',
      marks: ['H3'],
      doIt: '매장 TV에 띄우는 화면을 새 창으로 열어요.',
      see: '테이블 오너먼트가 걸린 큰 트리와 오늘 매칭 수가 보여요.',
      actions: (
        <Button size="s" icon={<ExternalLink size={16} />} onClick={() => window.open(`${location.origin}${location.pathname}#/screen/${SID}`, '_blank')}>
          스크린 열기
        </Button>
      ),
    },
  ]

  return (
    <div className={s.page}>
      <header className={s.hero}>
        <div className={s.titleRow}>
          <h1 className={cx('display', s.title)}>시연 가이드</h1>
          <Mark items={['D11', 'P1', 'P2', 'P3']} />
        </div>
        <p className={s.lead}>창 두 개로 두 테이블을 번갈아 보여주는 순서예요. 버튼을 누르면 그 장면이 바로 열려요.</p>
        <div className={cx('patch', s.meCard)}>
          {me ? (
            <>
              <span>이 창은</span>
              <TableTag no={me.tableNo} />
              <span>테이블이에요.</span>
            </>
          ) : (
            <>
              <span>이 창은 아직 입장하지 않았어요. 표시된 단계는 입장한 뒤에 할 수 있어요.</span>
              <Button size="s" variant="berry" onClick={() => quickJoin(3)}>3번으로 빠르게 입장하기</Button>
            </>
          )}
        </div>
      </header>

      <ol className={s.steps}>
        {steps.map((st, i) => (
          <li key={st.title} className={s.step}>
            <span className={cx('pom', s.stepNo)} aria-hidden>
              {i + 1}
            </span>
            <div className={s.stepBody}>
              <div className={s.stepHead}>
                <h2 className={s.h3}>{st.title}</h2>
                <Mark items={st.marks} />
              </div>
              <div className={s.badges}>
                {st.window && <span className={s.winBadge}>{st.window}번 창</span>}
                {st.needsMe && !me && <span className={s.needBadge}>먼저 입장해야 해요</span>}
              </div>
              <p className={s.doIt}>{st.doIt}</p>
              <p className={cx('hand', s.see)}>보이는 것: {st.see}</p>
              <div className={s.actions}>{st.actions}</div>
            </div>
          </li>
        ))}
      </ol>

      <section className={cx('patch', s.card)} aria-labelledby="demo-tips">
        <h2 id="demo-tips" className={s.h2}>
          알아두면 좋은 것
        </h2>
        <div className={s.tip}>
          <h3 className={s.h3}>
            기획자 마커 <Mark items={['P1']} />
          </h3>
          <p>상단 바에서 마커를 켜고 끌 수 있어요. 켜두면 기능마다 누구의 기획인지 이름표가 붙고, 누르면 노션 원문과 결정이 보여요.</p>
        </div>
        <div className="seam" />
        <div className={s.tip}>
          <h3 className={s.h3}>
            두 창이 이어지는 방식 <Mark items={['P3']} />
          </h3>
          <p>
            같은 브라우저에서 연 창끼리 데이터를 실시간으로 나눠요. 기기마다 데이터를 따로 가지는 PoC라서, 폰 두 대보다 한 브라우저의 창 두 개로 시연하는 게
            확실해요.
          </p>
        </div>
        <div className="seam" />
        <div className={s.tip}>
          <h3 className={s.h3}>
            혼자 시연할 때 <Mark items={['P2']} />
          </h3>
          <p>봇 테이블이 알아서 쪽지를 걸고 채팅을 신청해요. 원하는 장면은 위의 ‘혼자라면’ 버튼으로 바로 만들 수 있어요.</p>
        </div>
      </section>

      <div className={s.resetRow}>
        <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={() => setConfirm(true)}>
          데모 처음으로 되돌리기
        </Button>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="데모를 처음으로 되돌릴까요?" light>
        <p className={s.sheetText}>모든 쪽지, 채팅, 매칭, 쿠폰이 지워지고 시드 매장과 봇만 남아요. 이 창의 입장도 풀려요.</p>
        <div className={s.actions}>
          <Button variant="ghost" onClick={() => setConfirm(false)}>그대로 두기</Button>
          <Button
            variant="berry"
            onClick={() => {
              resetDemo()
              setConfirm(false)
              toast('데모를 처음으로 되돌렸어요', 'success')
            }}
          >
            되돌리기
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
