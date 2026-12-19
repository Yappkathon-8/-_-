// 크리스마스 트리 3D 모델 (성빈 S5: three.js 필수 / 대현 H9: 예쁘게).
// 펠트 인형 디오라마 같은 트리: 통통하게 쌓인 층(sheen 원단, 물결 치맛단) + 층마다 흰 털 방울 단
// + 크랜베리 리본 + 반짝이는 꼬마전구 + 통통한 별 + 니트 화분, 트리 아래 선물 상자와 니트 러그.
// React Three Fiber 로 three.js 를 쓴다. <Canvas> 안에서만 렌더링할 것.
//
//   <ChristmasTree height={4} onStarClick={...} onTreeClick={(p) => ...}>
//     {ornaments.map(o => <group position={pointOnTree(o.u, o.angle, 4)}>...</group>)}
//   </ChristmasTree>
//
// decor={false} 로 러그·선물 상자를 뺄 수 있다. glow 는 별·전구 빛 배율(어두운 매장 스크린용).

import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { fluffGeometry, haloTexture, hash01, roundedBoxUnit, roundedStarShape, smoothed, smoothstep, useReducedMotion } from './TreeKit'

// ───────────────────────── 모양 정의 (높이 1 기준) ─────────────────────────

interface Tier {
  y0: number
  h: number
  r: number
  lobes: number
  phase: number
  color: string
}

/** 아래에서 위로 쌓인 통통한 층 */
const TIERS: Tier[] = [
  { y0: 0.12, h: 0.33, r: 0.43, lobes: 9, phase: 0, color: '#2f8a5e' },
  { y0: 0.32, h: 0.29, r: 0.34, lobes: 8, phase: 0.9, color: '#37956a' },
  { y0: 0.5, h: 0.25, r: 0.255, lobes: 7, phase: 2.1, color: '#3fa074' },
  { y0: 0.655, h: 0.215, r: 0.165, lobes: 6, phase: 0.5, color: '#49ab7d' },
]
/** 치맛단 물결: 반지름 출렁임 */
const AMP = 0.07
/** 치맛단 물결: 아래로 처지는 정도 */
const DROP = 0.05
const STAR_Y = 0.925

/** 층 단면 (가운데 바닥 → 말려 들어간 치맛단 → 가장자리 → 옆면 → 꼭대기). 아래에서 위 순서라 면이 바깥을 본다. */
const PROFILE = new THREE.SplineCurve(
  (
    [
      [0, 0.03],
      [0.4, 0],
      [0.7, -0.026],
      [0.9, -0.03],
      [0.985, 0],
      [1, 0.06],
      [0.94, 0.15],
      [0.8, 0.32],
      [0.58, 0.57],
      [0.34, 0.82],
      [0.14, 0.97],
      [0, 1],
    ] as const
  ).map(([x, y]) => new THREE.Vector2(x, y)),
)

/** 단면 바깥쪽(가장자리 → 꼭대기)의 높이별 반지름 표 */
const OUTER = (() => {
  const pts = PROFILE.getPoints(480)
  let iMax = 0
  for (let i = 1; i < pts.length; i++) if (pts[i].x > pts[iMax].x) iMax = i
  const v: number[] = []
  const x: number[] = []
  for (let i = iMax; i < pts.length; i++) {
    v.push(v.length ? Math.max(pts[i].y, v[v.length - 1] + 1e-6) : pts[i].y)
    x.push(Math.max(0, pts[i].x))
  }
  return { v, x, rimV: pts[iMax].y, rimX: pts[iMax].x }
})()

function outerR(v: number): number {
  const vs = OUTER.v
  const xs = OUTER.x
  const n = vs.length - 1
  if (v <= vs[0]) return xs[0]
  if (v >= vs[n]) return 0
  let lo = 0
  let hi = n
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (vs[mid] <= v) lo = mid
    else hi = mid
  }
  return xs[lo] + ((xs[hi] - xs[lo]) * (v - vs[lo])) / (vs[hi] - vs[lo])
}

/** 치맛단 쪽일수록 1, 위로 갈수록 0 */
const rimW = (v: number) => 1 - smoothstep(0.04, 0.55, v)

function tierRadius(t: Tier, v: number, angle: number): number {
  return t.r * outerR(v) * (1 + AMP * rimW(v) * Math.cos(t.lobes * angle + t.phase))
}

/** 겉에서 보이는 띠 (위층 치맛단에 가리지 않는 부분). 오너먼트·쪽지·전구는 여기에만 단다. */
const BANDS = TIERS.map((t, k) => {
  const next = TIERS[k + 1]
  const start = t.y0 + t.h * OUTER.rimV + 0.03
  const end = next ? next.y0 - 0.045 : t.y0 + t.h * 0.72
  return { k, start, len: Math.max(0.001, end - start) }
})
const BAND_TOTAL = BANDS.reduce((s, b) => s + b.len, 0)

function bandAt(u: number): { t: Tier; y: number } {
  let d = Math.min(1, Math.max(0, u)) * BAND_TOTAL
  for (const b of BANDS) {
    if (d <= b.len) return { t: TIERS[b.k], y: b.start + d }
    d -= b.len
  }
  const last = BANDS[BANDS.length - 1]
  return { t: TIERS[last.k], y: last.start + last.len }
}

/** 트리 표면의 점. u: 0(아래) ~ 1(위), angle: 라디안, out: 표면에서 바깥으로 띄우는 거리 */
export function pointOnTree(u: number, angle: number, height = 4, out = 0.06): [number, number, number] {
  const { t, y } = bandAt(u)
  const r = tierRadius(t, (y - t.y0) / t.h, angle) * height + out
  return [Math.cos(angle) * r, y * height, Math.sin(angle) * r]
}

/** u 별 누적 겉넓이 (아래층이 넓어서 자리가 더 많이 돌아가게) */
const AREA = (() => {
  const n = 240
  const acc = [0]
  let sum = 0
  for (let i = 0; i < n; i++) {
    const { t, y } = bandAt((i + 0.5) / n)
    sum += t.r * outerR((y - t.y0) / t.h)
    acc.push(sum)
  }
  return acc.map((a) => a / sum)
})()

function areaAt(u: number): number {
  const x = Math.min(1, Math.max(0, u)) * (AREA.length - 1)
  const i = Math.min(AREA.length - 2, Math.floor(x))
  return AREA[i] + (AREA[i + 1] - AREA[i]) * (x - i)
}

function uAtArea(f: number): number {
  let lo = 0
  let hi = AREA.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (AREA[mid] <= f) lo = mid
    else hi = mid
  }
  const span = AREA[hi] - AREA[lo] || 1
  return (lo + (f - AREA[lo]) / span) / (AREA.length - 1)
}

/** 오너먼트·쪽지를 트리에 고르게 펼칠 자리 n개 (겉넓이 기준 + 황금각 나선) */
export function treeSlots(n: number, height = 4, uMin = 0.08, uMax = 0.82): { u: number; angle: number; pos: [number, number, number] }[] {
  const golden = Math.PI * (3 - Math.sqrt(5))
  const a0 = areaAt(uMin)
  const a1 = areaAt(uMax)
  return Array.from({ length: n }, (_, i) => {
    const u = uAtArea(a0 + ((i + 0.5) / Math.max(1, n)) * (a1 - a0))
    const angle = i * golden + 0.6
    return { u, angle, pos: pointOnTree(u, angle, height) }
  })
}

/** 높이 y 에서 가장 바깥 원단까지의 반지름 (치맛단 안쪽은 아래층 몸통) — 리본이 층 아래로 숨어들게 */
function envelopeR(y: number, angle: number): number {
  let best = 0.02
  for (const t of TIERS) {
    const v = (y - t.y0) / t.h
    if (v < OUTER.rimV + 0.012 || v > 1) continue
    const r = tierRadius(t, v, angle)
    if (r > best) best = r
  }
  return best
}

// ───────────────────────── 지오메트리 ─────────────────────────

function tierGeometry(t: Tier, height: number): THREE.BufferGeometry {
  const pts = PROFILE.getPoints(64).map((p) => new THREE.Vector2(Math.max(0, p.x) * t.r * height, p.y * t.h * height))
  pts[0].x = 0
  pts[pts.length - 1].x = 0
  const lathe = new THREE.LatheGeometry(pts, 96)
  lathe.deleteAttribute('normal')
  lathe.deleteAttribute('uv')
  const g = mergeVertices(lathe, 1e-4)
  lathe.dispose()
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const th = t.h * height
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const w = rimW(y / th)
    const c = Math.cos(t.lobes * Math.atan2(z, x) + t.phase)
    const k = 1 + AMP * w * c
    pos.setXYZ(i, x * k, y - DROP * th * w * (0.5 + 0.5 * c), z * k)
  }
  g.computeVertexNormals()
  return g
}

interface GiftSpec {
  x: number
  z: number
  w: number
  h: number
  d: number
  ry: number
  color: string
  ribbon: string
}

const GIFTS: GiftSpec[] = [
  { x: 0.36, z: 0.4, w: 0.14, h: 0.12, d: 0.14, ry: 0.5, color: '#d63447', ribbon: '#fff4e8' },
  { x: -0.46, z: 0.33, w: 0.12, h: 0.15, d: 0.12, ry: -0.35, color: '#ffc447', ribbon: '#d63447' },
  { x: 0.03, z: 0.53, w: 0.09, h: 0.075, d: 0.11, ry: 0.15, color: '#2e7a57', ribbon: '#ffc447' },
  { x: -0.5, z: -0.12, w: 0.11, h: 0.1, d: 0.13, ry: 0.9, color: '#fff1e2', ribbon: '#d63447' },
  { x: 0.48, z: -0.22, w: 0.12, h: 0.09, d: 0.12, ry: -0.6, color: '#ff9fb6', ribbon: '#fff4e8' },
]

let bowLoop: THREE.BufferGeometry | undefined
const bowLoopGeo = () => (bowLoop ??= new THREE.TorusGeometry(1, 0.32, 10, 24))
let knot: THREE.BufferGeometry | undefined
const knotGeo = () => (knot ??= new THREE.SphereGeometry(1, 16, 12))

function Gift({ g, height }: { g: GiftSpec; height: number }) {
  const w = g.w * height
  const h = g.h * height
  const d = g.d * height
  const rw = Math.min(w, d) * 0.2
  const box = roundedBoxUnit()
  return (
    <group position={[g.x * height, 0, g.z * height]} rotation={[0, g.ry, 0]}>
      <mesh geometry={box} scale={[w, h, d]} position={[0, h / 2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color={g.color} roughness={0.82} sheen={1} sheenRoughness={0.5} sheenColor="#ffffff" />
      </mesh>
      <mesh geometry={box} scale={[w * 1.03, h * 1.025, rw]} position={[0, h / 2, 0]}>
        <meshPhysicalMaterial color={g.ribbon} roughness={0.55} sheen={0.7} sheenColor="#ffffff" />
      </mesh>
      <mesh geometry={box} scale={[rw, h * 1.025, d * 1.03]} position={[0, h / 2, 0]}>
        <meshPhysicalMaterial color={g.ribbon} roughness={0.55} sheen={0.7} sheenColor="#ffffff" />
      </mesh>
      <group position={[0, h * 1.02, 0]}>
        {[-1, 1].map((side) => (
          <mesh key={side} geometry={bowLoopGeo()} scale={rw * 1.05} position={[side * rw * 0.95, rw * 0.75, 0]} rotation={[0, 0, side * 0.55]} castShadow>
            <meshPhysicalMaterial color={g.ribbon} roughness={0.55} sheen={0.7} sheenColor="#ffffff" />
          </mesh>
        ))}
        <mesh geometry={knotGeo()} scale={rw * 0.5} position={[0, rw * 0.3, 0]}>
          <meshPhysicalMaterial color={g.ribbon} roughness={0.55} sheen={0.7} sheenColor="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}

// ───────────────────────── 트리 ─────────────────────────

interface Props {
  height?: number
  lights?: boolean
  onStarClick?: () => void
  onTreeClick?: (point: THREE.Vector3) => void
  /** 별 주변에 은은한 광륜을 키운다 (AI 산타 유도) */
  starHint?: boolean
  children?: ReactNode
  /** 트리 아래 니트 러그와 선물 상자 (기본 켬) */
  decor?: boolean
  /** 별·전구 빛 세기 배율 (어두운 매장 스크린에서 키운다) */
  glow?: number
}

const setCursor = (c: string) => {
  document.body.style.cursor = c
}

export function ChristmasTree({ height = 4, lights = true, onStarClick, onTreeClick, starHint, children, decor = true, glow = 1 }: Props) {
  const still = useReducedMotion()

  // 층 (물결 치맛단이 있는 통통한 원단)
  const tierGeos = useMemo(() => TIERS.map((t) => tierGeometry(t, height)), [height])
  useEffect(() => () => tierGeos.forEach((g) => g.dispose()), [tierGeos])

  // 치맛단 털 방울 (흰 산타 모자 털처럼)
  const poms = useMemo(() => {
    const list: { x: number; y: number; z: number; s: number; tone: number }[] = []
    TIERS.forEach((t, k) => {
      const R = t.r * height * OUTER.rimX
      const pr = height * (0.021 - k * 0.0019)
      const n = Math.round((Math.PI * 2 * R) / (pr * 1.5))
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (hash01(k * 97 + i) - 0.5) * 0.03
        const c = Math.cos(t.lobes * a + t.phase)
        const rr = R * (1 + AMP * c) + pr * 0.3
        const y = (t.y0 + t.h * OUTER.rimV) * height - DROP * t.h * height * (0.5 + 0.5 * c) - pr * 0.2 + (hash01(i * 13 + k) - 0.5) * pr * 0.35
        list.push({ x: Math.cos(a) * rr, y, z: Math.sin(a) * rr, s: pr * (0.82 + hash01(i * 7 + k * 31) * 0.38), tone: hash01(i * 3 + k * 11) })
      }
    })
    return list
  }, [height])
  const pomRef = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const im = pomRef.current
    if (!im) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    const c = new THREE.Color()
    poms.forEach((d, i) => {
      e.set(hash01(i * 1.3) * 6.28, hash01(i * 2.1) * 6.28, 0)
      q.setFromEuler(e)
      m.compose(p.set(d.x, d.y, d.z), q, s.setScalar(d.s))
      im.setMatrixAt(i, m)
      im.setColorAt(i, c.set(d.tone < 0.7 ? '#ffffff' : d.tone < 0.9 ? '#fff6ee' : '#ffeee4'))
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.computeBoundingSphere()
  }, [poms])

  // 크랜베리 리본 — 층을 감싸며 올라가고 위층 치맛단 아래로 숨어든다
  const ribbonGeo = useMemo(() => {
    const tube = 0.011
    const y0 = TIERS[0].y0 + TIERS[0].h * 0.14
    const y1 = TIERS[3].y0 + TIERS[3].h * 0.6
    const turns = 3.6
    const pts: THREE.Vector3[] = []
    const n = 420
    for (let i = 0; i <= n; i++) {
      const s = i / n
      const y = y0 + (y1 - y0) * s
      const a = s * turns * Math.PI * 2 + 2.2
      const r = (envelopeR(y, a) + tube * 0.9) * height
      pts.push(new THREE.Vector3(Math.cos(a) * r, y * height, Math.sin(a) * r))
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 900, tube * height, 8, false)
  }, [height])
  useEffect(() => () => ribbonGeo.dispose(), [ribbonGeo])

  // 꼬마전구 (버터·복숭아빛)
  const bulbs = useMemo(() => {
    const n = Math.round(height * 24)
    const palette = ['#ffd27a', '#ffb38a', '#fff1cf', '#ffc86b', '#ff9f7a']
    return Array.from({ length: n }, (_, i) => {
      const u = (i + 0.5) / n
      const angle = u * Math.PI * 2 * 9 + 0.6
      return {
        pos: pointOnTree(u, angle, height, height * 0.012),
        color: new THREE.Color(palette[i % palette.length]),
        phase: hash01(i * 3.3) * Math.PI * 2,
        speed: 1.3 + hash01(i * 1.7) * 1.8,
      }
    })
  }, [height])
  const bulbRef = useRef<THREE.InstancedMesh>(null)
  const haloGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(bulbs.length * 3)
    bulbs.forEach((b, i) => pos.set(b.pos, i * 3))
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(bulbs.length * 3), 3))
    return g
  }, [bulbs])
  useEffect(() => () => haloGeo.dispose(), [haloGeo])
  useLayoutEffect(() => {
    const im = bulbRef.current
    if (!im) return
    const m = new THREE.Matrix4()
    bulbs.forEach((b, i) => {
      im.setMatrixAt(i, m.makeTranslation(b.pos[0], b.pos[1], b.pos[2]))
      im.setColorAt(i, b.color)
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.computeBoundingSphere()
  }, [bulbs, lights])

  // 통통한 별
  const starGeo = useMemo(() => {
    const outer = 0.075 * height
    const g = new THREE.ExtrudeGeometry(roundedStarShape(outer, outer * 0.52, 0.3), {
      depth: outer * 0.28,
      bevelEnabled: true,
      bevelThickness: outer * 0.2,
      bevelSize: outer * 0.12,
      bevelSegments: 8,
      curveSegments: 10,
    })
    g.center()
    return smoothed(g)
  }, [height])
  useEffect(() => () => starGeo.dispose(), [starGeo])

  // 니트 화분
  const potGeo = useMemo(() => {
    const r = 0.1 * height
    const h = 0.085 * height
    const pts = (
      [
        [0, 0],
        [0.84, 0],
        [0.95, 0.05],
        [1, 0.5],
        [1.07, 0.78],
        [1.12, 0.9],
        [1.08, 1],
        [0.9, 1],
        [0.6, 0.97],
        [0, 0.96],
      ] as const
    ).map(([x, y]) => new THREE.Vector2(x * r, y * h))
    return smoothed(new THREE.LatheGeometry(pts, 48))
  }, [height])
  useEffect(() => () => potGeo.dispose(), [potGeo])

  // 동심원 니트 러그 (크랜베리·크림)
  const rugGeo = useMemo(() => {
    const R = 0.62 * height
    const rings = 12
    const bump = 0.011 * height
    const base = 0.003 * height
    const n = rings * 10
    const pts: THREE.Vector2[] = [new THREE.Vector2(R, 0)]
    for (let i = n; i >= 0; i--) {
      const f = (i / n) * rings
      const frac = f - Math.floor(f)
      pts.push(new THREE.Vector2((i / n) * R, base + bump * Math.pow(Math.sin(Math.PI * frac), 0.6)))
    }
    const g = new THREE.LatheGeometry(pts, 96)
    const pos = g.getAttribute('position') as THREE.BufferAttribute
    const col = new Float32Array(pos.count * 3)
    const cream = new THREE.Color('#fff1e2')
    const berry = new THREE.Color('#d63447')
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i))
      const ring = Math.min(rings - 1, Math.floor((r / R) * rings))
      const c = ring % 2 === 0 ? cream : berry
      col[i * 3] = c.r
      col[i * 3 + 1] = c.g
      col[i * 3 + 2] = c.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [height])
  useEffect(() => () => rugGeo.dispose(), [rugGeo])

  const starRef = useRef<THREE.Group>(null)
  const starMat = useRef<THREE.MeshPhysicalMaterial>(null)
  const haloMat = useRef<THREE.SpriteMaterial>(null)
  const [starHover, setStarHover] = useState(false)
  const tmp = useMemo(() => new THREE.Color(), [])
  const twinkled = useRef(false)
  const starY = height * STAR_Y

  useEffect(() => () => setCursor(''), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const star = starRef.current
    if (star) {
      star.position.y = starY + (still ? 0 : Math.sin(t * 1.5) * 0.012 * height)
      star.rotation.y = still ? 0 : Math.sin(t * 0.7) * 0.45
      const pulse = starHint && !still ? 0.5 + 0.5 * Math.sin(t * 3.2) : 0
      star.scale.setScalar((starHover ? 1.16 : 1) * (1 + pulse * 0.08))
      if (starMat.current) starMat.current.emissiveIntensity = (0.45 + pulse * 0.35 + (starHover ? 0.3 : 0)) * glow
      if (haloMat.current) haloMat.current.opacity = Math.min(1, (0.38 + pulse * 0.32 + (starHover ? 0.15 : 0)) * glow)
    }
    const im = bulbRef.current
    if (!lights || !im) return
    if (still && twinkled.current) return
    const colors = haloGeo.getAttribute('color') as THREE.BufferAttribute
    const arr = colors.array as Float32Array
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i]
      const k = still ? 1 : 0.6 + 0.7 * (0.5 + 0.5 * Math.sin(t * b.speed + b.phase))
      tmp.copy(b.color).multiplyScalar(k * glow)
      im.setColorAt(i, tmp)
      arr[i * 3] = tmp.r * 0.7
      arr[i * 3 + 1] = tmp.g * 0.7
      arr[i * 3 + 2] = tmp.b * 0.7
    }
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    colors.needsUpdate = true
    twinkled.current = true
  })

  const treeHandlers = onTreeClick
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (e.delta > 8) return // 돌리려고 끈 것은 누른 것이 아니다
          onTreeClick(e.point.clone())
        },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          setCursor('pointer')
        },
        onPointerOut: () => setCursor(''),
      }
    : {}

  const potR = 0.1 * height
  const potH = 0.085 * height

  return (
    <group>
      {decor && (
        <>
          <mesh geometry={rugGeo} receiveShadow>
            <meshPhysicalMaterial vertexColors roughness={0.95} sheen={1} sheenRoughness={0.55} sheenColor="#ffe3e8" />
          </mesh>
          {GIFTS.map((g, i) => (
            <Gift key={i} g={g} height={height} />
          ))}
        </>
      )}

      {/* 니트 화분 + 털실 띠 + 흙 */}
      <mesh geometry={potGeo} castShadow receiveShadow>
        <meshPhysicalMaterial color="#c92f43" roughness={0.9} sheen={1} sheenRoughness={0.45} sheenColor="#ffc2c9" />
      </mesh>
      <mesh position={[0, potH * 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[potR * 1.03, height * 0.011, 10, 48]} />
        <meshPhysicalMaterial color="#fff4e8" roughness={0.9} sheen={1} sheenColor="#ffffff" />
      </mesh>
      <mesh position={[0, potH * 0.985, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[potR * 0.86, 32]} />
        <meshStandardMaterial color="#6b4330" roughness={1} />
      </mesh>
      {/* 기둥 */}
      <mesh position={[0, height * 0.12, 0]} castShadow>
        <cylinderGeometry args={[height * 0.03, height * 0.036, height * 0.1, 14]} />
        <meshPhysicalMaterial color="#8b5a3c" roughness={0.9} sheen={0.6} sheenColor="#e8c1a0" />
      </mesh>

      {/* 통통한 층 (대현 H9: 예쁘게) */}
      {TIERS.map((t, i) => (
        <mesh key={i} geometry={tierGeos[i]} position={[0, t.y0 * height, 0]} castShadow receiveShadow {...treeHandlers}>
          <meshPhysicalMaterial color={t.color} roughness={0.88} sheen={1} sheenRoughness={0.5} sheenColor="#d2f5e2" />
        </mesh>
      ))}

      {/* 치맛단 털 방울 */}
      <instancedMesh ref={pomRef} args={[fluffGeometry(), undefined, poms.length]} castShadow receiveShadow frustumCulled={false} {...treeHandlers}>
        <meshPhysicalMaterial color="#ffffff" roughness={1} sheen={1} sheenRoughness={0.35} sheenColor="#ffffff" />
      </instancedMesh>

      {/* 크랜베리 리본 */}
      <mesh geometry={ribbonGeo} castShadow {...treeHandlers}>
        <meshPhysicalMaterial color="#d63447" roughness={0.6} sheen={1} sheenRoughness={0.4} sheenColor="#ffb6c1" />
      </mesh>

      {/* 꼬마전구 + 빛 번짐 */}
      {lights && (
        <>
          <instancedMesh ref={bulbRef} args={[undefined, undefined, bulbs.length]} frustumCulled={false}>
            <sphereGeometry args={[height * 0.011, 10, 8]} />
            <meshBasicMaterial toneMapped={false} />
          </instancedMesh>
          <points geometry={haloGeo} frustumCulled={false}>
            <pointsMaterial
              map={haloTexture()}
              size={height * 0.075}
              sizeAttenuation
              vertexColors
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </points>
        </>
      )}

      {/* 별 — 시우 W9: 누르면 AI 산타 */}
      <group
        ref={starRef}
        position={[0, starY, 0]}
        onClick={
          onStarClick
            ? (e) => {
                e.stopPropagation()
                if (e.delta > 8) return
                onStarClick()
              }
            : undefined
        }
        onPointerOver={
          onStarClick
            ? (e) => {
                e.stopPropagation()
                setStarHover(true)
                setCursor('pointer')
              }
            : undefined
        }
        onPointerOut={
          onStarClick
            ? () => {
                setStarHover(false)
                setCursor('')
              }
            : undefined
        }
      >
        <mesh geometry={starGeo} castShadow>
          <meshPhysicalMaterial
            ref={starMat}
            color="#ffc447"
            emissive="#ffae1f"
            emissiveIntensity={0.45 * glow}
            roughness={0.45}
            sheen={1}
            sheenRoughness={0.4}
            sheenColor="#fff3c4"
          />
        </mesh>
        <sprite scale={[height * 0.3, height * 0.3, 1]}>
          <spriteMaterial
            ref={haloMat}
            map={haloTexture()}
            color="#ffd27a"
            transparent
            opacity={0.38}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
        {/* 손가락으로도 누르기 쉬운 투명 판정 영역 */}
        {onStarClick && (
          <mesh visible={false}>
            <sphereGeometry args={[height * 0.11, 12, 10]} />
            <meshBasicMaterial />
          </mesh>
        )}
        <pointLight color="#ffd27a" intensity={1.4 * glow} distance={height * 0.9} decay={2} />
      </group>
      {children}
    </group>
  )
}
