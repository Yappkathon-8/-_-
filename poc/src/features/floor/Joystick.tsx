// 화면 조이스틱 — 크랜베리 받침에 털방울 손잡이. 터치·마우스 모두 포인터 이벤트로 받는다 (성빈 S11).
// 2차 수정사항(사용자): 한 손가락으로 조이스틱을 잡은 채 다른 손가락으로 화면을 돌리고 확대할 수 있어야 한다.
// → 조이스틱은 처음 닿은 손가락(pointerId) 하나만 붙잡고(pointer capture), 그 손가락의 이벤트는 위로 올려보내지 않는다.
//   OrbitControls 는 화면에 손가락이 닿아 있는 동안 document 에서 pointermove·pointerup 을 듣는다. 조이스틱 손가락의
//   이벤트가 document 까지 올라가면 카메라가 그 손가락 위치로 튀고, 조이스틱에서 손을 떼는 순간 회전이 끊긴다.
//   preventDefault 는 쓰지 않는다 — 스크롤·확대 막기는 CSS touch-action 이 맡는다.

import { useEffect, useRef, useState, type MutableRefObject, type PointerEvent } from 'react'
import type { WalkInput } from './FloorScene'
import s from './floor.module.css'

/** 손잡이가 움직일 수 있는 반지름(px) — floor.module.css 의 .stick 크기와 맞춘다 */
const R = 34

type P = PointerEvent<HTMLDivElement>

export function Joystick({ input, onStart }: { input: MutableRefObject<WalkInput>; onStart?: () => void }) {
  const base = useRef<HTMLDivElement>(null)
  const active = useRef<number | null>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })

  // 잡은 채로 사라지면(화면 전환 등) 계속 걷지 않게 입력을 비운다
  useEffect(
    () => () => {
      input.current.x = 0
      input.current.y = 0
    },
    [input],
  )

  /** 조이스틱 위의 터치는 카메라로 올려보내지 않는다. 마우스는 우리가 잡은 포인터일 때만 막는다
   *  (화면을 끌던 마우스가 조이스틱 위를 지나가도 회전이 끊기지 않게). */
  const keep = (e: P) => {
    if (e.pointerType !== 'mouse' || active.current === e.pointerId) e.stopPropagation()
  }

  const move = (e: P) => {
    const el = base.current
    if (!el) return
    const r = el.getBoundingClientRect()
    let dx = e.clientX - (r.left + r.width / 2)
    let dy = e.clientY - (r.top + r.height / 2)
    const len = Math.hypot(dx, dy)
    if (len > R) {
      dx = (dx / len) * R
      dy = (dy / len) * R
    }
    setKnob({ x: dx, y: dy })
    input.current.x = dx / R
    input.current.y = -dy / R
  }

  const end = (e: P) => {
    keep(e)
    if (active.current !== e.pointerId) return
    active.current = null
    const el = e.currentTarget
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
    setKnob({ x: 0, y: 0 })
    input.current.x = 0
    input.current.y = 0
  }

  return (
    <div
      ref={base}
      className={s.stick}
      role="application"
      aria-label="조이스틱. 끌어서 내 아바타를 움직여요"
      onPointerDown={(e) => {
        // 이미 다른 손가락이 잡고 있으면 그 손가락을 그대로 둔다
        if (active.current === null && (e.pointerType !== 'mouse' || e.button === 0)) {
          active.current = e.pointerId
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            // 이미 끝난 포인터 — 캡처 없이도 이동은 받는다
          }
          keep(e)
          onStart?.()
          move(e)
          return
        }
        keep(e)
      }}
      onPointerMove={(e) => {
        keep(e)
        if (active.current === e.pointerId) move(e)
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span className={s.stickRing} aria-hidden />
      <span className={s.knob} style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} aria-hidden />
    </div>
  )
}
