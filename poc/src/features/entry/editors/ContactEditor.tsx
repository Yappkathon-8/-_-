// 연락처는 원할 때만 (시우 W6: 인스타그램 ID·전화번호 선택 입력, 공개 범위 직접 설정
// + 성빈 S10: 인스타·블로그·나이 — 소개팅 앱처럼 보이지 않게 최소한만).
// 입장할 때는 접혀 있어서 그냥 건너뛸 수 있다. 항목마다 누구에게 보일지 고른다.

import { Lock, PenLine, Plus } from 'lucide-react'
import { useState, type InputHTMLAttributes } from 'react'
import { Button, cx, inputClass } from '../../../components/ui'
import { SCOPE_LABEL, SCOPE_ORDER } from '../../../domain/policy'
import { META_LABEL } from '../../../domain/selectors'
import type { MetaField, MetaKey, Scope } from '../../../domain/types'
import { DEFAULT_SCOPE, filledMetaCount, memberName, META_KEYS, type DraftMember } from '../draft'
import s from './editors.module.css'

const FIELD: Record<MetaKey, { placeholder: string; maxLength: number; attrs: InputHTMLAttributes<HTMLInputElement>; clean?: (v: string) => string }> = {
  instagram: { placeholder: '@아이디', maxLength: 31, attrs: { autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } },
  blog: { placeholder: 'blog.naver.com/아이디', maxLength: 60, attrs: { inputMode: 'url', autoCapitalize: 'off', spellCheck: false } },
  age: { placeholder: '예: 27', maxLength: 2, attrs: { inputMode: 'numeric' }, clean: (v) => v.replace(/\D/g, '') },
  phone: { placeholder: '010-0000-0000', maxLength: 13, attrs: { type: 'tel', inputMode: 'tel' }, clean: (v) => v.replace(/[^\d-]/g, '') },
}

export const SCOPE_HELP: Record<Scope, string> = {
  public: '트리를 보는 모든 테이블',
  chat: '우리와 채팅한 테이블',
  matched: '합석 매칭된 테이블만',
  private: '아무에게도 안 보여요',
}

interface Props {
  members: DraftMember[]
  onChange: (members: DraftMember[]) => void
  /** 내 테이블 화면처럼 처음부터 펼쳐 둘 때 */
  alwaysOpen?: boolean
}

export function ContactEditor({ members, onChange, alwaysOpen }: Props) {
  const [open, setOpen] = useState(!!alwaysOpen)
  const filled = members.reduce((n, m) => n + filledMetaCount(m), 0)

  const setField = (id: string, key: MetaKey, p: Partial<MetaField>) =>
    onChange(
      members.map((m) => {
        if (m.id !== id) return m
        const cur = m.meta[key] ?? { value: '', scope: DEFAULT_SCOPE[key] }
        return { ...m, meta: { ...m.meta, [key]: { ...cur, ...p } } }
      }),
    )

  if (!open) {
    return (
      <div className={s.contactClosed}>
        <span className={s.lockPom} aria-hidden>
          <Lock />
        </span>
        <div className={s.contactClosedText}>
          <p className={s.contactLead}>{filled ? `연락처 ${filled}개를 남겼어요` : '남기지 않아도 입장할 수 있어요'}</p>
          <p className={s.hint}>
            {filled
              ? '항목마다 고른 공개 범위대로만 보여요.'
              : '인스타그램, 블로그, 나이, 전화번호를 남기고 싶을 때만 적어요. 항목마다 누구에게 보일지 고를 수 있어요.'}
          </p>
        </div>
        <Button variant="snow" icon={filled ? <PenLine /> : <Plus />} onClick={() => setOpen(true)}>
          {filled ? '연락처 고치기' : '연락처 남기기'}
        </Button>
      </div>
    )
  }

  return (
    <div className={s.stack}>
      <dl className={s.scopeHelp}>
        {SCOPE_ORDER.map((sc) => (
          <div key={sc} className={s.scopeHelpRow}>
            <dt>{SCOPE_LABEL[sc]}</dt>
            <dd>{SCOPE_HELP[sc]}</dd>
          </div>
        ))}
      </dl>

      {members.map((m, i) => (
        <fieldset key={m.id} className={s.contactMember}>
          <legend className={s.contactLegend}>{memberName(m, i)}</legend>
          {META_KEYS.map((key) => {
            const f = m.meta[key] ?? { value: '', scope: DEFAULT_SCOPE[key] }
            const cfg = FIELD[key]
            const inputId = `${m.id}-${key}`
            return (
              <div key={key} className={s.contactRow}>
                <label className={s.contactLabel} htmlFor={inputId}>
                  {META_LABEL[key]}
                </label>
                <div className={s.contactInputs}>
                  <input
                    id={inputId}
                    className={cx(inputClass, s.contactInput)}
                    value={f.value}
                    placeholder={cfg.placeholder}
                    maxLength={cfg.maxLength}
                    autoComplete="off"
                    {...cfg.attrs}
                    onChange={(e) => setField(m.id, key, { value: cfg.clean ? cfg.clean(e.target.value) : e.target.value })}
                  />
                  <select
                    className={cx(inputClass, s.scopeSelect, f.scope === 'private' && s.scopePrivate)}
                    value={f.scope}
                    aria-label={`${memberName(m, i)} ${META_LABEL[key]} 공개 범위`}
                    onChange={(e) => setField(m.id, key, { scope: e.target.value as Scope })}
                  >
                    {SCOPE_ORDER.map((sc) => (
                      <option key={sc} value={sc}>
                        {SCOPE_LABEL[sc]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )
          })}
        </fieldset>
      ))}

      {!alwaysOpen && (
        <Button variant="ghost" className={s.foldBtn} onClick={() => setOpen(false)}>
          연락처 접기
        </Button>
      )}
    </div>
  )
}
