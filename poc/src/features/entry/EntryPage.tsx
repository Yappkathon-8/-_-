// QR 입장·테이블 등록 — 테이블 QR 이 여는 화면.
// 초안 D1: 테이블오더 QR 로 진입 → 매장별 트리 / 대현 H1·H2: 가게마다 다른 서비스 링크.
// 경로 /qr/:storeId/:tableNo 는 손님 앱 폭 컬럼 안이지만 매장 헤더·탭 바는 없다.
// 등록 5단계: 우리 테이블(H4) → 아바타(S9) → 질문 어필(H5·W5·Y5) → 오너먼트(H3) → 연락처(W6·S10).

import { Check, ChevronLeft, Gift, MessageCircle, Sparkles, StickyNote, TreePine, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, Empty, cx } from '../../components/ui'
import { groupAt } from '../../domain/selectors'
import type { Group, Store } from '../../domain/types'
import { toast } from '../../lib/toast'
import { demoQuickJoin } from '../../sim/demo'
import { actions, useDB, useMe } from '../../store/useDB'
import { appealIssue, appealOf, emptyDraft, membersIssue, toProfile, type DraftMember, type ProfileDraft } from './draft'
import { AppealEditor, ContactEditor, MembersEditor, OrnamentArt, OrnamentPicker, OutfitEditor } from './editors'
import s from './entry.module.css'

interface StepDef {
  short: string
  title: string
  marks: string[]
  lead: string
}

const STEPS: StepDef[] = [
  {
    short: '우리 테이블',
    title: '우리 테이블',
    marks: ['H4'],
    lead: '몇 명이 왔는지 알려주세요. 이 테이블에 앉은 사람들이 한 팀이 되고, 멤버마다 아바타가 생겨요.',
  },
  {
    short: '아바타',
    title: '아바타 꾸미기',
    marks: ['S9'],
    lead: '멤버마다 오늘 입은 옷으로 꾸며요. 3D 매장과 트리에서 이 모습으로 보여요.',
  },
  {
    short: '어필',
    title: '질문으로 어필하기',
    marks: ['H5', 'W5'],
    lead: '빈칸 대신 질문에 답하면 우리 테이블 소개가 오너먼트에 적혀요. 연락처나 실명 없이도 충분해요.',
  },
  {
    short: '오너먼트',
    title: '트리 오너먼트 고르기',
    marks: ['H3'],
    lead: '트리에 걸릴 우리 테이블 오너먼트예요. 테이블 번호 태그가 함께 달려서 누구나 찾아올 수 있어요.',
  },
  {
    short: '연락처',
    title: '연락처는 원할 때만',
    marks: ['W6', 'S10'],
    lead: '남기고 싶을 때만 적어요. 비워 두고 바로 입장해도 괜찮아요.',
  },
]

const LAST = STEPS.length - 1

export function EntryPage() {
  const { storeId = '', tableNo: rawNo = '' } = useParams()
  const tableNo = Number(rawNo)
  const store = useDB((st) => st.db.stores[storeId])
  const occupantId = useDB((st) => (Number.isInteger(tableNo) ? groupAt(st.db, storeId, tableNo)?.id : undefined))
  const me = useMe()

  if (!store) {
    return (
      <Problem title="없는 매장이에요" actions={<ButtonLink to="/map" variant="berry">지도에서 매장 찾기</ButtonLink>}>
        QR 주소가 바뀌었을 수 있어요. 지도에서 매장을 찾아주세요.
      </Problem>
    )
  }
  if (!store.event.active) {
    return (
      <Problem
        store={store}
        title="지금은 트리 이벤트가 열려 있지 않아요"
        actions={
          <>
            <ButtonLink to={`/store/${store.id}`} variant="berry">
              매장 정보 보기
            </ButtonLink>
            <ButtonLink to="/map">다른 매장 찾기</ButtonLink>
          </>
        }
      >
        {store.name}에서 이벤트를 열면 이 QR로 다시 들어와 주세요.
      </Problem>
    )
  }
  if (!store.tables.some((t) => t.no === tableNo)) {
    return (
      <Problem
        store={store}
        title={`${store.name}에는 ${rawNo}번 테이블이 없어요`}
        actions={
          <ButtonLink to={`/s/${store.id}/tree`} variant="berry">
            테이블 다시 고르기
          </ButtonLink>
        }
      >
        테이블에 붙은 QR을 다시 찍어주세요.
      </Problem>
    )
  }
  // 이미 이 테이블로 입장한 창이면 바로 트리로
  if (me && me.storeId === store.id && me.tableNo === tableNo) return <Navigate to={`/s/${store.id}/tree`} replace />
  if (occupantId) {
    const mineHere = me?.storeId === store.id
    return (
      <Problem
        store={store}
        title={`${tableNo}번 테이블은 이미 다른 분들이 참여 중이에요`}
        actions={
          <>
            <ButtonLink to={`/store/${store.id}`} variant="berry">
              매장 정보 보기
            </ButtonLink>
            <ButtonLink to={`/s/${store.id}/tree`}>{mineHere ? `${me.tableNo}번 테이블로 돌아가기` : '다른 테이블 고르기'}</ButtonLink>
          </>
        }
      >
        자리를 옮겼다면 지금 앉은 테이블의 QR을 찍어주세요. 지금 매장 분위기는 매장 정보에서 볼 수 있어요.
      </Problem>
    )
  }
  return <Registration key={`${store.id}-${tableNo}`} store={store} tableNo={tableNo} me={me} />
}

// ───────────────────────── 등록 ─────────────────────────

function Registration({ store, tableNo, me }: { store: Store; tableNo: number; me?: Group }) {
  const nav = useNavigate()
  const [phase, setPhase] = useState<'welcome' | 'form'>('welcome')
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft)
  const [nudge, setNudge] = useState(0)
  const headRef = useRef<HTMLHeadingElement>(null)
  const mounted = useRef(false)

  // 단계가 바뀌면 맨 위로 올리고 단계 제목에 초점을 둔다
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }
    window.scrollTo({ top: 0 })
    headRef.current?.focus({ preventScroll: true })
  }, [phase, step])

  const credits = store.policy.entryCredits
  const issue = step === 0 ? membersIssue(draft.members) : step === 2 ? appealIssue(draft) : undefined

  const goto = (i: number) => {
    setStep(i)
    setReached((r) => Math.max(r, i))
    setNudge(0)
  }

  const welcomed = () => {
    toast(credits > 0 ? `입장 선물 크레딧 ${credits}개를 받았어요` : `${tableNo}번 테이블로 입장했어요`, 'success')
    nav(`/s/${store.id}/tree`, { replace: true })
  }

  const enter = () => {
    const mi = membersIssue(draft.members)
    if (mi) {
      toast(mi, 'error')
      goto(0)
      return
    }
    const ai = appealIssue(draft)
    if (ai) {
      toast(ai, 'error')
      goto(2)
      return
    }
    const r = actions.joinTable(store.id, tableNo, toProfile(draft))
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    welcomed()
  }

  const quick = () => {
    const r = demoQuickJoin(store.id, tableNo)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    welcomed()
  }

  const next = () => {
    if (issue) {
      setNudge((n) => n + 1)
      return
    }
    if (step < LAST) goto(step + 1)
    else enter()
  }

  const back = () => (step === 0 ? setPhase('welcome') : goto(step - 1))
  const setMembers = (members: DraftMember[]) => setDraft((d) => ({ ...d, members }))

  if (phase === 'welcome') {
    return <Welcome store={store} tableNo={tableNo} me={me} onStart={() => setPhase('form')} onQuick={quick} />
  }

  const cur = STEPS[step]
  return (
    <div className={s.page}>
      <Hat store={store}>
        <h1 className={s.hatTitleSm}>{tableNo}번 테이블 등록</h1>
      </Hat>

      <ol className={s.progress} aria-label="등록 단계">
        {STEPS.map((st, i) => {
          const canJump = i !== step && (i < step || (i <= reached && !issue))
          return (
            <li key={st.short} className={cx(s.progStep, i < step && s.done, i === step && s.now, i <= step && s.reached)}>
              <button
                type="button"
                className={s.progBtn}
                disabled={!canJump}
                aria-current={i === step ? 'step' : undefined}
                aria-label={`${i + 1}단계 ${st.title}${i < step ? ', 마침' : ''}`}
                onClick={() => goto(i)}
              >
                <span className={s.progPom} aria-hidden>
                  {i < step ? <Check /> : i + 1}
                </span>
                <span className={s.progLabel} aria-hidden>
                  {st.short}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <section className={s.step} aria-labelledby="entry-step-title">
        <div className={s.stepHead}>
          <h2 ref={headRef} tabIndex={-1} id="entry-step-title" className={s.stepTitle}>
            {cur.title}
          </h2>
          <Mark items={cur.marks} />
        </div>
        <p className={s.stepLead}>{cur.lead}</p>

        {step === 0 && <MembersEditor members={draft.members} onChange={setMembers} />}
        {step === 1 && <OutfitEditor members={draft.members} onChange={setMembers} stickyTop="calc(var(--bar-h) + 6px)" />}
        {step === 2 && <AppealEditor value={draft} onChange={(a) => setDraft((d) => ({ ...d, ...appealOf(a) }))} />}
        {step === 3 && (
          <OrnamentPicker value={draft.ornament} tableNo={tableNo} onChange={(ornament) => setDraft((d) => ({ ...d, ornament }))} />
        )}
        {step === 4 && <ContactEditor members={draft.members} onChange={setMembers} />}
      </section>

      <div className={s.actionBar}>
        {issue ? (
          <p key={nudge} className={cx(s.issue, nudge > 0 && s.issueLoud, nudge > 0 && 'buzzing')} role="status">
            {issue}
          </p>
        ) : (
          step === LAST &&
          credits > 0 && (
            <p className={s.barNote}>
              <Gift aria-hidden />
              입장하면 크레딧 {credits}개를 선물로 드려요
            </p>
          )
        )}
        <div className={s.actionRow}>
          <Button variant="ghost" icon={<ChevronLeft />} onClick={back}>
            {step === 0 ? '처음으로' : '이전'}
          </Button>
          {step < LAST ? (
            <Button variant="berry" block onClick={next}>
              다음
            </Button>
          ) : (
            <Button variant="berry" block icon={<TreePine />} onClick={next}>
              입장하기
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ───────────────────────── 환영 ─────────────────────────

function Welcome({
  store,
  tableNo,
  me,
  onStart,
  onQuick,
}: {
  store: Store
  tableNo: number
  me?: Group
  onStart: () => void
  onQuick: () => void
}) {
  const p = store.policy
  const credits = p.entryCredits
  const otherStoreName = useDB((st) => (me ? st.db.stores[me.storeId]?.name : undefined))

  return (
    <div className={s.page}>
      <Hat store={store} ornament={<OrnamentArt shape="ball" color="#FFFFFF" tableNo={tableNo} size={98} />}>
        <h1 className={s.hatTitle}>
          <span className={s.hatNo}>{tableNo}번 테이블</span>에<br />
          오신 걸 환영해요
        </h1>
      </Hat>

      <div className={s.welcomeBody}>
        <div className={s.leadRow}>
          <p className={s.lead}>트리에 우리 테이블 오너먼트가 걸리고, 다른 테이블과 쪽지·채팅을 할 수 있어요.</p>
          <Mark items={['D1', 'H1', 'H2']} />
        </div>

        <ul className={s.flow}>
          <li>
            <span className={s.flowIcon} aria-hidden>
              <TreePine />
            </span>
            <span>
              <b>오너먼트</b> 우리 테이블 소개가 트리에 걸려요
            </span>
          </li>
          <li>
            <span className={s.flowIcon} aria-hidden>
              <StickyNote />
            </span>
            <span>
              <b>쪽지</b> 트리에 무료로 걸어요. 익명으로도 쓸 수 있어요
            </span>
          </li>
          <li>
            <span className={s.flowIcon} aria-hidden>
              <MessageCircle />
            </span>
            <span>
              <b>채팅</b> 마음에 드는 테이블에 {p.chatCost}크레딧으로 {p.chatMinutes}분 채팅을 신청해요
            </span>
          </li>
        </ul>

        {credits > 0 && (
          <div className={s.gift}>
            <span className={s.giftPom} aria-hidden>
              <Gift />
            </span>
            <div className={s.giftText}>
              <p className={s.giftLabel}>
                입장 선물 <Mark items={['H6']} />
              </p>
              <p className={s.giftValue}>크레딧 {credits}개</p>
              <p className={s.giftNote}>
                채팅 신청 1번에 {p.chatCost}크레딧이 들어요. 거절되거나 {p.requestTimeoutSec}초 안에 답이 없으면 돌려드려요.
              </p>
            </div>
          </div>
        )}

        {me && (
          <div className={s.warn} role="note">
            <TriangleAlert aria-hidden />
            <div className={s.warnBody}>
              <p className={s.warnTitle}>
                이 창은 지금 {otherStoreName ?? '다른 매장'} {me.tableNo}번 테이블로 입장해 있어요
              </p>
              <p>
                여기서 입장하면 이 창의 내 테이블이 {store.name} {tableNo}번으로 바뀌어요.
              </p>
              <ButtonLink to={`/s/${me.storeId}/tree`} variant="snow">
                {me.tableNo}번 테이블로 돌아가기
              </ButtonLink>
            </div>
          </div>
        )}

        <div className={s.cta}>
          <Button variant="berry" size="l" block icon={<TreePine />} onClick={onStart}>
            우리 테이블 등록하기
          </Button>
          <p className={s.ctaNote}>5단계, 1분이면 끝나요</p>
          <div className={s.quick}>
            <Button variant="ghost" block icon={<Sparkles />} onClick={onQuick}>
              예시 프로필로 빠르게 입장
            </Button>
            <Mark items={['P2']} />
          </div>
          <p className={s.quickNote}>시연할 때 등록을 건너뛰고 바로 들어가는 버튼이에요.</p>
        </div>
      </div>
    </div>
  )
}

// ───────────────────────── 공통 조각 ─────────────────────────

/** 산타 모자 헤더 — 크랜베리 벨벳 + 흰 털 장식 */
function Hat({ store, ornament, children }: { store?: Store; ornament?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className={s.hat}>
        <div className={s.hatText}>
          {store && <p className={s.hatStore}>{store.name}</p>}
          {children}
        </div>
        {ornament && <div className={s.hatOrnament}>{ornament}</div>}
      </header>
      <div className={s.hatSpacer} aria-hidden />
    </>
  )
}

function Problem({ store, title, actions: buttons, children }: { store?: Store; title: string; actions: ReactNode; children: ReactNode }) {
  return (
    <div className={s.page}>
      <Hat store={store}>
        <h1 className={s.hatTitleSm}>테이블 QR</h1>
      </Hat>
      <div className={s.problem}>
        <Empty title={title} action={<div className={s.problemActions}>{buttons}</div>}>
          {children}
        </Empty>
      </div>
    </div>
  )
}
