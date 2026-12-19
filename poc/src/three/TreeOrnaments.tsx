// 트리에 거는 것들 — 테이블 어필 오너먼트(대현 H3·H4, 시우 W5)와 공개 쪽지 꼬리표(초안 D2, 성빈 S6).
// <ChristmasTree> 의 children 으로 넣는다. position 은 몸통 가운데, 실은 그 위로 올라가 가지에 걸린다.

import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { NotePaper, OrnamentShape } from '../domain/types'
import { candyTexture, easeOutBack, haloTexture, heartShape, roundedStarShape, scribbleTexture, smoothed } from './TreeKit'
import css from './TreeStage.module.css'

const PAPER: Record<NotePaper, string> = {
  kraft: '#e2bf94',
  snow: '#ffffff',
  berry: '#d63447',
  pine: '#2e7a57',
}

// ───────────────────────── 공유 지오메트리 (높이 4 트리 기준 크기) ─────────────────────────

interface OrnGeos {
  ball: THREE.BufferGeometry
  band: THREE.BufferGeometry
  cap: THREE.BufferGeometry
  loop: THREE.BufferGeometry
  star: THREE.BufferGeometry
  heart: THREE.BufferGeometry
  bell: THREE.BufferGeometry
  clapper: THREE.BufferGeometry
  candy: THREE.BufferGeometry
  box: THREE.BufferGeometry
  bow: THREE.BufferGeometry
  knot: THREE.BufferGeometry
  hit: THREE.BufferGeometry
  string: THREE.BufferGeometry
  paper: THREE.BufferGeometry
  decal: THREE.BufferGeometry
  hole: THREE.BufferGeometry
  noteHit: THREE.BufferGeometry
}

let cache: OrnGeos | undefined

function geos(): OrnGeos {
  if (cache) return cache
  const star = new THREE.ExtrudeGeometry(roundedStarShape(0.12, 0.063, 0.3), {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 5,
    curveSegments: 8,
  }).center()
  const heart = new THREE.ExtrudeGeometry(heartShape(0.22), {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 5,
    curveSegments: 10,
  }).center()
  const bellPts = (
    [
      [0, 0.01],
      [0.095, 0],
      [0.106, 0.018],
      [0.086, 0.06],
      [0.07, 0.11],
      [0.064, 0.15],
      [0.045, 0.185],
      [0, 0.196],
    ] as const
  ).map(([x, y]) => new THREE.Vector2(x, y - 0.1))
  const candyPts = [new THREE.Vector3(0, -0.13, 0), new THREE.Vector3(0, -0.04, 0), new THREE.Vector3(0, 0.04, 0)]
  for (let i = 1; i <= 8; i++) {
    const a = Math.PI - (i / 8) * Math.PI
    candyPts.push(new THREE.Vector3(0.046 + Math.cos(a) * 0.046, 0.04 + Math.sin(a) * 0.046, 0))
  }
  candyPts.push(new THREE.Vector3(0.092, -0.005, 0))
  const candy = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(candyPts), 72, 0.021, 12, false)
  candy.translate(-0.046, 0, 0)
  cache = {
    ball: new THREE.SphereGeometry(0.11, 32, 24),
    band: new THREE.TorusGeometry(0.111, 0.011, 8, 48),
    cap: new THREE.CylinderGeometry(0.03, 0.034, 0.035, 18),
    loop: new THREE.TorusGeometry(0.016, 0.005, 6, 18),
    star: smoothed(star),
    heart: smoothed(heart),
    bell: smoothed(new THREE.LatheGeometry(bellPts, 32)),
    clapper: new THREE.SphereGeometry(0.024, 12, 10),
    candy,
    box: new RoundedBoxGeometry(1, 1, 1, 2, 0.14),
    bow: new THREE.TorusGeometry(1, 0.34, 8, 18),
    knot: new THREE.SphereGeometry(1, 12, 10),
    hit: new THREE.SphereGeometry(0.19, 10, 8),
    string: new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5),
    paper: new RoundedBoxGeometry(0.15, 0.19, 0.014, 2, 0.02),
    decal: new THREE.PlaneGeometry(0.13, 0.165),
    hole: new THREE.TorusGeometry(0.011, 0.004, 6, 14),
    noteHit: new THREE.BoxGeometry(0.22, 0.28, 0.08),
  }
  return cache
}

// ───────────────────────── 공통 동작 ─────────────────────────

const _cam = new THREE.Vector3()

/** 실 길이 (몸통 가운데 → 가지) */
const HOOK = 0.2

interface HangState {
  born: number
  hover: boolean
  /** 눌림 시작 시각 (-1 이면 없음) */
  squish: number
  /** 다음 프레임에 눌림을 시작하라는 표시 (이벤트에는 r3f 시계가 없어서) */
  poke: boolean
  facing: boolean
}

/** 흔들림·등장·눌림·뒤편 라벨 숨김을 한 번에. 매 프레임 객체를 새로 만들지 않는다. */
function useHanging(opts: {
  root: RefObject<THREE.Group | null>
  swing: RefObject<THREE.Group | null>
  body: RefObject<THREE.Group | null>
  label?: RefObject<HTMLElement | null>
  seed: number
  appear: boolean
  still: boolean
  boost: number
  bob: boolean
}) {
  const st = useRef<HangState>({ born: -1, hover: false, squish: -1, poke: false, facing: true })
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const s = st.current
    if (s.born < 0) s.born = t
    if (s.poke) {
      s.poke = false
      s.squish = t
    }
    const swing = opts.swing.current
    if (swing) swing.rotation.z = opts.still ? 0 : Math.sin(t * 1.25 + opts.seed) * 0.07
    const body = opts.body.current
    if (body) {
      let k = opts.boost * (s.hover ? 1.12 : 1)
      if (opts.appear && !opts.still) k *= easeOutBack(Math.min(1, (t - s.born) / 0.75))
      let sx = 1
      let sy = 1
      if (s.squish >= 0) {
        const q = (t - s.squish) / 0.42
        if (q >= 1 || opts.still) s.squish = -1
        else {
          const w = Math.sin(q * Math.PI) * (1 - q)
          sx = 1 + 0.22 * w
          sy = 1 - 0.18 * w
        }
      }
      body.scale.set(k * sx, k * sy, k * sx)
      body.position.y = -HOOK + (opts.bob && !opts.still ? Math.sin(t * 2.2 + opts.seed) * 0.018 : 0)
    }
    // 트리 뒤편으로 돌아간 라벨은 숨긴다 (겹쳐 보이지 않게)
    const root = opts.root.current
    const el = opts.label?.current
    if (root && root.parent && el) {
      _cam.copy(state.camera.position)
      root.parent.worldToLocal(_cam)
      const px = root.position.x
      const pz = root.position.z
      const dot = (px * _cam.x + pz * _cam.z) / (Math.hypot(px, pz) * Math.hypot(_cam.x, _cam.z) || 1)
      const vis = dot > -0.08
      if (vis !== s.facing) {
        s.facing = vis
        el.dataset.hidden = vis ? 'false' : 'true'
        if (el instanceof HTMLButtonElement) el.tabIndex = vis ? 0 : -1
        el.setAttribute('aria-hidden', vis ? 'false' : 'true')
      }
    }
  })
  return st
}

function pointerHandlers(st: RefObject<HangState>, onSelect?: () => void) {
  if (!onSelect) return {}
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      if (e.delta > 8) return // 돌리려고 끈 것은 누른 것이 아니다
      st.current.poke = true
      onSelect()
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      st.current.hover = true
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      st.current.hover = false
      document.body.style.cursor = ''
    },
  }
}

// ───────────────────────── 오너먼트 ─────────────────────────

const WHITE = '#fff6ee'
const isWhite = (c: string) => c.toLowerCase() === '#ffffff'

function OrnamentBody({ shape, color }: { shape: OrnamentShape; color: string }) {
  const g = geos()
  const glossy = <meshPhysicalMaterial color={color} roughness={0.38} clearcoat={0.7} clearcoatRoughness={0.22} sheen={0.4} sheenColor="#ffffff" />
  const felt = <meshPhysicalMaterial color={color} roughness={0.78} sheen={1} sheenRoughness={0.45} sheenColor="#ffffff" />
  const trim = isWhite(color) ? '#d63447' : WHITE
  const gold = <meshStandardMaterial color="#e7b54f" metalness={0.6} roughness={0.32} />
  switch (shape) {
    case 'ball':
      return (
        <group>
          <mesh geometry={g.ball} castShadow>
            {glossy}
          </mesh>
          <mesh geometry={g.band} rotation={[Math.PI / 2, 0, 0]}>
            <meshPhysicalMaterial color={trim} roughness={0.9} sheen={1} sheenColor="#ffffff" />
          </mesh>
          <mesh geometry={g.cap} position={[0, 0.112, 0]}>
            {gold}
          </mesh>
          <mesh geometry={g.loop} position={[0, 0.138, 0]}>
            {gold}
          </mesh>
        </group>
      )
    case 'star':
      return (
        <mesh geometry={g.star} castShadow>
          {felt}
        </mesh>
      )
    case 'heart':
      return (
        <mesh geometry={g.heart} castShadow>
          {felt}
        </mesh>
      )
    case 'bell':
      return (
        <group>
          <mesh geometry={g.bell} castShadow>
            {glossy}
          </mesh>
          <mesh geometry={g.clapper} position={[0, -0.1, 0]}>
            {gold}
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} geometry={g.bow} scale={0.028} position={[side * 0.03, 0.11, 0.01]} rotation={[0, 0, side * 0.5]}>
              <meshPhysicalMaterial color={color.toLowerCase() === '#d63447' ? '#2e7a57' : '#d63447'} roughness={0.6} sheen={0.8} sheenColor="#ffffff" />
            </mesh>
          ))}
        </group>
      )
    case 'gift':
      return (
        <group>
          <mesh geometry={g.box} scale={0.17} castShadow>
            {felt}
          </mesh>
          <mesh geometry={g.box} scale={[0.176, 0.176, 0.035]}>
            <meshPhysicalMaterial color={trim} roughness={0.6} sheen={0.8} sheenColor="#ffffff" />
          </mesh>
          <mesh geometry={g.box} scale={[0.035, 0.176, 0.176]}>
            <meshPhysicalMaterial color={trim} roughness={0.6} sheen={0.8} sheenColor="#ffffff" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} geometry={g.bow} scale={0.03} position={[side * 0.028, 0.112, 0]} rotation={[0, 0, side * 0.55]}>
              <meshPhysicalMaterial color={trim} roughness={0.6} sheen={0.8} sheenColor="#ffffff" />
            </mesh>
          ))}
        </group>
      )
    case 'candy':
      return (
        <mesh geometry={g.candy} castShadow>
          <meshPhysicalMaterial map={candyTexture(color)} roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.15} />
        </mesh>
      )
  }
}

export interface TreeOrnamentProps {
  shape: OrnamentShape
  color: string
  /** 몸통 가운데 (트리 기준 좌표) */
  position: [number, number, number]
  /** 트리 둘레 각도 — 앞면이 바깥을 보게 돌린다 */
  angle: number
  /** 트리 높이 4 기준 배율 */
  scale?: number
  /** 테이블 번호 */
  tableNo: number
  /** 우리 테이블이면 반짝이며 살짝 크게 */
  mine?: boolean
  /** 새로 걸린 것이면 톡 튀어나오며 등장 */
  appear?: boolean
  still?: boolean
  /** 번호표 보이기 (메인 미리보기에선 끈다) */
  showLabel?: boolean
  onSelect?: () => void
}

/** 테이블 어필 오너먼트 + 펠트 번호표 */
export function TreeOrnament({ shape, color, position, angle, scale = 1, tableNo, mine, appear = false, still = false, showLabel = true, onSelect }: TreeOrnamentProps) {
  const root = useRef<THREE.Group>(null)
  const swing = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const label = useRef<HTMLButtonElement>(null)
  const seed = tableNo * 1.7
  const st = useHanging({ root, swing, body, label, seed, appear, still, boost: mine ? 1.2 : 1, bob: !!mine })
  const handlers = pointerHandlers(st, onSelect)
  const select = () => {
    st.current.poke = true
    onSelect?.()
  }
  useEffect(() => () => {
    if (st.current.hover) document.body.style.cursor = ''
  }, [st])
  const g = geos()
  return (
    <group ref={root} position={position} rotation={[0, Math.PI / 2 - angle, 0]} scale={scale}>
      <group ref={swing} position={[0, HOOK, 0]}>
        <mesh geometry={g.string} scale={[1, HOOK - 0.1, 1]} position={[0, -(HOOK - 0.1) / 2, 0]}>
          <meshBasicMaterial color="#c9a26b" />
        </mesh>
        <group ref={body} position={[0, -HOOK, 0]}>
          <OrnamentBody shape={shape} color={color} />
          {mine && (
            <sprite scale={[0.62, 0.62, 1]} position={[0, 0, -0.04]}>
              <spriteMaterial map={haloTexture()} color="#ffd27a" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
            </sprite>
          )}
          <mesh geometry={g.hit} visible={false} {...handlers}>
            <meshBasicMaterial />
          </mesh>
        </group>
        {showLabel && <Html position={[0, -HOOK - 0.2, 0.06]} center zIndexRange={[30, 0]}>
          {onSelect ? (
            <button
              ref={label}
              type="button"
              className={`${css.tag} ${mine ? css.tagMine : ''}`}
              data-hidden="false"
              aria-label={mine ? `우리 테이블 ${tableNo}번 오너먼트 보기` : `${tableNo}번 테이블 오너먼트 보기`}
              onClick={select}
            >
              {mine && <span className={css.tagUs}>우리</span>}
              {tableNo}
              <small>번</small>
            </button>
          ) : (
            <span className={`${css.tag} ${mine ? css.tagMine : ''}`} data-hidden="false" aria-hidden>
              {tableNo}
              <small>번</small>
            </span>
          )}
        </Html>}
      </group>
    </group>
  )
}

// ───────────────────────── 쪽지 꼬리표 ─────────────────────────

export interface TreeNoteTagProps {
  paper: NotePaper
  position: [number, number, number]
  angle: number
  scale?: number
  seed: number
  appear?: boolean
  still?: boolean
  onSelect?: () => void
}

/** 가지에 걸린 종이 쪽지 (글은 시트에서 읽는다) */
export function TreeNoteTag({ paper, position, angle, scale = 1, seed, appear = false, still = false, onSelect }: TreeNoteTagProps) {
  const root = useRef<THREE.Group>(null)
  const swing = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const st = useHanging({ root, swing, body, seed, appear, still, boost: 1, bob: false })
  const handlers = pointerHandlers(st, onSelect)
  useEffect(() => () => {
    if (st.current.hover) document.body.style.cursor = ''
  }, [st])
  const g = geos()
  const tilt = useMemo(() => Math.sin(seed * 12.9898) * 0.18, [seed])
  const hook = HOOK * 0.8
  return (
    <group ref={root} position={position} rotation={[0, Math.PI / 2 - angle, 0]} scale={scale}>
      <group ref={swing} position={[0, hook, 0]} rotation={[0, 0, tilt]}>
        <mesh geometry={g.string} scale={[1, hook - 0.095, 1]} position={[0, -(hook - 0.095) / 2, 0]}>
          <meshBasicMaterial color="#b98a5e" />
        </mesh>
        <group ref={body} position={[0, -hook, 0]}>
          <mesh geometry={g.paper} castShadow>
            <meshPhysicalMaterial color={PAPER[paper]} roughness={0.92} sheen={0.5} sheenColor="#ffffff" />
          </mesh>
          <mesh geometry={g.decal} position={[0, -0.006, 0.0085]}>
            <meshStandardMaterial map={scribbleTexture(paper)} transparent roughness={1} depthWrite={false} />
          </mesh>
          <mesh geometry={g.hole} position={[0, 0.074, 0.008]}>
            <meshStandardMaterial color="#e7b54f" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh geometry={g.noteHit} visible={false} {...handlers}>
            <meshBasicMaterial />
          </mesh>
        </group>
      </group>
    </group>
  )
}
