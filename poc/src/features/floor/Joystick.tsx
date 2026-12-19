// 화면 조이스틱 — 크랜베리 받침에 털방울 손잡이. 터치·마우스 모두 포인터 이벤트로 받는다 (성빈 S11).

import { useRef, useState, type MutableRefObject, type PointerEvent } from 'react'
import type { WalkInput } from './FloorScene'
import s from './floor.module.css'

/** 손잡이가 움직일 수 있는 반지름(px) — floor.module.css 의 .stick 크기와 맞춘다 */
const R = 34

export function Joystick({ input, onStart }: { input: MutableRefObject<WalkInput>; onStart?: () => void }) {
  const base = useRef<HTMLDivElement>(null)
  const active = useRef<number | null>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })

  const move = (e: PointerEvent<HTMLDivElement>) => {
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
  const end = () => {
    active.current = null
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
        active.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        onStart?.()
        move(e)
      }}
      onPointerMove={(e) => {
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
