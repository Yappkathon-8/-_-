// 트리 무대 — 포근한 방 안의 3D 크리스마스 트리 (성빈 S5: three.js, 돌려보기 / 대현 H9: 예쁘게).
// 트리 화면(/s/:storeId/tree)과 매장 TV 화면(/screen/:storeId)이 같이 쓴다.
//
//   <TreeStage ornaments={...} notes={...} slots={store.tables.length} onOrnament={id => ...} />
//
// - 오너먼트 = 테이블 어필 (테이블 번호마다 자리가 정해져 있어 다른 테이블이 들어와도 자리가 바뀌지 않는다)
// - 쪽지 = 공개 쪽지 꼬리표 (최근 16장)
// - interactive 면 손가락으로 돌리고(OrbitControls) 누를 수 있다. 아니면 천천히 저절로 돈다(매장 TV).

import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import * as THREE from 'three'
import type { NotePaper, OrnamentShape } from '../domain/types'
import { ChristmasTree, pointOnTree, treeSlots } from './ChristmasTree'
import { Snow } from './Snow'
import { haloTexture, hash01, useReducedMotion } from './TreeKit'
import { TreeNoteTag, TreeOrnament } from './TreeOrnaments'
import { TreeRoom } from './TreeRoom'
import css from './TreeStage.module.css'

export interface StageOrnament {
  id: string
  tableNo: number
  shape: OrnamentShape
  color: string
  mine?: boolean
  /** 걸린 시각 — 무대가 열린 뒤에 걸린 것만 톡 튀어나온다 */
  at: number
}

export interface StageNote {
  id: string
  paper: NotePaper
  /** 0 ~ 15 */
  slot: number
  at: number
}

export interface TreeStageProps {
  ornaments: StageOrnament[]
  notes: StageNote[]
  /** 오너먼트 자리 수 (= 매장 테이블 수) */
  slots: number
  mood?: 'day' | 'night'
  /** 빛 번짐 후처리 (어두운 매장 TV) */
  bloom?: boolean
  /** 손가락으로 돌리고 누르기. 끄면 천천히 저절로 돈다. */
  interactive?: boolean
  /** 별이 두근두근 (AI 산타를 한 번도 안 열었을 때) */
  starHint?: boolean
  /** 별 옆 안내 말풍선 */
  hintStar?: string
  /** 트리 위 안내 말풍선 */
  hintTree?: string
  /** 값이 바뀔 때마다 별 주변에 반짝이가 터진다 (합석 축하) */
  celebrate?: number
  /** 시트가 열려 있으면 렌더를 멈춰 배터리를 아낀다 (첫 화면은 한 번 그려 둔다) */
  paused?: boolean
  /** 눈송이 수 */
  snow?: number
  /** 저절로 도는 속도 (라디안/초) */
  spin?: number
  /** 카메라 거리 (작을수록 트리가 크게 보인다) */
  distance?: number
  /** 카메라를 위로 올려 트리를 화면 아래쪽에 둔다 (위에 글자가 겹칠 때) */
  lift?: number
  /** 오너먼트 번호표 보이기 */
  labels?: boolean
  onOrnament?: (id: string) => void
  onNote?: (id: string) => void
  onTree?: () => void
  onStar?: () => void
}

/** 트리 높이 (오너먼트 크기의 기준) */
const H = 4
const TARGET: [number, number, number] = [0, 1.95, 0]
export const NOTE_SLOTS = 16

// ───────────────────────── 카메라 ─────────────────────────

/** 처음 한 번, 화면 비율에 맞춰 트리가 꽉 차게 카메라 거리를 정한다 (세로로 긴 폰은 조금 뒤로). */
function CameraRig({ base, lift = 0 }: { base: number; lift?: number }) {
  const camera = useThree((s) => s.camera)
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  const done = useRef(false)
  useLayoutEffect(() => {
    if (done.current || !width || !height) return
    done.current = true
    const aspect = width / height
    const d = base * (aspect < 0.75 ? Math.min(1.36, (0.75 / aspect) * 0.92 + 0.08) : 1)
    camera.position.set(0, TARGET[1] + lift + d * 0.17, d * 0.985)
    camera.lookAt(TARGET[0], TARGET[1] + lift, TARGET[2])
  }, [camera, width, height, base, lift])
  return null
}

/** 손으로 돌리기 — 끌면 자동 회전이 멈추고, 손을 떼고 잠시 뒤 다시 돈다. 확대는 조금만, 이동은 막는다. */
function Controls({ still, speed, lift = 0 }: { still: boolean; speed: number; lift?: number }) {
  const ref = useRef<ComponentRef<typeof OrbitControls>>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (ref.current) ref.current.autoRotate = !still
    return () => window.clearTimeout(timer.current)
  }, [still])
  return (
    <OrbitControls
      ref={ref}
      makeDefault
      target={[TARGET[0], TARGET[1] + lift, TARGET[2]]}
      enablePan={false}
      minDistance={5}
      maxDistance={10.8}
      minPolarAngle={0.95}
      maxPolarAngle={1.5}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      zoomSpeed={0.6}
      autoRotateSpeed={speed}
      onStart={() => {
        window.clearTimeout(timer.current)
        if (ref.current) ref.current.autoRotate = false
      }}
      onEnd={() => {
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
          if (ref.current) ref.current.autoRotate = !still
        }, 2600)
      }}
    />
  )
}

/** 매장 TV — 사람 손 없이 천천히 한 바퀴씩 */
function Turntable({ speed, still, lift = 0 }: { speed: number; still: boolean; lift?: number }) {
  const angle = useRef<number | null>(null)
  useFrame((state, dt) => {
    const cam = state.camera
    const dx = cam.position.x - TARGET[0]
    const dz = cam.position.z - TARGET[2]
    const r = Math.hypot(dx, dz)
    if (angle.current === null) angle.current = Math.atan2(dz, dx)
    if (!still) angle.current += Math.min(dt, 0.05) * speed
    cam.position.x = TARGET[0] + Math.cos(angle.current) * r
    cam.position.z = TARGET[2] + Math.sin(angle.current) * r
    cam.lookAt(TARGET[0], TARGET[1] + lift, TARGET[2])
  })
  return null
}

// ───────────────────────── 조명 ─────────────────────────

function Lights({ night }: { night: boolean }) {
  return (
    <>
      <hemisphereLight args={night ? ['#8a5240', '#241009', 1] : ['#fff1e6', '#e8b9a0', 1.15]} />
      <directionalLight
        position={[3.5, 8, 5]}
        intensity={night ? 0.95 : 2.2}
        color={night ? '#ffc08f' : '#ffe6cf'}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-near={0.5}
        shadow-camera-far={25}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={3}
      />
      {/* 트리 앞 따뜻한 스탠드 불빛 */}
      <pointLight position={[1.8, 2.5, 2.8]} intensity={night ? 22 : 6} color={night ? '#ffb070' : '#ffb98a'} distance={10} decay={2} />
      {night && <pointLight position={[-2.4, 1.4, -1.8]} intensity={9} color="#ff8a5c" distance={9} decay={2} />}
    </>
  )
}

// ───────────────────────── 합석 축하 반짝이 ─────────────────────────

const SPARKS = 72

function Celebration({ at, still }: { at?: number; still: boolean }) {
  const points = useRef<THREE.Points>(null)
  const mat = useRef<THREE.PointsMaterial>(null)
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3))
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  const vel = useMemo(() => {
    const v = new Float32Array(SPARKS * 3)
    for (let i = 0; i < SPARKS; i++) {
      const a = hash01(i * 3.7) * Math.PI * 2
      const up = 0.4 + hash01(i * 5.1) * 1.6
      const sp = 0.8 + hash01(i * 7.9) * 1.4
      v[i * 3] = Math.cos(a) * sp
      v[i * 3 + 1] = up
      v[i * 3 + 2] = Math.sin(a) * sp
    }
    return v
  }, [])
  const last = useRef(at)
  const start = useRef(-1)
  useFrame((state) => {
    const p = points.current
    const m = mat.current
    if (!p || !m) return
    if (at !== last.current) {
      last.current = at
      if (at && !still) start.current = state.clock.elapsedTime
    }
    if (start.current < 0) {
      if (p.visible) p.visible = false
      return
    }
    const t = state.clock.elapsedTime - start.current
    if (t > 2.6) {
      start.current = -1
      p.visible = false
      return
    }
    p.visible = true
    const attr = geo.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    const y0 = H * 0.925
    for (let i = 0; i < SPARKS; i++) {
      const k = i * 3
      arr[k] = vel[k] * t
      arr[k + 1] = y0 + vel[k + 1] * t - 0.7 * t * t
      arr[k + 2] = vel[k + 2] * t
    }
    attr.needsUpdate = true
    m.opacity = Math.max(0, 1 - t / 2.6)
  })
  return (
    <points ref={points} geometry={geo} visible={false} frustumCulled={false}>
      <pointsMaterial
        ref={mat}
        map={haloTexture()}
        color="#ffd27a"
        size={0.26}
        sizeAttenuation
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}

// ───────────────────────── 무대 ─────────────────────────

/** 글로벌 색 토큰을 3D 배경·안개 색으로 (팔레트가 바뀌면 무대도 따라간다). three 가 못 읽는 표기면 기본값. */
function tokenColor(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgba?\(.*\)|hsla?\(.*\))$/i.test(v) ? v : fallback
}

export const TreeStage = memo(function TreeStage({
  ornaments,
  notes,
  slots,
  mood = 'day',
  bloom = false,
  interactive = true,
  starHint,
  hintStar,
  hintTree,
  celebrate,
  paused = false,
  snow = 240,
  spin,
  onOrnament,
  onNote,
  onTree,
  onStar,
  distance,
  lift,
  labels = true,
}: TreeStageProps) {
  const still = useReducedMotion()
  const night = mood === 'night'
  const [openedAt] = useState(() => Date.now())
  const [dayBg] = useState(() => tokenColor('--wool-2', '#f6d6c8'))
  const sky = night ? '#1e0f08' : dayBg

  // 테이블 번호 → 오너먼트 자리 (몸통이 표면에서 살짝 떨어지게)
  const ornamentSlots = useMemo(
    () => treeSlots(Math.max(1, slots), H, 0.03, 0.97).map((s) => ({ angle: s.angle, pos: pointOnTree(s.u, s.angle, H, 0.13) })),
    [slots],
  )
  // 쪽지 자리 — 오너먼트 나선과 엇갈리게 돌려 둔다
  const noteSlots = useMemo(
    () =>
      treeSlots(NOTE_SLOTS, H, 0.06, 0.94).map((s) => {
        const angle = s.angle + 1.95
        return { angle, pos: pointOnTree(s.u, angle, H, 0.05) }
      }),
    [],
  )

  const treeClick = useCallback(() => onTree?.(), [onTree])
  const canTouch = interactive

  return (
    <div className={css.root}>
      <Canvas
        dpr={[1, 2]}
        shadows="percentage"
        frameloop={paused ? 'demand' : 'always'}
        camera={{ position: [0, 3.4, 8.6], fov: night ? 36 : 40, near: 0.1, far: 70 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          if (!bloom) {
            // 크랜베리·솔잎 색이 바래지 않게 중립 톤매핑
            gl.toneMapping = THREE.NeutralToneMapping
            gl.toneMappingExposure = 1.02
          }
        }}
      >
        <color attach="background" args={[sky]} />
        <fog attach="fog" args={[sky, 12, 34]} />
        <CameraRig base={distance ?? (night ? 9.6 : 8.2)} lift={lift} />
        <Lights night={night} />
        <TreeRoom mood={mood} />

        <ChristmasTree
          height={H}
          starHint={starHint}
          glow={night ? 1.7 : 1}
          onStarClick={canTouch && onStar ? onStar : undefined}
          onTreeClick={canTouch && onTree ? treeClick : undefined}
        >
          {ornaments.map((o) => {
            const slot = ornamentSlots[(((o.tableNo - 1) % ornamentSlots.length) + ornamentSlots.length) % ornamentSlots.length]
            return (
              <TreeOrnament
                key={o.id}
                shape={o.shape}
                color={o.color}
                position={slot.pos}
                angle={slot.angle}
                tableNo={o.tableNo}
                mine={o.mine}
                appear={o.at > openedAt}
                still={still}
                showLabel={labels}
                onSelect={canTouch && onOrnament ? () => onOrnament(o.id) : undefined}
              />
            )
          })}
          {notes.map((n) => {
            const slot = noteSlots[n.slot % NOTE_SLOTS]
            return (
              <TreeNoteTag
                key={n.id}
                paper={n.paper}
                position={slot.pos}
                angle={slot.angle}
                seed={n.slot * 2.3 + 0.7}
                appear={n.at > openedAt}
                still={still}
                onSelect={canTouch && onNote ? () => onNote(n.id) : undefined}
              />
            )
          })}
          {hintStar && (
            <Html position={[0, H * 0.925, 0]} zIndexRange={[25, 0]} pointerEvents="none">
              <span className={`${css.bubble} ${css.bubbleStar}`}>{hintStar}</span>
            </Html>
          )}
          {hintTree && (
            <Html position={[0, H * 0.3, 0]} zIndexRange={[25, 0]} pointerEvents="none">
              <span className={`${css.bubble} ${css.bubbleTree}`}>{hintTree}</span>
            </Html>
          )}
        </ChristmasTree>

        <Celebration at={celebrate} still={still} />
        <Snow count={snow} area={[11, 7.6, 11]} size={0.065} opacity={night ? 0.95 : 0.9} />

        {canTouch ? <Controls still={still} speed={spin ?? 0.7} lift={lift} /> : <Turntable speed={spin ?? 0.12} still={still} lift={lift} />}

        {bloom && (
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.78} luminanceSmoothing={0.3} radius={0.72} />
            <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  )
})
