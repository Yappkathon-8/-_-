// 3D 매장 장면 — 방, 트리, 테이블, 조이스틱으로 걷는 내 아바타, 카메라(OrbitControls)와 '말 걸기' 말풍선.
// 수정사항(대현·성빈): 조이스틱으로 걷는 일행은 우리 테이블에 앉아 있지 않는다. 카메라는 화면 비율(세로 폰)에 맞춰 잡는다.
// 2차 수정사항: 조이스틱과 화면 돌리기를 동시에 — 카메라는 아바타를 따라 '자리'만 옮기고(target·position 을 같은 만큼 이동)
// 사용자가 돌려 둔 방위·기울기·거리는 건드리지 않는다. 합석 중인 테이블(또는 합석 중인 우리)에는 '말 걸기'를 띄우지 않는다.

import { Html, OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MessageCircle } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { Group, Outfit, Store, TableSpot } from '../../domain/types'
import { Avatar3D } from '../../three/Avatar3D'
import { ChristmasTree } from '../../three/ChristmasTree'
import { FloorRoom } from './FloorRoom'
import { FloorTable } from './FloorTables'
import { calm, COLORS } from './kit'
import {
  AV,
  CAM_AZ,
  collides,
  distTo,
  frameCamera,
  roomFor,
  roomObstacles,
  spawnNear,
  TALK_RANGE,
  tableGeo,
  TREE_H,
  walkBounds,
  type TableGeo,
} from './layout'
import s from './floor.module.css'

/** 조이스틱·키보드 입력 (-1..1, y 는 화면 위쪽이 +) */
export interface WalkInput {
  x: number
  y: number
}

/** 조이스틱으로 걷는 내 아바타. memberId 가 있으면 그 일행은 우리 테이블 자리에서 빠진다 */
export interface WalkerLook {
  memberId?: string
  outfit: Outfit
  gender?: '남' | '여'
}

interface SceneProps {
  store: Store
  groups: Group[]
  meId?: string
  walker?: WalkerLook
  input: MutableRefObject<WalkInput>
  keys: MutableRefObject<Set<string>>
  onPick: (groupId: string) => void
  /** 지금 합석 중인 그룹 id (isJoined) */
  joined: ReadonlySet<string>
}

interface Placed {
  geo: TableGeo
  group?: Group
}

const SPEED = 2.1

type Controls = { target: THREE.Vector3; update: () => void }

export function FloorScene({ store, groups, meId, walker, input, keys, onPick, joined }: SceneProps) {
  const room = useMemo(() => roomFor(store), [store])
  const placed = useMemo<Placed[]>(() => {
    const byNo = new Map(groups.map((g) => [g.tableNo, g]))
    return store.tables.map((t) => {
      const g = byNo.get(t.no)
      return { geo: tableGeo(t, g?.members?.length ?? 0), group: g }
    })
  }, [store.tables, groups])
  const obstacles = useMemo(() => [...roomObstacles(room), ...placed.map((p) => p.geo.block)], [room, placed])
  const bounds = useMemo(() => walkBounds(room), [room])
  const myGeo = placed.find((p) => p.group?.id === meId)?.geo
  const start = useMemo(() => spawnNear(myGeo, obstacles, bounds), [myGeo, obstacles, bounds])

  return (
    <>
      <CameraRig tables={store.tables} focusX={myGeo?.x} focusZ={myGeo?.z} />
      <FloorRoom room={room} />
      <group position={[room.tree.x, 0, room.tree.z]}>
        <ChristmasTree height={TREE_H} />
      </group>
      {placed.map((p) => (
        <FloorTable
          key={p.geo.no}
          geo={p.geo}
          group={p.group}
          mine={!!meId && p.group?.id === meId}
          awayId={!!meId && p.group?.id === meId ? walker?.memberId : undefined}
          joined={!!p.group && joined.has(p.group.id)}
          onPick={onPick}
        />
      ))}
      {meId && walker && (
        <Walker
          key={`${store.id}:${meId}`}
          outfit={walker.outfit}
          gender={walker.gender}
          start={start}
          placed={placed}
          meId={meId}
          obstacles={obstacles}
          bounds={bounds}
          input={input}
          keys={keys}
          joined={joined}
          onPick={onPick}
        />
      )}
    </>
  )
}

/** 화면 비율에 맞춰 카메라를 한 번 잡는다. 폰을 돌려 가로·세로가 바뀔 때만 다시 잡는다
 *  (주소창이 접히는 정도의 높이 변화나 서버 동기화로는 카메라가 튀지 않게). */
function CameraRig({ tables, focusX, focusZ }: { tables: TableSpot[]; focusX?: number; focusZ?: number }) {
  const camera = useThree((st) => st.camera)
  const controls = useThree((st) => st.controls) as unknown as Controls | null
  const width = useThree((st) => st.size.width)
  const height = useThree((st) => st.size.height)
  const [aspect, setAspect] = useState(0)
  useLayoutEffect(() => {
    if (!width || !height) return
    const a = width / height
    setAspect((prev) => (prev > 0 && (prev < 1) === (a < 1) ? prev : a))
  }, [width, height])
  const tablesRef = useRef(tables)
  tablesRef.current = tables
  const sig = tables.map((t) => `${t.no}:${t.x}:${t.z}`).join('|')
  const frame = useMemo(
    () => (aspect ? frameCamera(tablesRef.current, aspect, focusX === undefined || focusZ === undefined ? undefined : { x: focusX, z: focusZ }) : null),
    [sig, aspect, focusX, focusZ],
  )
  useLayoutEffect(() => {
    if (!frame) return
    camera.position.set(...frame.position)
    camera.lookAt(...frame.target)
    if (controls) {
      controls.target.set(...frame.target)
      controls.update()
    }
  }, [frame, camera, controls])
  return (
    <OrbitControls
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={6}
      maxDistance={frame?.maxDist ?? 30}
      minPolarAngle={0.35}
      maxPolarAngle={1.12}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
    />
  )
}

interface WalkerProps {
  outfit: Outfit
  gender?: '남' | '여'
  start: { x: number; z: number }
  placed: Placed[]
  meId: string
  obstacles: ReturnType<typeof roomObstacles>
  bounds: ReturnType<typeof walkBounds>
  input: MutableRefObject<WalkInput>
  keys: MutableRefObject<Set<string>>
  joined: ReadonlySet<string>
  onPick: (groupId: string) => void
}

function Walker({ outfit, gender, start, placed, meId, obstacles, bounds, input, keys, joined, onPick }: WalkerProps) {
  const body = useRef<THREE.Group>(null)
  const pos = useRef({ x: start.x, z: start.z, yaw: CAM_AZ })
  const [moving, setMoving] = useState(false)
  const movingRef = useRef(false)
  const [near, setNear] = useState<Placed | null>(null)
  const nearRef = useRef<Placed | null>(null)
  /** 한 번 걷기 시작하면 카메라가 아바타를 계속 따라간다 (그 전에는 처음 잡은 구도를 지킨다) */
  const follow = useRef(false)
  const controls = useThree((st) => st.controls) as unknown as Controls | null
  const still = calm()

  useFrame((state, dt) => {
    const d = Math.min(dt, 0.05)
    const k = keys.current
    let ix = input.current.x
    let iy = input.current.y
    if (k.has('ArrowLeft') || k.has('a')) ix -= 1
    if (k.has('ArrowRight') || k.has('d')) ix += 1
    if (k.has('ArrowUp') || k.has('w')) iy += 1
    if (k.has('ArrowDown') || k.has('s')) iy -= 1
    const len = Math.hypot(ix, iy)
    if (len > 1) {
      ix /= len
      iy /= len
    }
    const p = pos.current
    const isMoving = len > 0.08
    if (isMoving) {
      // 카메라 방위 기준 앞·오른쪽
      const cam = state.camera.position
      const tx = controls ? controls.target.x : p.x
      const tz = controls ? controls.target.z : p.z
      const az = Math.atan2(cam.x - tx, cam.z - tz)
      const fx = -Math.sin(az)
      const fz = -Math.cos(az)
      const rx = Math.cos(az)
      const rz = -Math.sin(az)
      const mx = (rx * ix + fx * iy) * SPEED * d
      const mz = (rz * ix + fz * iy) * SPEED * d
      if (!collides(p.x + mx, p.z + mz, obstacles, bounds)) {
        p.x += mx
        p.z += mz
      } else if (!collides(p.x + mx, p.z, obstacles, bounds)) {
        p.x += mx
      } else if (!collides(p.x, p.z + mz, obstacles, bounds)) {
        p.z += mz
      }
      const want = Math.atan2(mx, mz)
      let diff = want - p.yaw
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      p.yaw += diff * Math.min(1, d * 12)
    }
    if (isMoving !== movingRef.current) {
      movingRef.current = isMoving
      setMoving(isMoving)
    }
    if (body.current) {
      body.current.position.set(p.x, 0, p.z)
      body.current.rotation.y = p.yaw
    }
    // 카메라가 내 아바타를 부드럽게 따라온다. target 과 카메라를 같은 만큼 옮기기만 해서 사용자가 다른 손가락으로
    // 돌리고 있는 방위·기울기·확대는 그대로 둔다. controls.update() 는 OrbitControls 가 매 프레임 직접 부른다
    // (여기서 한 번 더 부르면 회전 관성이 두 번 적용돼 사용자 손가락과 어긋난다).
    if (isMoving) follow.current = true
    if (controls && follow.current) {
      const f = still ? 1 : Math.min(1, d * 2.4)
      const dx = (p.x - controls.target.x) * f
      const dz = (p.z - controls.target.z) * f
      if (Math.abs(dx) + Math.abs(dz) > 1e-5) {
        controls.target.x += dx
        controls.target.z += dz
        state.camera.position.x += dx
        state.camera.position.z += dz
      }
    }
    // 가장 가까운 다른 솔로 테이블 — 합석 중인 테이블은 말을 걸 수 없고, 우리가 합석 중이면 아무 데도 걸 수 없다
    let best: Placed | null = null
    let bestD = TALK_RANGE
    for (let i = 0; i < placed.length && !joined.has(meId); i++) {
      const pl = placed[i]
      if (!pl.group || pl.group.id === meId || joined.has(pl.group.id)) continue
      const dd = distTo(pl.geo.top, p.x, p.z)
      if (dd < bestD) {
        bestD = dd
        best = pl
      }
    }
    if (best !== nearRef.current) {
      nearRef.current = best
      setNear(best)
    }
  })

  return (
    <>
      <group ref={body}>
        <Avatar3D outfit={outfit} gender={gender} pose={moving ? 'walk' : 'stand'} scale={AV} highlight={COLORS.gold} idle />
      </group>
      {near && near.group && (
        <Html position={[near.geo.x, near.geo.topY + near.geo.lift + 1.6, near.geo.z]} center zIndexRange={[40, 0]}>
          <button type="button" className={s.talk} onClick={() => near.group && onPick(near.group.id)}>
            <MessageCircle size={16} strokeWidth={2.4} aria-hidden />
            {near.group.tableNo}번 테이블에 말 걸기
          </button>
        </Html>
      )}
    </>
  )
}
