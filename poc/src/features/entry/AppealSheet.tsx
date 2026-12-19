// 어필하기 모달 (예원 수정사항: 쪽지 아래 '어필하기' → 사진, SNS, 인원, 테이블 번호).
// 트리 화면과 내 테이블 화면이 같이 쓴다:  <AppealSheet open={open} onClose={() => setOpen(false)} />
// 꼭 채워야 하는 칸은 없다. 사진, 남/여 인원(매장 성비), 한 줄 소개, SNS 를 먼저 보여주고
// 관심사, 오늘의 목표, 질문은 '더 알려주기'에 접어 둔다.
// 아바타 꾸미기는 내 테이블 화면으로 옮겼다 (2차 리뷰) — 여기서는 그쪽으로 가는 링크만 둔다.

import { Camera, ChevronDown, Minus, Plus, Trash2 } from 'lucide-react'
import { useCallback, useId, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, Segmented, Sheet, TableTag, cx, inputClass } from '../../components/ui'
import { GOALS, INTERESTS, QUESTIONS } from '../../data/catalog'
import type { GroupPatch } from '../../domain/logic'
import { SCOPE_LABEL } from '../../domain/policy'
import type { Answer, Gender, Group, Member, Scope } from '../../domain/types'
import { savePhoto } from '../../lib/photo'
import { toast } from '../../lib/toast'
import { actions, useMe } from '../../store/useDB'
import {
  buildMembers,
  DEFAULT_SNS_SCOPE,
  fromHandle,
  genderCounts,
  handleInput,
  INTRO_MAX,
  MAX_INTERESTS,
  MAX_PER_GENDER,
  SCOPE_HELP,
  SNS_MAX,
  SNS_SCOPES,
  sortAnswers,
  toHandle,
} from './appeal'
import s from './appeal.module.css'
import { Chip } from './editors'

export function AppealSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe()
  // 부모가 매번 새 onClose 를 넘겨도 시트가 다시 초점을 잡지 않게 고정한다
  const closeRef = useRef(onClose)
  useLayoutEffect(() => {
    closeRef.current = onClose
  })
  const close = useCallback(() => closeRef.current(), [])
  if (!open || !me) return null
  return <AppealForm key={me.id} me={me} onClose={close} />
}

interface Draft {
  photo: string
  members: Member[]
  intro: string
  /** 인스타그램 아이디 (@ 없이) */
  sns: string
  scope: Scope
  interests: string[]
  goal: string
  answers: Answer[]
}

function draftOf(g: Group): Draft {
  return {
    photo: g.photo ?? '',
    members: g.members,
    intro: g.intro,
    sns: fromHandle(g.sns?.value),
    scope: g.sns && SNS_SCOPES.includes(g.sns.scope) ? g.sns.scope : DEFAULT_SNS_SCOPE,
    interests: g.interests,
    goal: g.goal,
    answers: g.answers,
  }
}

type MoreTab = 'interests' | 'questions'
const MORE_TABS: { value: MoreTab; label: string }[] = [
  { value: 'interests', label: '관심사' },
  { value: 'questions', label: '질문' },
]

function AppealForm({ me, onClose }: { me: Group; onClose: () => void }) {
  const uid = useId()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [d, setD] = useState(() => draftOf(me))
  const [uploading, setUploading] = useState(false)
  const [more, setMore] = useState(false)
  const [tab, setTab] = useState<MoreTab>('interests')
  const fileRef = useRef<HTMLInputElement>(null)
  const set = (p: Partial<Draft>) => setD((v) => ({ ...v, ...p }))
  const { male, female } = genderCounts(d.members)

  const step = (g: Gender, delta: number) =>
    setD((v) => {
      const c = genderCounts(v.members)
      const clamp = (n: number) => Math.max(0, Math.min(MAX_PER_GENDER, n))
      const m = g === '남' ? clamp(c.male + delta) : c.male
      const f = g === '여' ? clamp(c.female + delta) : c.female
      return { ...v, members: buildMembers(v.members, m, f) }
    })

  const pickPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 사진을 다시 골라도 바뀌게
    if (!file) return
    setUploading(true)
    const r = await savePhoto(file)
    setUploading(false)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    set({ photo: r.value })
  }

  const toggleInterest = (it: string) => {
    if (d.interests.includes(it)) return set({ interests: d.interests.filter((x) => x !== it) })
    if (d.interests.length >= MAX_INTERESTS) {
      toast(`관심사는 ${MAX_INTERESTS}개까지 고를 수 있어요.`, 'error')
      return
    }
    set({ interests: [...d.interests, it] })
  }

  const answerOf = (qid: string) => d.answers.find((a) => a.qid === qid)?.answer
  const pickAnswer = (qid: string, option: string) => {
    const rest = d.answers.filter((a) => a.qid !== qid)
    set({ answers: answerOf(qid) === option ? rest : sortAnswers([...rest, { qid, answer: option }]) })
  }

  const commit = (): boolean => {
    // 사진·SNS 를 지울 때도 빈 값으로 보낸다 (logic.GroupPatch 참고)
    const patch: GroupPatch = {
      photo: d.photo,
      sns: { value: toHandle(d.sns), scope: d.scope },
      members: d.members,
      intro: d.intro.trim().slice(0, INTRO_MAX),
      interests: d.interests,
      goal: d.goal,
      answers: d.answers,
    }
    const r = actions.updateGroup(me.id, patch)
    if (!r.ok) {
      toast(r.error, 'error')
      return false
    }
    toast('어필을 걸었어요', 'success')
    return true
  }

  const save = () => {
    if (uploading || !commit()) return
    onClose()
  }

  // 내 테이블의 아바타 꾸미기로. 고친 게 있으면 (예: 인원) 먼저 저장해야 멤버 아바타가 맞게 나온다
  const goAvatar = () => {
    if (uploading) return
    if (JSON.stringify(d) !== JSON.stringify(draftOf(me)) && !commit()) return
    onClose()
    const to = `/s/${me.storeId}/me`
    navigate(`${to}#avatar`, { replace: pathname === to })
  }

  return (
    <Sheet open onClose={onClose} title="우리 테이블 어필하기">
      <div className={s.form}>
        {/* 사진 */}
        <section className={cx(s.card, s.photoRow)} aria-label="사진">
          <div className={s.photo}>
            {d.photo ? <img src={d.photo} alt="우리 테이블 사진" /> : <Camera aria-hidden />}
            {uploading && <span className={s.photoBusy}>올리는 중</span>}
          </div>
          <div className={s.photoSide}>
            <p className={s.label}>사진</p>
            <p className={s.hint}>얼굴이 아니어도 괜찮아요. 우리 테이블을 알아볼 수 있는 한 장이면 돼요.</p>
            <div className={s.photoBtns}>
              <Button variant="snow" icon={<Camera />} disabled={uploading} onClick={() => fileRef.current?.click()}>
                {d.photo ? '바꾸기' : '사진 넣기'}
              </Button>
              {d.photo && (
                <Button variant="ghost" icon={<Trash2 />} disabled={uploading} onClick={() => set({ photo: '' })}>
                  빼기
                </Button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={pickPhoto} />
          </div>
        </section>

        {/* 테이블 번호 + 인원 (대현 H4) */}
        <section className={cx(s.card, s.rows)} aria-label="테이블과 인원">
          <div className={s.row}>
            <span className={s.rowLabel}>테이블 번호</span>
            <TableTag no={me.tableNo} />
          </div>
          <div className={s.row}>
            <span className={s.rowLabel}>
              남자 <Mark items={['H4']} />
            </span>
            <Stepper value={male} label="남자 인원" onStep={(n) => step('남', n)} />
          </div>
          <div className={s.row}>
            <span className={s.rowLabel}>여자</span>
            <Stepper value={female} label="여자 인원" onStep={(n) => step('여', n)} />
          </div>
        </section>
        <p className={cx(s.hint, s.after)}>
          인원은 매장 성비에 함께 보여요. 멤버마다 아바타도 생겨요.
          {d.members.length > 0 && (
            <>
              {' '}
              <button type="button" className={s.linkBtn} disabled={uploading} onClick={goAvatar}>
                내 테이블에서 아바타 꾸미기
              </button>
            </>
          )}
        </p>

        {/* 한 줄 소개 (시우 W5) */}
        <section className={cx(s.card, s.field)}>
          <div className={s.fieldHead}>
            <label htmlFor={`${uid}intro`} className={s.label}>
              한 줄 소개
            </label>
            <Mark items={['W5']} />
            <span className={cx(s.counter, 'num')}>
              {d.intro.length}/{INTRO_MAX}
            </span>
          </div>
          <input
            id={`${uid}intro`}
            className={inputClass}
            value={d.intro}
            maxLength={INTRO_MAX}
            placeholder="예: 크리스마스라 친구랑 나왔어요"
            autoComplete="off"
            onChange={(e) => set({ intro: e.target.value.slice(0, INTRO_MAX) })}
          />
        </section>

        {/* SNS (성빈 S10, 시우 W6) */}
        <section className={cx(s.card, s.field)}>
          <div className={s.fieldHead}>
            <label htmlFor={`${uid}sns`} className={s.label}>
              인스타그램
            </label>
            <Mark items={['S10', 'W6']} />
          </div>
          <div className={s.handle}>
            <span className={s.at} aria-hidden>
              @
            </span>
            <input
              id={`${uid}sns`}
              className={cx(inputClass, s.handleInput)}
              value={d.sns}
              maxLength={SNS_MAX}
              placeholder="아이디"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => set({ sns: handleInput(e.target.value) })}
            />
          </div>
          <div className={s.scopeRow}>
            <label htmlFor={`${uid}scope`} className={s.scopeLabel}>
              공개 범위
            </label>
            <select id={`${uid}scope`} className={cx(inputClass, s.scope)} value={d.scope} onChange={(e) => set({ scope: e.target.value as Scope })}>
              {SNS_SCOPES.map((sc) => (
                <option key={sc} value={sc}>
                  {SCOPE_LABEL[sc]}
                </option>
              ))}
            </select>
          </div>
          <p className={s.hint}>{SCOPE_HELP[d.scope]}</p>
        </section>

        {/* 더 알려주기 (선택) */}
        <button type="button" className={cx(s.card, s.moreBtn)} aria-expanded={more} aria-controls={`${uid}more`} onClick={() => setMore((v) => !v)}>
          <span>
            더 알려주기 <span className={s.optional}>선택</span>
          </span>
          <ChevronDown className={cx(s.chev, more && s.chevOpen)} aria-hidden />
        </button>
        {more && (
          <div id={`${uid}more`} className={s.moreBody}>
            <div className={s.seg}>
              <Segmented value={tab} options={MORE_TABS} onChange={setTab} label="더 알려줄 내용" />
            </div>

            {tab === 'interests' && (
              <>
                <div className={s.sub}>
                  <div className={s.fieldHead}>
                    <p className={s.label}>관심사</p>
                    <span className={cx(s.counter, 'num')}>
                      {d.interests.length}/{MAX_INTERESTS}
                    </span>
                  </div>
                  <div className={s.chips}>
                    {INTERESTS.map((it) => (
                      <Chip key={it} selected={d.interests.includes(it)} dim={d.interests.length >= MAX_INTERESTS} onClick={() => toggleInterest(it)}>
                        {it}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div className={s.sub}>
                  <div className={s.fieldHead}>
                    <p className={s.label}>오늘의 목표</p>
                    <Mark items={['Y5']} />
                  </div>
                  <p className={s.hint}>연애 목적이 아니어도 괜찮아요.</p>
                  <div className={s.chips}>
                    {GOALS.map((g) => (
                      <Chip key={g} selected={d.goal === g} onClick={() => set({ goal: d.goal === g ? '' : g })}>
                        {g}
                      </Chip>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'questions' && (
              <>
                <p className={s.hint}>
                  답하고 싶은 질문만 골라요. 다른 테이블이 우리 테이블을 누르면 보여요. <Mark items={['H5']} />
                </p>
                {QUESTIONS.map((q) => (
                  <div key={q.id} className={s.sub} role="group" aria-labelledby={`${uid}q-${q.id}`}>
                    <p className={s.question} id={`${uid}q-${q.id}`}>
                      {q.text}
                    </p>
                    <div className={s.chips}>
                      {q.options.map((o) => (
                        <Chip key={o} selected={answerOf(q.id) === o} onClick={() => pickAnswer(q.id, o)}>
                          {o}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      <div className={s.actions}>
        <Button variant="berry" size="l" block disabled={uploading} onClick={save}>
          {uploading ? '사진을 올리는 중이에요' : '저장하기'}
        </Button>
      </div>
    </Sheet>
  )
}

function Stepper({ value, label, onStep }: { value: number; label: string; onStep: (delta: number) => void }) {
  return (
    <div className={s.stepper} role="group" aria-label={label}>
      <button type="button" className={s.stepBtn} aria-label={`${label} 줄이기`} disabled={value <= 0} onClick={() => onStep(-1)}>
        <Minus aria-hidden />
      </button>
      <span className={cx(s.stepValue, 'num')} aria-live="polite">
        {value}
      </span>
      <button type="button" className={s.stepBtn} aria-label={`${label} 늘리기`} disabled={value >= MAX_PER_GENDER} onClick={() => onStep(1)}>
        <Plus aria-hidden />
      </button>
    </div>
  )
}
