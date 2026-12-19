// 홈 (/) — 해커톤 제출 링크의 첫 화면. 헤더 없이 서비스 소개, 손님용·매장용 입구, B2C·B2B 핵심 기능만.
// 시연 가이드·기획 반영표·매장 스크린 링크는 넣지 않는다 (팀 수정사항).

import { ChartColumn, Map as MapIcon, MapPin, MessageCircle, QrCode, Star, Store as StoreIcon, Ticket, TreePine, Users } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { HOME_STORE_ID, IS_LIVE, modeUrl } from '../../app/mode'
import { Mark } from '../../components/mark/Mark'
import { ButtonLink, cx } from '../../components/ui'
import { activeGroups, notesOf } from '../../domain/selectors'
import { useDB } from '../../store/useDB'
import { NOTE_SLOTS, TreeStage, type StageNote, type StageOrnament } from '../../three/TreeStage'
import s from './home.module.css'

interface Feature {
  icon: ReactNode
  title: string
  text: string
  marks?: string[]
}

const OUTSIDE: Feature[] = [
  {
    icon: <MapPin />,
    title: '지금 솔로가 모인 매장 지도',
    text: '매장마다 솔로 테이블 수, 남녀 성비, 오늘 합석 수를 지도에서 봐요.',
    marks: ['D5', 'W2', 'H11'],
  },
]

const INSIDE: Feature[] = [
  {
    icon: <TreePine />,
    title: '테이블 QR로 트리에 쪽지',
    text: '테이블 QR을 찍으면 바로 매장 트리에 쪽지를 걸 수 있어요.',
    marks: ['D1', 'S6'],
  },
  {
    icon: <Star />,
    title: '오너먼트로 테이블 어필',
    text: '우리 테이블 사진과 소개를 오너먼트에 담아 트리에 달아요.',
  },
  {
    icon: <MessageCircle />,
    title: '크레딧으로 5분 채팅, 합석하면 쿠폰',
    text: '마음에 드는 테이블과 바로 5분 채팅해요. 둘 다 합석을 누르면 두 테이블 모두 쿠폰을 받아요.',
    marks: ['H7', 'D4'],
  },
]

const B2B: Feature[] = [
  {
    icon: <QrCode />,
    title: '이벤트 열기와 테이블 QR 발급',
    text: '트리 이벤트를 켜고, 테이블마다 붙일 QR을 바로 뽑아요.',
    marks: ['H1', 'H2'],
  },
  {
    icon: <Users />,
    title: '실시간 참여 관리',
    text: '참여 중인 테이블과 쪽지를 실시간으로 보고, 문제 쪽지는 바로 숨겨요.',
  },
  {
    icon: <Ticket />,
    title: '쿠폰 확인과 주문 크레딧',
    text: '손님 쿠폰 코드를 확인하고, 주문이 들어오면 크레딧을 줘요.',
  },
  {
    icon: <ChartColumn />,
    title: '성과 대시보드와 매장 TV 화면',
    text: '참여율, 매칭 수, 쿠폰 사용률을 보고 매장 TV에 트리를 띄워요.',
    marks: ['W13'],
  },
]

function FeatureList({ items, tone }: { items: Feature[]; tone: 'berry' | 'pine' }) {
  return (
    <ul className={cx(s.list, s[tone])}>
      {items.map((f) => (
        <li key={f.title} className={s.item}>
          <span className={s.icon} aria-hidden>
            {f.icon}
          </span>
          <span className={s.itemBody}>
            <strong className={s.itemTitle}>
              {f.title}
              {f.marks && <Mark items={f.marks} />}
            </strong>
            <span className={s.itemText}>{f.text}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** 히어로 카드 안 트리 미리보기 — 기본 매장의 지금 트리 (번호표 없이 천천히 돈다) */
function HeroTree() {
  const db = useDB((st) => st.db)
  const store = db.stores[HOME_STORE_ID]
  const groups = useMemo(() => activeGroups(db, HOME_STORE_ID), [db])
  const notes = useMemo(() => notesOf(db, HOME_STORE_ID), [db])
  const ornaments = useMemo<StageOrnament[]>(
    () => groups.map((g) => ({ id: g.id, tableNo: g.tableNo, shape: g.ornament.shape, color: g.ornament.color, at: g.createdAt })),
    [groups],
  )
  const stageNotes = useMemo<StageNote[]>(
    () => notes.slice(-NOTE_SLOTS).map((n, i) => ({ id: n.id, paper: n.paper, slot: i % NOTE_SLOTS, at: n.createdAt })),
    [notes],
  )
  return (
    <div className={s.heroTree} aria-hidden>
      <TreeStage
        ornaments={ornaments}
        notes={stageNotes}
        slots={store?.tables.length ?? 12}
        mood="night"
        interactive={false}
        labels={false}
        distance={8.2}
        lift={0.25}
        snow={140}
        spin={0.18}
      />
    </div>
  )
}

export function HomePage() {
  return (
    <div className="page">
      <header className={cx(s.hero, 'snowdots')}>
        <span className={s.logo} aria-hidden>
          <TreePine />
        </span>
        <h1 className={cx(s.brand, 'display')}>테이블 트리</h1>
        <p className={s.pitch}>술집 테이블 QR로 들어와 크리스마스 트리에 쪽지를 걸고, 마음에 드는 테이블과 채팅하고 합석하는 서비스</p>
        <HeroTree />
      </header>

      <section className="section" aria-label="들어가기">
        <div className={cx('patch', s.entry)}>
          <div className={s.entryHead}>
            <span className={cx(s.entryIcon, s.guestIcon)} aria-hidden>
              <Users />
            </span>
            <div>
              <h2 className={cx(s.entryTitle, 'display')}>손님용</h2>
              <p className={s.entryText}>근처 매장 분위기를 보고, 테이블 QR로 트리에 들어가요.</p>
            </div>
          </div>
          <ButtonLink to="/map" variant="berry" size="l" block className={s.ctaYellow} icon={<MapIcon aria-hidden />}>
            주변 매장 보기
          </ButtonLink>
          <ButtonLink to={`/tables/${HOME_STORE_ID}`} variant="snow" block icon={<QrCode aria-hidden />}>
            테이블 QR로 입장하기
          </ButtonLink>
        </div>

        <div className={cx('patch', s.entry)}>
          <div className={s.entryHead}>
            <span className={cx(s.entryIcon, s.ownerIcon)} aria-hidden>
              <StoreIcon />
            </span>
            <div>
              <h2 className={cx(s.entryTitle, 'display')}>매장용</h2>
              <p className={s.entryText}>트리 이벤트를 열고 참여, 쿠폰, 성과를 관리해요.</p>
            </div>
          </div>
          <ButtonLink to={`/admin/${HOME_STORE_ID}`} variant="pine" block icon={<StoreIcon aria-hidden />}>
            매장 관리 열기
          </ButtonLink>
        </div>
      </section>

      <section className="section" aria-labelledby="home-b2c">
        <h2 id="home-b2c" className={cx(s.h2, 'display')}>
          B2C 핵심 기능
        </h2>
        <div className={cx('patch', s.features)}>
          <p className={s.group}>매장 밖</p>
          <FeatureList items={OUTSIDE} tone="berry" />
          <p className={s.group}>매장 안</p>
          <FeatureList items={INSIDE} tone="berry" />
        </div>
      </section>

      <section className="section" aria-labelledby="home-b2b">
        <h2 id="home-b2b" className={cx(s.h2, 'display')}>
          B2B 핵심 기능
        </h2>
        <div className={cx('patch', s.features)}>
          <FeatureList items={B2B} tone="pine" />
        </div>
      </section>

      <footer className={s.foot}>
        {IS_LIVE ? (
          <>
            <p>가상 매장 여러 곳으로 모든 기능을 둘러볼 수 있어요.</p>
            <a href={modeUrl('demo')} className={s.footLink}>
              데모 보기
            </a>
          </>
        ) : (
          <>
            <p>지금은 가상 매장과 가상 손님으로 움직이는 데모 데이터예요.</p>
            <Link to="/guide" className={s.footLink}>
              시연 가이드 보기
            </Link>
          </>
        )}
      </footer>
    </div>
  )
}
