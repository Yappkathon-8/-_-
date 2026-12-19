// 다른 테이블에는 이렇게 보여요 (시우 W6: 공개 범위 직접 설정 — 설정이 손에 잡히게).
// 보는 테이블과의 관계(전체 / 채팅 상대 / 합석 후)를 바꾸면 visibleMeta 로 실제로 보이는 연락처만 남긴다.

import { Lock } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Segmented, cx } from '../../components/ui'
import { visibleMeta, type Relation } from '../../domain/selectors'
import { asMember, filledMetaCount, memberName, type DraftMember } from '../entry/draft'
import s from './profile.module.css'

type Viewer = Extract<Relation, 'none' | 'chat' | 'matched'>

const VIEWERS: { value: Viewer; label: string; who: string }[] = [
  { value: 'none', label: '전체', who: '트리를 보는 모든 테이블' },
  { value: 'chat', label: '채팅 상대', who: '우리와 채팅한 테이블' },
  { value: 'matched', label: '합석 후', who: '합석 매칭된 테이블' },
]

export function SeenByOthers({ members, tableNo }: { members: DraftMember[]; tableNo: number }) {
  const [viewer, setViewer] = useState<Viewer>('none')
  const cur = VIEWERS.find((v) => v.value === viewer) ?? VIEWERS[0]

  return (
    <div className={s.seen}>
      <Segmented value={viewer} options={VIEWERS.map((v) => ({ value: v.value, label: v.label }))} onChange={setViewer} label="보는 테이블 고르기" />
      <div className={cx(s.peek, 'snowdots')} aria-live="polite">
        <div className={s.peekCard}>
          <p className={s.peekWho}>
            {cur.who}에게 보이는 <b>{tableNo}번 테이블</b>
          </p>
          <ul className={s.peekList}>
            {members.map((m, i) => {
              const shown = visibleMeta(viewer, asMember(m))
              const hidden = filledMetaCount(m) - shown.length
              return (
                <li key={m.id} className={s.peekMember}>
                  <span className={s.peekName}>
                    <span className={s.peekDot} style={{ '--c': m.outfit.topColor } as CSSProperties} aria-hidden />
                    {memberName(m, i)}
                  </span>
                  <span className={s.peekMeta}>
                    {shown.map((v) => (
                      <span key={v.key} className={s.metaChip}>
                        <span className={s.metaKey}>{v.label}</span>
                        {v.value}
                      </span>
                    ))}
                    {shown.length === 0 && <span className={s.peekNone}>보이는 연락처가 없어요</span>}
                    {hidden > 0 && (
                      <span className={s.hiddenChip}>
                        <Lock aria-hidden />
                        {hidden}개는 안 보여요
                      </span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
        <p className={s.peekAlways}>인원, 성별, 아바타, 어필은 트리 오너먼트에서 누구나 볼 수 있어요.</p>
      </div>
    </div>
  )
}
