// 멤버 아바타 3D 미리보기 (성빈 S9: 착장 아바타를 3D 로 렌더링, 결정 2: 멤버마다 아바타).
// 따뜻한 조명 아래 털 러그 위에 멤버들이 나란히 선다. 좌우로 밀거나 버튼을 누르면 돌아가고,
// onSelect 를 주면 아바타를 눌러 그 멤버를 고를 수 있다.

import { Html } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as THREE from 'three'
import { cx } from '../../../components/ui'
import type { Outfit } from '../../../domain/types'
import { Avatar3D } from '../../../three/Avatar3D'
import s from './editors.module.css'

export interface StageMember {
  id: string
  outfit: Outfit
  name: string
}

interface Spin {
  target: number
  value: number
  dragging: boolean
  lastX: number
  moved: number
}

const SPACING = 1.0
const TURN = 0.75

function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

interface Props {
  members: StageMember[]
  selectedId?: string
  onSelect?: (id: string) => void
  height?: number
  labels?: boolean
  className?: string
  /** 시트에 가려 안 보일 때 렌더 루프를 멈춘다 (화면에 3D 캔버스가 둘 겹칠 때 폰 발열 줄이기) */
  paused?: boolean
}

export const AvatarStage = memo(function AvatarStage({ members, selectedId, onSelect, height = 240, labels = true, className, paused = false }: Props) {
  const spin = useRef<Spin>({ target: 0, value: 0, dragging: false, lastX: 0, moved: 0 })
  const reduced = useReducedMotion()
  const n = members.length
  const end = () => {
    spin.current.dragging = false
  }
  const describe = members.map((m) => `${m.name} ${m.outfit.top}`).join(', ')

  return (
    <div
      className={cx(s.stage, 'snowdots', className)}
      style={{ height }}
      onPointerDown={(e) => {
        const st = spin.current
        st.dragging = true
        st.lastX = e.clientX
        st.moved = 0
      }}
      onPointerMove={(e) => {
        const st = spin.current
        if (!st.dragging) return
        const dx = e.clientX - st.lastX
        st.lastX = e.clientX
        st.moved += Math.abs(dx)
        st.target += dx * 0.014
      }}
      onPointerUp={end}
      onPointerLeave={end}
      onPointerCancel={end}
    >
      <Canvas
        dpr={[1, 2]}
        shadows
        flat
        frameloop={paused ? 'never' : 'always'}
        camera={{ fov: 30, near: 0.1, far: 60, position: [0, 1.45, 6] }}
        role="img"
        aria-label={`아바타 미리보기: ${describe}`}
      >
        <StageLights />
        <FitCamera count={n} />
        <SpinDriver spin={spin} sway={!reduced} />
        {members.map((m, i) => {
          const pick = onSelect
            ? {
                onClick: (e: ThreeEvent<MouseEvent>) => {
                  if (e.delta > 6 || spin.current.moved > 6) return
                  e.stopPropagation()
                  onSelect(m.id)
                },
              }
            : {}
          return (
            <group key={m.id} position={[(i - (n - 1) / 2) * SPACING, 0, 0]}>
              <Spinner spin={spin}>
                <group {...pick}>
                  <Avatar3D outfit={m.outfit} highlight={m.id === selectedId} idle={!reduced} />
                </group>
              </Spinner>
              {labels && (
                <Html position={[0, -0.02, 0.45]} center zIndexRange={[4, 0]} pointerEvents="none">
                  <span className={cx(s.stageName, m.id === selectedId && s.stageNameOn)}>{m.name}</span>
                </Html>
              )}
            </group>
          )
        })}
        <Rug halfWidth={((n - 1) * SPACING) / 2} />
      </Canvas>
      <div className={s.stageBtns}>
        <button
          type="button"
          className={s.stageBtn}
          aria-label="아바타를 왼쪽으로 돌리기"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => (spin.current.target -= TURN)}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          className={s.stageBtn}
          aria-label="아바타를 오른쪽으로 돌리기"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => (spin.current.target += TURN)}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  )
})

/** 손으로 돌린 각도를 부드럽게 따라가고, 가만히 두면 살짝 흔들린다. useFrame 안에서는 새 객체를 만들지 않는다. */
function SpinDriver({ spin, sway }: { spin: RefObject<Spin>; sway: boolean }) {
  useFrame((state, dt) => {
    const st = spin.current
    const wobble = sway && !st.dragging ? Math.sin(state.clock.elapsedTime * 0.8) * 0.14 : 0
    st.value += (st.target + wobble - st.value) * Math.min(1, dt * 6)
  })
  return null
}

function Spinner({ spin, children }: { spin: RefObject<Spin>; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (ref.current) ref.current.rotation.y = spin.current.value
  })
  return <group ref={ref}>{children}</group>
}

/** 멤버 수와 캔버스 비율에 맞춰 모두 한 화면에 들어오게 카메라를 물린다. */
function FitCamera({ count }: { count: number }) {
  const camera = useThree((st) => st.camera)
  const width = useThree((st) => st.size.width)
  const height = useThree((st) => st.size.height)
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    const aspect = width / Math.max(1, height)
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const needW = (Math.max(1, count) - 1) * SPACING + 1.3
    const needH = 2.25
    const d = Math.max(needW / (2 * t * aspect), needH / (2 * t), 3.4)
    camera.position.set(0, 1.4, d)
    camera.lookAt(0, 0.78, 0)
    camera.updateProjectionMatrix()
  }, [camera, width, height, count])
  return null
}

function StageLights() {
  return (
    <>
      <ambientLight intensity={0.9} color="#fff1e8" />
      <hemisphereLight args={['#fff7ef', '#f2c6b6', 0.6]} />
      <directionalLight
        position={[2.4, 4.5, 3.4]}
        intensity={1.7}
        color="#ffe3c8"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <pointLight position={[-2.8, 1.9, 1.8]} intensity={3} distance={0} decay={1.4} color="#ffb48c" />
    </>
  )
}

/** 로지 울 러그 — 그림자를 받는 바닥 */
function Rug({ halfWidth }: { halfWidth: number }) {
  const rx = halfWidth + 0.75
  return (
    <group rotation-x={-Math.PI / 2}>
      <mesh scale={[rx, 0.95, 1]} receiveShadow>
        <circleGeometry args={[1, 64]} />
        <meshStandardMaterial color="#f9e1d6" roughness={1} />
      </mesh>
      <mesh position={[0, 0, 0.002]} scale={[rx, 0.95, 1]}>
        <ringGeometry args={[0.86, 0.9, 64]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
      </mesh>
    </group>
  )
}
