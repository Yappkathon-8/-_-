// 3D 매장 장면 — 방, 트리, 테이블, 조이스틱으로 걷는 내 아바타, 카메라(OrbitControls)와 '말 걸기' 말풍선.

import { Html, OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MessageCircle } from 'lucide-react'
import { useMemo, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { Group, Outfit, Store } from '../../domain/types'
import { Avatar3D } from '../../three/Avatar3D'
import { ChristmasTree } from '../../three/ChristmasTree'
import { FloorRoom } from './FloorRoom'
import { FloorTable } from './FloorTables'
import { calm, COLORS } from './kit'
import {
  AV,
  CAM_AZ,
  CAM_POLAR,
  collides,
  distTo,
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

interface SceneProps {
  store: Store
  groups: Group[]
  meId?: string
  myOutfit?: Outfit
  input: MutableRefObject<WalkInput>
  keys: MutableRefObject<Set<string>>
  onPick: (groupId: string) => void
}

interface Placed {
  geo: TableGeo
  group?: Group
}

const SPEED = 2.1

type Controls = { target: THREE.Vector3; update: () => void }

export function FloorScene({ store, groups, meId, myOutfit, input, keys, onPick }: SceneProps) {
  const room = useMemo(() => roomFor(store), [store])
  const placed = useMemo<Placed[]>(() => {
    const byNo = new Map(groups.map((g) => [g.tableNo, g]))
    return store.tables.map((t) => {
      const g = byNo.get(t.no)
      return { geo: tableGeo(t, g?.members.length ?? 0), group: g }
    })
  }, [store.tables, groups])
  const obstacles = useMemo(() => [...roomObstacles(room), ...placed.map((p) => p.geo.block)], [room, placed])
  const bounds = useMemo(() => walkBounds(room), [room])
  const myGeo = placed.find((p) => p.group?.id === meId)?.geo
  const start = useMemo(() => spawnNear(myGeo, obstacles, bounds), [myGeo, obstacles, bounds])
  const cx = (room.minX + room.maxX) / 2
  const cz = (room.minZ + room.maxZ) / 2
  const dist = 15.5
  const camPos: [number, number, number] = [
    cx + Math.sin(CAM_POLAR) * Math.sin(CAM_AZ) * dist,
    Math.cos(CAM_POLAR) * dist,
    cz + Math.sin(CAM_POLAR) * Math.cos(CAM_AZ) * dist,
  ]

  return (
    <>
      <CameraRig position={camPos} target={[cx, 0.4, cz]} />
      <FloorRoom room={room} />
      <group position={[room.tree.x, 0, room.tree.z]}>
        <ChristmasTree height={TREE_H} />
      </group>
      {placed.map((p) => (
        <FloorTable key={p.geo.no} geo={p.geo} group={p.group} mine={!!meId && p.group?.id === meId} onPick={onPick} />
      ))}
      {meId && myOutfit && (
        <Walker
          key={`${store.id}:${meId}`}
          outfit={myOutfit}
          start={start}
          placed={placed}
          meId={meId}
          obstacles={obstacles}
          bounds={bounds}
          input={input}
          keys={keys}
          onPick={onPick}
        />
      )}
    </>
  )
}

function CameraRig({ position, target }: { position: [number, number, number]; target: [number, number, number] }) {
  const camera = useThree((st) => st.camera)
  const placedOnce = useRef(false)
  const [initialTarget] = useState(target)
  if (!placedOnce.current) {
    camera.position.set(...position)
    placedOnce.current = true
  }
  return (
    <OrbitControls
      makeDefault
      target={initialTarget}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={7}
      maxDistance={19}
      minPolarAngle={0.35}
      maxPolarAngle={1.12}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
    />
  )
}

interface WalkerProps {
  outfit: Outfit
  start: { x: number; z: number }
  placed: Placed[]
  meId: string
  obstacles: ReturnType<typeof roomObstacles>
  bounds: ReturnType<typeof walkBounds>
  input: MutableRefObject<WalkInput>
  keys: MutableRefObject<Set<string>>
  onPick: (groupId: string) => void
}

function Walker({ outfit, start, placed, meId, obstacles, bounds, input, keys, onPick }: WalkerProps) {
  const body = useRef<THREE.Group>(null)
  const pos = useRef({ x: start.x, z: start.z, yaw: CAM_AZ })
  const [moving, setMoving] = useState(false)
  const movingRef = useRef(false)
  const [near, setNear] = useState<Placed | null>(null)
  const nearRef = useRef<Placed | null>(null)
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
    // 카메라가 내 아바타를 부드럽게 따라온다 (움직일 때만)
    if (controls && isMoving) {
      const f = still ? 1 : Math.min(1, d * 2.4)
      const dx = (p.x - controls.target.x) * f
      const dz = (p.z - controls.target.z) * f
      controls.target.x += dx
      controls.target.z += dz
      state.camera.position.x += dx
      state.camera.position.z += dz
      controls.update()
    }
    // 가장 가까운 다른 솔로 테이블
    let best: Placed | null = null
    let bestD = TALK_RANGE
    for (let i = 0; i < placed.length; i++) {
      const pl = placed[i]
      if (!pl.group || pl.group.id === meId) continue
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
        <Avatar3D outfit={outfit} pose={moving ? 'walk' : 'stand'} scale={AV} highlight={COLORS.gold} idle />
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
