// 우리 테이블 인원·멤버 (대현 H4: 어필에 테이블 번호·성별·인원수 / 결정 2: 테이블 = 그룹, 멤버마다 아바타).

import { useId, type CSSProperties } from 'react'
import { GenderBar, cx, inputClass } from '../../../components/ui'
import type { Gender } from '../../../domain/types'
import { MAX_MEMBERS, memberName, newDraftMember, type DraftMember } from '../draft'
import { isLight } from './colors'
import s from './editors.module.css'

const COUNTS = Array.from({ length: MAX_MEMBERS }, (_, i) => i + 1)

export function MembersEditor({ members, onChange }: { members: DraftMember[]; onChange: (members: DraftMember[]) => void }) {
  const countId = useId()

  const setCount = (n: number) => {
    if (n === members.length) return
    if (n < members.length) onChange(members.slice(0, n))
    else onChange([...members, ...Array.from({ length: n - members.length }, (_, k) => newDraftMember(members.length + k))])
  }
  const patch = (id: string, p: Partial<DraftMember>) => onChange(members.map((m) => (m.id === id ? { ...m, ...p } : m)))

  const male = members.filter((m) => m.gender === '남').length
  const female = members.filter((m) => m.gender === '여').length

  return (
    <div className={s.stack}>
      <div className={s.block}>
        <p className={s.label} id={countId}>
          몇 명이 앉아 있어요?
        </p>
        <div className={s.countRow} role="group" aria-labelledby={countId}>
          {COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              className={s.countPom}
              aria-pressed={n === members.length}
              aria-label={`${n}명`}
              onClick={() => setCount(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <ol className={s.memberList}>
        {members.map((m, i) => (
          <li key={m.id} className={s.memberRow}>
            <span
              className={cx(s.memberNo, isLight(m.outfit.topColor) && s.memberNoLight)}
              style={{ '--c': m.outfit.topColor } as CSSProperties}
              aria-hidden
            >
              {i + 1}
            </span>
            <input
              className={cx(inputClass, s.nick)}
              value={m.nickname}
              placeholder={`멤버 ${i + 1}`}
              maxLength={10}
              autoComplete="off"
              aria-label={`${i + 1}번째 멤버 닉네임`}
              onChange={(e) => patch(m.id, { nickname: e.target.value })}
            />
            <div className={s.genderPick} role="group" aria-label={`${memberName(m, i)} 성별`}>
              {(['남', '여'] as Gender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={cx(s.genderBtn, g === '남' ? s.male : s.female)}
                  aria-pressed={m.gender === g}
                  onClick={() => patch(m.id, { gender: g })}
                >
                  {g}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>

      <p className={s.hint}>닉네임은 비워 두면 ‘멤버 1’처럼 보여요. 실명 말고 편한 별명을 적어주세요. 인원과 성별은 오너먼트에 함께 적혀요.</p>

      {male + female > 0 && (
        <div className={s.genderSum}>
          <span className={s.genderSumLabel}>우리 테이블</span>
          <GenderBar male={male} female={female} />
        </div>
      )}
    </div>
  )
}
