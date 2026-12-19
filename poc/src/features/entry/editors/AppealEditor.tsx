// 질문으로 어필하기 (대현 H5: 백지 대신 질문 — 남녀가 서로 궁금한 것 위주)
// + 관심사·분위기·한 줄 소개 (시우 W5: 익명 어필 — 연락처나 실명 없이)
// + 오늘의 목표 (예원 Y5: 연애 목적이 아니어도 괜찮아요) + 2차 예산 (시우 W11: AI 2차 추천).

import { Heart, PartyPopper, Sparkles, Users, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { Mark } from '../../../components/mark/Mark'
import { cx, inputClass } from '../../../components/ui'
import { BUDGETS, GOALS, INTERESTS, MOODS, QUESTIONS } from '../../../data/catalog'
import { toast } from '../../../lib/toast'
import { INTRO_MAX, MAX_INTERESTS, MIN_ANSWERS, sortAnswers, type AppealDraft } from '../draft'
import { Chip, SubHead } from './Chips'
import s from './editors.module.css'

const GOAL_ICONS: Record<string, LucideIcon> = {
  '새 친구 만들기': Users,
  '같이 신나게 놀기': PartyPopper,
  '설레는 인연': Heart,
  '분위기만 즐기기': Sparkles,
}

export function GoalIcon({ goal, size = 18 }: { goal: string; size?: number }) {
  const Icon = GOAL_ICONS[goal] ?? Sparkles
  return <Icon size={size} aria-hidden />
}

/** '가볍게 (1인 2만원 이하)' → ['가볍게', '1인 2만원 이하'] */
export function budgetParts(b: 1 | 2 | 3): [string, string] {
  const m = /^(.*?)\s*\((.*)\)$/.exec(BUDGETS[b])
  return m ? [m[1], m[2]] : [BUDGETS[b], '']
}

const BUDGET_KEYS = [1, 2, 3] as const

export function AppealEditor({ value, onChange }: { value: AppealDraft; onChange: (v: AppealDraft) => void }) {
  const uid = useId()
  const set = (p: Partial<AppealDraft>) => onChange({ ...value, ...p })
  const answerOf = (qid: string) => value.answers.find((a) => a.qid === qid)?.answer

  const pickAnswer = (qid: string, option: string) => {
    const rest = value.answers.filter((a) => a.qid !== qid)
    set({ answers: answerOf(qid) === option ? rest : sortAnswers([...rest, { qid, answer: option }]) })
  }

  const toggleInterest = (it: string) => {
    if (value.interests.includes(it)) {
      set({ interests: value.interests.filter((x) => x !== it) })
      return
    }
    if (value.interests.length >= MAX_INTERESTS) {
      toast(`관심사는 ${MAX_INTERESTS}개까지 고를 수 있어요. 하나를 빼고 골라주세요.`, 'error')
      return
    }
    set({ interests: [...value.interests, it] })
  }

  const answered = value.answers.length
  const introLen = value.intro.length

  return (
    <div className={s.stackLg}>
      {/* 질문지 */}
      <section className={s.sub} aria-labelledby={`${uid}q`}>
        <SubHead
          id={`${uid}q`}
          title="질문에 답하기"
          aside={
            <span className={cx(s.counter, answered >= MIN_ANSWERS && s.counterDone)}>
              {answered >= MIN_ANSWERS ? `${answered}개 답했어요` : `${MIN_ANSWERS - answered}개 더`}
            </span>
          }
        />
        <p className={s.hint}>빈칸 대신 질문이에요. 남녀가 서로 궁금해하는 것만 골랐어요. 마음에 드는 질문 {MIN_ANSWERS}개 이상에 답해주세요.</p>
        <div className={s.questions}>
          {QUESTIONS.map((q, qi) => {
            const ans = answerOf(q.id)
            return (
              <div key={q.id} className={cx(s.question, ans && s.questionDone)} role="group" aria-labelledby={`${uid}q${qi}`}>
                <p className={s.questionText} id={`${uid}q${qi}`}>
                  <span className={s.qNo} aria-hidden>
                    Q{qi + 1}
                  </span>
                  {q.text}
                </p>
                <div className={s.chips}>
                  {q.options.map((o) => (
                    <Chip key={o} selected={ans === o} onClick={() => pickAnswer(q.id, o)}>
                      {o}
                    </Chip>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* 관심사 */}
      <section className={s.sub} aria-labelledby={`${uid}i`}>
        <SubHead
          id={`${uid}i`}
          title="관심사"
          aside={
            <span className={s.counter}>
              {value.interests.length}/{MAX_INTERESTS}
            </span>
          }
        />
        <p className={s.hint}>최대 {MAX_INTERESTS}개까지. 겹치는 관심사가 있으면 AI 산타가 그 테이블을 추천해줘요.</p>
        <div className={s.chips}>
          {INTERESTS.map((it) => (
            <Chip
              key={it}
              selected={value.interests.includes(it)}
              dim={value.interests.length >= MAX_INTERESTS}
              onClick={() => toggleInterest(it)}
            >
              {it}
            </Chip>
          ))}
        </div>
      </section>

      {/* 분위기 */}
      <section className={s.sub} aria-labelledby={`${uid}m`}>
        <SubHead id={`${uid}m`} title="좋아하는 분위기" />
        <div className={s.chips}>
          {MOODS.map((m) => (
            <Chip key={m} selected={value.mood === m} onClick={() => set({ mood: value.mood === m ? '' : m })}>
              {m}
            </Chip>
          ))}
        </div>
      </section>

      {/* 오늘의 목표 (예원 Y5) */}
      <section className={s.sub} aria-labelledby={`${uid}g`}>
        <SubHead id={`${uid}g`} title="오늘의 목표">
          <Mark items={['Y5']} />
        </SubHead>
        <p className={cx(s.goalNote, 'hand')}>연애 목적이 아니어도 괜찮아요. 오늘 하고 싶은 걸 골라주세요.</p>
        <div className={s.goalGrid}>
          {GOALS.map((g) => (
            <button
              key={g}
              type="button"
              className={s.goalBtn}
              aria-pressed={value.goal === g}
              onClick={() => set({ goal: value.goal === g ? '' : g })}
            >
              <span className={s.goalIcon}>
                <GoalIcon goal={g} size={20} />
              </span>
              {g}
            </button>
          ))}
        </div>
      </section>

      {/* 한 줄 소개 */}
      <section className={s.sub}>
        <SubHead
          id={`${uid}t`}
          title={
            <label htmlFor={`${uid}intro`}>
              한 줄 소개 <span className={s.optional}>선택</span>
            </label>
          }
          aside={
            <span className={cx(s.counter, introLen >= INTRO_MAX && s.counterFull)}>
              {introLen}/{INTRO_MAX}
            </span>
          }
        />
        <textarea
          id={`${uid}intro`}
          className={cx(inputClass, s.intro)}
          value={value.intro}
          maxLength={INTRO_MAX}
          rows={2}
          placeholder="예: 크리스마스라 친구랑 나왔어요. 편하게 말 걸어주세요!"
          onChange={(e) => set({ intro: e.target.value.slice(0, INTRO_MAX) })}
        />
        <p className={s.hint}>트리를 보는 모두에게 보여요. 연락처나 실명은 적지 말아주세요.</p>
      </section>

      {/* 2차 예산 */}
      <section className={s.sub} aria-labelledby={`${uid}b`}>
        <SubHead id={`${uid}b`} title="2차 예산" />
        <p className={s.hint}>합석한 뒤 AI가 2차 가게를 추천할 때 써요.</p>
        <div className={s.budgets}>
          {BUDGET_KEYS.map((b) => {
            const [main, sub] = budgetParts(b)
            return (
              <button key={b} type="button" className={s.budgetBtn} aria-pressed={value.budget === b} onClick={() => set({ budget: b })}>
                <span className={s.budgetDot} aria-hidden />
                <span className={s.budgetMain}>{main}</span>
                <span className={s.budgetSub}>{sub}</span>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}
