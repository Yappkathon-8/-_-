// 아바타 꾸미기 (성빈 S9: 상의 니트·반팔·코트와 색상, 머플러·볼캡만 — 3D 로 렌더링).
// 위에는 멤버 전원이 나란히 선 3D 미리보기, 아래에서 고른 멤버의 옷을 고친다.

import { Shuffle } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { Button, cx } from '../../../components/ui'
import { ACCESSORIES, HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES, TOP_TYPES } from '../../../data/catalog'
import type { Member, Outfit } from '../../../domain/types'
import { memberName, shuffleLook } from '../appeal'
import { AvatarStage } from './AvatarStage'
import { Chip, Swatch } from './Chips'
import { hairName, outfitColorName, skinName } from './colors'
import s from './editors.module.css'

interface Props {
  members: Member[]
  onChange: (members: Member[]) => void
  /** 3D 미리보기를 스크롤해도 위에 붙여 둘 위치 (예: 'calc(var(--bar-h) + 4px)') */
  stickyTop?: string
  stageHeight?: number
  /** false 면 3D 캔버스 대신 같은 크기의 빈 무대만 그린다 (화면에 들어올 때까지 미루기) */
  stageMounted?: boolean
  /** 3D 렌더 루프 멈춤 (화면 밖이거나 시트에 가려졌을 때) */
  stagePaused?: boolean
}

export function OutfitEditor({ members, onChange, stickyTop, stageHeight = 230, stageMounted = true, stagePaused = false }: Props) {
  const [selectedId, setSelectedId] = useState<string | undefined>(members[0]?.id)
  const sel = members.find((m) => m.id === selectedId) ?? members[0]
  const stageMembers = useMemo(
    () => members.map((m, i) => ({ id: m.id, outfit: m.outfit, name: memberName(m, i), gender: m.gender })),
    [members],
  )
  if (!sel) return null
  const idx = members.indexOf(sel)
  const name = memberName(sel, idx)
  const o = sel.outfit
  const setOutfit = (p: Partial<Outfit>) =>
    onChange(members.map((m) => (m.id === sel.id ? { ...m, outfit: { ...m.outfit, ...p } } : m)))

  return (
    <div className={s.stack}>
      <div
        className={cx(s.stageWrap, stickyTop !== undefined && s.stageSticky)}
        style={stickyTop !== undefined ? ({ '--stage-top': stickyTop } as CSSProperties) : undefined}
      >
        {stageMounted ? (
          <AvatarStage members={stageMembers} selectedId={sel.id} onSelect={setSelectedId} height={stageHeight} paused={stagePaused} />
        ) : (
          <div className={cx(s.stage, 'snowdots')} style={{ height: stageHeight }} aria-hidden />
        )}
      </div>
      <p className={s.hint}>
        {members.length > 1
          ? '아바타를 누르거나 아래에서 이름을 골라 멤버마다 꾸며요. 옆으로 밀면 빙글 돌아가요.'
          : '오늘 입은 옷과 비슷하게 골라주세요. 옆으로 밀면 빙글 돌아가요.'}
      </p>

      {members.length > 1 && (
        <div className={s.memberPills} role="group" aria-label="꾸밀 멤버 고르기">
          {members.map((m, i) => (
            <button
              key={m.id}
              type="button"
              className={s.memberPill}
              aria-pressed={m.id === sel.id}
              onClick={() => setSelectedId(m.id)}
            >
              <span className={s.memberDot} style={{ '--c': m.outfit.topColor } as CSSProperties} aria-hidden />
              {memberName(m, i)}
            </button>
          ))}
        </div>
      )}

      <div className={s.optRow}>
        <p className={s.label}>
          {name}의 상의 <span className={s.optValue}>{o.top}</span>
        </p>
        <div className={s.chips}>
          {TOP_TYPES.map((t) => (
            <Chip key={t} selected={o.top === t} onClick={() => setOutfit({ top: t })}>
              {t}
            </Chip>
          ))}
        </div>
      </div>

      <div className={s.optRow}>
        <p className={s.label}>
          상의 색 <span className={s.optValue}>{outfitColorName(o.topColor)}</span>
        </p>
        <div className={s.swatches}>
          {OUTFIT_COLORS.map((c) => (
            <Swatch
              key={c.hex}
              color={c.hex}
              label={`상의 ${c.name}`}
              selected={o.topColor.toLowerCase() === c.hex.toLowerCase()}
              onClick={() => setOutfit({ topColor: c.hex })}
            />
          ))}
        </div>
      </div>

      <div className={s.optRow}>
        <p className={s.label}>
          소품 <span className={s.optValue}>{o.acc}</span>
        </p>
        <div className={s.chips}>
          {ACCESSORIES.map((a) => (
            <Chip key={a} selected={o.acc === a} onClick={() => setOutfit({ acc: a })}>
              {a}
            </Chip>
          ))}
        </div>
      </div>

      {o.acc !== '없음' && (
        <div className={s.optRow}>
          <p className={s.label}>
            {o.acc} 색 <span className={s.optValue}>{outfitColorName(o.accColor)}</span>
          </p>
          <div className={s.swatches}>
            {OUTFIT_COLORS.map((c) => (
              <Swatch
                key={c.hex}
                color={c.hex}
                label={`${o.acc} ${c.name}`}
                selected={o.accColor.toLowerCase() === c.hex.toLowerCase()}
                onClick={() => setOutfit({ accColor: c.hex })}
              />
            ))}
          </div>
        </div>
      )}

      <div className={s.optPair}>
        <div className={s.optRow}>
          <p className={s.label}>
            피부색 <span className={s.optValue}>{skinName(o.skin)}</span>
          </p>
          <div className={s.swatches}>
            {SKIN_TONES.map((c) => (
              <Swatch key={c} color={c} label={`피부색 ${skinName(c)}`} selected={o.skin === c} onClick={() => setOutfit({ skin: c })} />
            ))}
          </div>
        </div>
        <div className={s.optRow}>
          <p className={s.label}>
            머리색 <span className={s.optValue}>{hairName(o.hair)}</span>
          </p>
          <div className={s.swatches}>
            {HAIR_COLORS.map((c) => (
              <Swatch key={c} color={c} label={`머리색 ${hairName(c)}`} selected={o.hair === c} onClick={() => setOutfit({ hair: c })} />
            ))}
          </div>
        </div>
      </div>

      <Button variant="ghost" className={s.shuffle} icon={<Shuffle />} onClick={() => setOutfit(shuffleLook(o))}>
        {name} 옷 아무거나 입혀보기
      </Button>
    </div>
  )
}
