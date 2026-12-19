// 트리 오너먼트 고르기 (대현 H3: 트리에 자기 어필하는 트리 꾸미기).
// 솔가지 가랜드에 매달린 미리보기 + 모양 6종 + 색. 바꿀 때마다 한 번 살랑 흔들린다.

import { ORNAMENT_COLORS, ORNAMENT_SHAPES } from '../../../data/catalog'
import type { OrnamentDraft } from '../draft'
import { Swatch } from './Chips'
import { ornamentColorName, ornamentShapeLabel } from './colors'
import s from './editors.module.css'
import { OrnamentArt } from './OrnamentArt'

export function OrnamentPicker({ value, onChange, tableNo }: { value: OrnamentDraft; onChange: (o: OrnamentDraft) => void; tableNo: number }) {
  const colorName = ornamentColorName(value.color)
  const shapeName = ornamentShapeLabel(value.shape)
  return (
    <div className={s.stack}>
      <div className={s.ornStage}>
        <span className={s.bough} aria-hidden />
        <div key={`${value.shape}${value.color}`} className={s.hang}>
          <OrnamentArt shape={value.shape} color={value.color} tableNo={tableNo} size={168} title={`${colorName} ${shapeName} 오너먼트, ${tableNo}번 태그`} />
        </div>
        <p className={s.ornCaption}>
          <b>
            {colorName} {shapeName}
          </b>
          에 {tableNo}번 태그를 달아 트리에 걸어요
        </p>
      </div>

      <div className={s.optRow}>
        <p className={s.label}>모양</p>
        <div className={s.shapeGrid}>
          {ORNAMENT_SHAPES.map((o) => (
            <button
              key={o.shape}
              type="button"
              className={s.shapeBtn}
              aria-pressed={value.shape === o.shape}
              onClick={() => onChange({ ...value, shape: o.shape })}
            >
              <OrnamentArt shape={o.shape} color={value.color} size={50} face={false} />
              <span>{o.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={s.optRow}>
        <p className={s.label}>
          색 <span className={s.optValue}>{colorName}</span>
        </p>
        <div className={s.swatches}>
          {ORNAMENT_COLORS.map((c) => (
            <Swatch
              key={c}
              color={c}
              label={`오너먼트 ${ornamentColorName(c)}`}
              selected={value.color.toUpperCase() === c.toUpperCase()}
              onClick={() => onChange({ ...value, color: c })}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
