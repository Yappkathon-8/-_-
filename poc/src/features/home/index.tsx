// 홈 (/) — 해커톤 제출 링크의 첫 화면 (랜딩).
// 손님용·매장용 버튼은 그대로 두고, 실제 화면을 녹화한 GIF 로 "폰으로 무엇을 하는지", "매장에는 무엇이 뜨는지" 한눈에 보여준다.
// 2.5차 수정사항: GIF 가 버벅여서 같은 장면을 GPU 로 다시 녹화한 30fps 영상(mp4)으로 바꿨다. 소리 없이 자동 반복 재생된다.
// 영상과 첫 장면 이미지는 public/landing/ 에 있다 (로컬 서버에 시연 데이터를 넣고 녹화).

import { ChartColumn, Map as MapIcon, MapPin, MessageCircle, QrCode, Store as StoreIcon, Ticket, TreePine, Users } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { HOME_STORE_ID, IS_LIVE, modeUrl } from '../../app/mode'
import { Mark } from '../../components/mark/Mark'
import { ButtonLink, cx } from '../../components/ui'
import s from './home.module.css'

const asset = (name: string) => `./landing/${name}`

/** GIF 처럼 소리 없이 반복되는 화면 녹화 영상. 화면에 보일 때만 재생하고, '동작 줄이기' 설정이면 첫 장면만 보여준다. */
function Clip({ name, alt, className, eager }: { name: string; alt: string; className: string; eager?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.muted = true
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {})
        else v.pause()
      },
      { threshold: 0.15 },
    )
    io.observe(v)
    return () => io.disconnect()
  }, [])
  return (
    <video
      ref={ref}
      className={className}
      src={asset(`${name}.mp4`)}
      poster={asset(`${name}.jpg`)}
      muted
      loop
      playsInline
      preload={eager ? 'auto' : 'metadata'}
      aria-label={alt}
    />
  )
}

function Phone({ name, alt, eager }: { name: string; alt: string; eager?: boolean }) {
  return (
    <div className={s.phone}>
      <span className={s.notch} aria-hidden />
      <Clip name={name} alt={alt} className={s.screen} eager={eager} />
    </div>
  )
}

function Tablet({ children }: { children: ReactNode }) {
  return (
    <div className={s.tablet}>
      <span className={s.camera} aria-hidden />
      {children}
    </div>
  )
}

const STEPS: { title: string; text: string; clip: string; alt: string; marks: string[] }[] = [
  {
    title: 'QR 찍고 바로 쪽지',
    text: '테이블 QR을 찍고 등록하기를 누르면 바로 트리에 쪽지를 걸어요. 쪽지는 무료고, 익명으로도 쓸 수 있어요.',
    clip: 'step-1',
    alt: '폰에서 등록하기를 누르고 트리에 쪽지를 쓰는 화면',
    marks: ['D1', 'S6', 'D2'],
  },
  {
    title: '오너먼트 보고 채팅 걸기',
    text: '오너먼트 하나가 테이블 하나예요. 눌러서 소개를 보고, 마음에 들면 크레딧으로 5분 채팅을 걸어요.',
    clip: 'step-2',
    alt: '트리의 오너먼트를 눌러 테이블 소개를 보고 채팅을 거는 화면',
    marks: ['W5', 'H7'],
  },
  {
    title: '둘 다 합석하면 쿠폰',
    text: '채팅 중에 두 테이블이 모두 합석하기를 누르면 합석 성사! 두 테이블 모두 매장 쿠폰을 받아요.',
    clip: 'step-3',
    alt: '두 테이블이 합석하기를 눌러 합석이 성사되고 쿠폰을 받는 화면',
    marks: ['D4', 'D3'],
  },
]

const OWNER: { icon: ReactNode; text: string }[] = [
  { icon: <QrCode />, text: '트리 이벤트를 열고, 테이블마다 붙일 QR을 인쇄해요' },
  { icon: <Users />, text: '참여 중인 테이블과 쪽지를 실시간으로 보고, 문제 쪽지는 숨겨요' },
  { icon: <Ticket />, text: '손님 쿠폰을 확인하고, 주문이 들어오면 크레딧을 넣어 줘요' },
  { icon: <ChartColumn />, text: '참여율, 합석 수, 쿠폰 사용률을 대시보드에서 봐요' },
]

export function HomePage() {
  return (
    <div className={s.landing}>
      {/* 첫 화면: 로고 + 들어가기 */}
      <header className={s.hero}>
        <div className={s.heroText}>
          <img className={s.logo} src="./logo.png" alt="술로지옥" width={380} height={188} />
          <h1 className={s.headline}>올해 크리스마스, 옆 테이블과 합석해요</h1>
          <p className={s.lead}>
            술집 테이블 QR로 들어와 트리에 쪽지를 걸고, 마음에 드는 테이블과 5분 채팅하고, 둘 다 원하면 합석해요. 앱 설치 없이 폰 카메라면 충분해요.
          </p>

          <div className={s.entries}>
            <div className={s.entry}>
              <p className={s.entryLabel}>
                <Users aria-hidden /> 손님용
              </p>
              <ButtonLink to="/map" variant="berry" size="l" block icon={<MapIcon aria-hidden />}>
                주변 매장 보기
              </ButtonLink>
              <ButtonLink to={`/tables/${HOME_STORE_ID}`} variant="snow" block icon={<QrCode aria-hidden />}>
                테이블 QR로 입장하기
              </ButtonLink>
            </div>
            <div className={s.entry}>
              <p className={s.entryLabel}>
                <StoreIcon aria-hidden /> 매장용
              </p>
              <ButtonLink to={`/admin/${HOME_STORE_ID}`} variant="pine" size="l" block icon={<StoreIcon aria-hidden />}>
                매장 관리 열기
              </ButtonLink>
              <p className={s.entryNote}>이벤트, QR, 쿠폰, 성과를 관리해요.</p>
            </div>
          </div>
        </div>
        <div className={s.heroVisual}>
          <Phone name="hero" alt="폰에서 보는 얍식당 크리스마스 트리. 테이블마다 오너먼트가 걸려 있고 쪽지가 달린다" eager />
        </div>
      </header>

      {/* 손님 흐름: 폰으로 하는 일 */}
      <section className={s.block} aria-labelledby="flow-title">
        <div className={s.blockHead}>
          <p className={s.kicker}>매장 안, 손님은 폰으로</p>
          <h2 id="flow-title" className={s.h2}>
            QR 한 번으로 시작해서 합석까지
          </h2>
        </div>
        <ol className={s.steps}>
          {STEPS.map((st, i) => (
            <li key={st.clip} className={s.step}>
              <Phone name={st.clip} alt={st.alt} />
              <div className={s.stepText}>
                <span className={s.stepNo}>{i + 1}</span>
                <h3 className={s.h3}>
                  {st.title} <Mark items={st.marks} />
                </h3>
                <p>{st.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 매장 화면: 태블릿 */}
      <section className={cx(s.block, s.storeBlock)} aria-labelledby="screen-title">
        <div className={s.blockHead}>
          <p className={s.kicker}>매장에는</p>
          <h2 id="screen-title" className={s.h2}>
            얍식당 TV·태블릿에 트리가 떠요
          </h2>
          <p className={s.blockLead}>
            손님들이 건 쪽지와 합석 소식이 실시간으로 올라와요. 화면의 QR을 찍으면 누구나 바로 참여해요. <Mark items={['H3', 'W19']} />
          </p>
        </div>
        <Tablet>
          <Clip
            name="tablet"
            className={s.tabletScreen}
            alt="얍식당 매장 화면. 크리스마스 트리 옆에 오늘 합석 수, 참여 중인 솔로 팀, 최근 쪽지가 실시간으로 바뀐다"
          />
        </Tablet>
      </section>

      {/* 매장 밖 + 사장님 */}
      <section className={s.block} aria-label="매장 밖과 사장님 화면">
        <div className={s.duo}>
          <div className={s.duoCard}>
            <span className={s.duoIcon} aria-hidden>
              <MapPin />
            </span>
            <h3 className={s.h3}>
              매장 밖에서는 지도로 <Mark items={['D5', 'W2', 'H11']} />
            </h3>
            <p>지금 솔로 테이블이 모인 매장과 남녀 성비, 오늘 합석 수, 매장 혜택을 지도에서 봐요.</p>
            <ButtonLink to="/map" variant="snow" icon={<MapIcon aria-hidden />}>
              주변 매장 보기
            </ButtonLink>
          </div>
          <div className={s.duoCard}>
            <span className={cx(s.duoIcon, s.duoOwner)} aria-hidden>
              <StoreIcon />
            </span>
            <h3 className={s.h3}>
              사장님은 매장용 화면에서 <Mark items={['W12', 'W14', 'W15', 'W17']} />
            </h3>
            <ul className={s.ownerList}>
              {OWNER.map((o) => (
                <li key={o.text}>
                  <span aria-hidden>{o.icon}</span>
                  {o.text}
                </li>
              ))}
            </ul>
            <ButtonLink to={`/admin/${HOME_STORE_ID}`} variant="pine" icon={<StoreIcon aria-hidden />}>
              매장 관리 열기
            </ButtonLink>
          </div>
        </div>
        <div className={s.ownerShot}>
          <Tablet>
            <img className={s.tabletScreen} src={asset('admin.jpg')} alt="매장용 화면. 참여 중인 테이블과 쪽지를 실시간으로 관리한다" loading="lazy" decoding="async" />
          </Tablet>
        </div>
      </section>

      <footer className={s.foot}>
        <span className={s.footIcons} aria-hidden>
          <TreePine /> <MessageCircle />
        </span>
        {IS_LIVE ? (
          <p>
            가상 매장 여러 곳과 가상 손님으로 모든 기능을 둘러보려면{' '}
            <a href={modeUrl('demo')} className={s.footLink}>
              데모 보기
            </a>
          </p>
        ) : (
          <p>
            지금은 가상 매장과 가상 손님으로 움직이는 데모예요.{' '}
            <Link to="/guide" className={s.footLink}>
              시연 가이드 보기
            </Link>
          </p>
        )}
      </footer>
    </div>
  )
}
