// 3D 매장 평면 계산 — 테이블 모양별 자리, 방 크기·소품 위치, 충돌, 가까운 테이블 찾기. (순수 함수)
// 좌표는 매장 데이터(TableSpot)와 같은 미터 단위. 카메라는 +x·+z 쪽 위에서 내려다본다.

import type { Store, TableSpot } from '../../domain/types'
import { STOOL } from '../../three/AvatarFabric'

/** 매장에 앉은 아바타 크기 (키 1.6 × 0.66 ≈ 1.06m) */
export const AV = 0.66
/** 의자 방석 윗면 높이 */
export const SEAT_TOP = STOOL.seatY * AV
/** 바 테이블은 의자와 앉은 아바타를 이만큼 올린다 */
export const BAR_LIFT = 0.22
/** 트리 높이 */
export const TREE_H = 2.4
/** 처음 카메라 방위(+z 에서 +x 쪽으로 잰 라디안)와 천정각 */
export const CAM_AZ = 1.25
export const CAM_POLAR = 0.82
/** 걷는 아바타의 충돌 반지름 */
export const WALKER_R = 0.2
/** 이 거리(테이블 상판 가장자리 기준, m) 안이면 '말 걸기'를 띄운다 — 성빈 S11 */
export const TALK_RANGE = 1.3

const CAMX = Math.sin(CAM_AZ)
const CAMZ = Math.cos(CAM_AZ)
/** 바닥 의자 반지름 */
const STOOL_R = STOOL.cushionR * AV
/** 상판 가장자리 → 의자 중심 */
const GAP = 0.27

export type Shape = { t: 'c'; x: number; z: number; r: number } | { t: 'r'; x: number; z: number; hx: number; hz: number }

/** 테이블 중심 기준 자리. yaw 는 앉은 사람이 바라보는 방향 */
export interface Seat {
  x: number
  z: number
  yaw: number
}

export interface TableGeo {
  no: number
  x: number
  z: number
  kind: 'round' | 'square' | 'rect' | 'bar'
  /** 상판 절반 크기 (원형이면 반지름) */
  hx: number
  hz: number
  topY: number
  /** 의자·앉은 아바타를 올리는 높이 (바 테이블) */
  lift: number
  /** 보기 좋은 자리부터 (얼굴이 카메라 쪽으로 보이는 자리 먼저) */
  seats: Seat[]
  /** 상판 (월드 좌표) — 말 걸기 거리 계산 */
  top: Shape
  /** 의자까지 포함한 충돌 영역 (월드 좌표) */
  block: Shape
}

const visibility = (yaw: number) => Math.cos(yaw - CAM_AZ)
const facingCenter = (x: number, z: number) => Math.atan2(-x, -z)

function ringSeats(n: number, r: number): Seat[] {
  const far = CAM_AZ + Math.PI
  const angles = n === 2 ? [far - 0.95, far + 0.95] : Array.from({ length: n }, (_, i) => far + (i * Math.PI * 2) / n)
  return angles.map((a) => {
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    return { x, z, yaw: facingCenter(x, z) }
  })
}

export function tableGeo(spot: TableSpot, members: number): TableGeo {
  const want = Math.max(spot.seats, members)
  let kind: TableGeo['kind']
  let hx: number
  let hz: number
  let topY = 0.5
  let lift = 0
  let seats: Seat[]
  let round = false

  if (spot.shape === 'round') {
    kind = 'round'
    round = true
    hx = hz = spot.seats >= 4 ? 0.52 : 0.44
    seats = ringSeats(want, hx + GAP + Math.max(0, want - 4) * 0.05)
  } else if (spot.shape === 'bar') {
    // 높은 바 테이블 — 의자는 먼 쪽 한 줄, 모두 카메라 쪽을 본다
    kind = 'bar'
    topY = 0.72
    lift = BAR_LIFT
    hx = 0.25
    const step = 0.42
    hz = Math.max(0.62, ((want - 1) / 2) * step + 0.3)
    seats = Array.from({ length: want }, (_, i) => ({ x: -(hx + GAP), z: (i - (want - 1) / 2) * step, yaw: Math.PI / 2 }))
  } else if (spot.seats >= 6 || want > 4) {
    // 긴 사각 테이블 — 긴 변(z)의 양쪽에 앉는다
    kind = 'rect'
    const perSide = Math.ceil(want / 2)
    const step = 0.52
    hx = 0.43
    hz = Math.max(0.8, ((perSide - 1) / 2) * step + 0.28)
    seats = []
    for (const side of [-1, 1]) {
      for (let i = 0; i < perSide; i++) {
        const x = side * (hx + GAP)
        seats.push({ x, z: (i - (perSide - 1) / 2) * step, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 })
      }
    }
    seats = seats.slice(0, Math.max(want, spot.seats))
  } else {
    kind = 'square'
    hx = hz = 0.47
    const d = hx + GAP
    const four: Seat[] = [
      { x: -d, z: 0, yaw: Math.PI / 2 },
      { x: d, z: 0, yaw: -Math.PI / 2 },
      { x: 0, z: -d, yaw: 0 },
      { x: 0, z: d, yaw: Math.PI },
    ]
    seats = four.slice(0, Math.max(2, want))
    if (want === 2) seats = [four[0], four[1]]
  }

  seats.sort((a, b) => visibility(b.yaw) - visibility(a.yaw))

  let ex = hx
  let ez = hz
  let er = hx
  for (const s of seats) {
    ex = Math.max(ex, Math.abs(s.x) + STOOL_R)
    ez = Math.max(ez, Math.abs(s.z) + STOOL_R)
    er = Math.max(er, Math.hypot(s.x, s.z) + STOOL_R)
  }
  const top: Shape = round ? { t: 'c', x: spot.x, z: spot.z, r: hx } : { t: 'r', x: spot.x, z: spot.z, hx, hz }
  const block: Shape = round ? { t: 'c', x: spot.x, z: spot.z, r: er + 0.02 } : { t: 'r', x: spot.x, z: spot.z, hx: ex + 0.02, hz: ez + 0.02 }
  return { no: spot.no, x: spot.x, z: spot.z, kind, hx, hz, topY, lift, seats, top, block }
}

/** 점에서 도형 가장자리까지 거리 (안쪽이면 0 이하) */
export function distTo(s: Shape, x: number, z: number): number {
  if (s.t === 'c') return Math.hypot(x - s.x, z - s.z) - s.r
  const dx = Math.max(Math.abs(x - s.x) - s.hx, 0)
  const dz = Math.max(Math.abs(z - s.z) - s.hz, 0)
  return Math.hypot(dx, dz)
}

/** 도형의 대략적인 반경 (가운데에서 가장 먼 거리) */
export function reach(s: Shape): number {
  return s.t === 'c' ? s.r : Math.hypot(s.hx, s.hz)
}

// ───────────────────────── 방 ─────────────────────────

export interface RoomLayout {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  wallH: number
  wallT: number
  tree: { x: number; z: number }
  /** 왼쪽 벽(x = minX)의 벽난로 중심 z */
  fireZ: number
  /** 왼쪽 벽 창문 중심 z */
  leftWindowZ: number
  /** 뒷벽(z = minZ) 창문 중심 x */
  backWindowX: number
  /** 뒷벽 바 카운터 x 범위 */
  counter: [number, number]
  /** 앞 가장자리 캔디케인 기둥 (전구 줄을 거는 곳) */
  canes: { x: number; z: number }[]
}

export function roomFor(store: Store): RoomLayout {
  let minX = -7.7
  let maxX = 7.3
  let minZ = -5.5
  let maxZ = 5.2
  for (const t of store.tables) {
    minX = Math.min(minX, t.x - 2.4)
    maxX = Math.max(maxX, t.x + 2)
    minZ = Math.min(minZ, t.z - 2.4)
    maxZ = Math.max(maxZ, t.z + 1.8)
  }
  const tree = store.treeSpot
  minZ = Math.min(minZ, tree.z - 1.9)
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    wallH: 1.7,
    wallT: 0.22,
    tree,
    fireZ: Math.min(Math.max(-1.2, minZ + 1.6), maxZ - 3.2),
    leftWindowZ: maxZ - 2.3,
    backWindowX: minX + 3.4,
    counter: [maxX - 5, maxX - 0.8],
    canes: [
      { x: -1.3, z: maxZ - 0.14 },
      { x: 3.9, z: maxZ - 0.14 },
    ],
  }
}

/** 걸어 다닐 때 부딪히는 고정 소품 */
export function roomObstacles(room: RoomLayout): Shape[] {
  return [
    { t: 'c', x: room.tree.x, z: room.tree.z, r: TREE_H * 0.42 + 0.06 },
    { t: 'r', x: room.minX + 0.32, z: room.fireZ, hx: 0.34, hz: 0.98 },
    { t: 'r', x: (room.counter[0] + room.counter[1]) / 2, z: room.minZ + 0.34, hx: (room.counter[1] - room.counter[0]) / 2 + 0.06, hz: 0.38 },
    ...room.canes.map((c): Shape => ({ t: 'c', x: c.x, z: c.z, r: 0.12 })),
  ]
}

export interface Bounds {
  x0: number
  x1: number
  z0: number
  z1: number
}

export function walkBounds(room: RoomLayout): Bounds {
  return { x0: room.minX + 0.28, x1: room.maxX - 0.28, z0: room.minZ + 0.28, z1: room.maxZ - 0.28 }
}

export function collides(x: number, z: number, obstacles: Shape[], b: Bounds, r = WALKER_R): boolean {
  if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return true
  for (let i = 0; i < obstacles.length; i++) if (distTo(obstacles[i], x, z) < r) return true
  return false
}

/** 내 테이블 옆, 카메라 쪽에서 비어 있는 자리 */
export function spawnNear(geo: TableGeo | undefined, obstacles: Shape[], b: Bounds): { x: number; z: number } {
  if (geo) {
    const base = reach(geo.block) + WALKER_R + 0.18
    for (let ring = 0; ring < 3; ring++) {
      for (let k = 0; k < 12; k++) {
        const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.32
        const a = CAM_AZ + off
        const r = base + ring * 0.45
        const x = geo.x + Math.sin(a) * r
        const z = geo.z + Math.cos(a) * r
        if (!collides(x, z, obstacles, b)) return { x, z }
      }
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = b.x1 - 0.6 - (i % 8) * 0.9
    const z = b.z1 - 0.6 - Math.floor(i / 8) * 0.9
    if (!collides(x, z, obstacles, b)) return { x, z }
  }
  return { x: (b.x0 + b.x1) / 2, z: b.z1 - 0.4 }
}

// ───────────────────────── 카메라 ─────────────────────────

/** 카메라 세로 시야각(도) */
export const FOV = 36
/** 처음 화면에서 가로로 보이는 폭(m) — 세로로 긴 폰에서도 테이블이 누르기 좋은 크기로 보이게 */
const VIEW_W = 8

export interface CamFrame {
  target: [number, number, number]
  position: [number, number, number]
  dist: number
  /** 두 손가락으로 물러날 수 있는 거리 (매장 전체가 보이는 거리보다 조금 더) */
  maxDist: number
}

/** 화면 비율(가로/세로)에 맞춘 처음 카메라. 넓은 화면은 테이블 전체를 담고, 세로로 긴 폰은 가로 약 8m 만 보이게
 *  가까이 다가가 내 테이블 쪽을 비춘다. */
export function frameCamera(tables: TableSpot[], aspect: number, focus?: { x: number; z: number }): CamFrame {
  let x0 = Infinity
  let x1 = -Infinity
  let z0 = Infinity
  let z1 = -Infinity
  for (const t of tables) {
    x0 = Math.min(x0, t.x - 1)
    x1 = Math.max(x1, t.x + 1)
    z0 = Math.min(z0, t.z - 1)
    z1 = Math.max(z1, t.z + 1)
  }
  if (!Number.isFinite(x0)) {
    x0 = -6
    x1 = 6
    z0 = -4
    z1 = 4
  }
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  const tanV = Math.tan((FOV * Math.PI) / 360)
  const tanH = tanV * Math.max(0.3, aspect || 1)
  const { fx, fz, rx, rz } = camBasis(CAM_AZ)
  let halfW = 0
  let halfD = 0
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      halfW = Math.max(halfW, Math.abs((x - cx) * rx + (z - cz) * rz))
      halfD = Math.max(halfD, Math.abs((x - cx) * fx + (z - cz) * fz))
    }
  }
  // 원근 때문에 조금 여유를 둔다. 세로 방향은 떠 있는 번호표 높이(약 1m)까지
  const all = Math.max(halfW / tanH, (halfD * Math.cos(CAM_POLAR) + 1) / tanV) * 1.15
  const dist = Math.min(all, Math.max(11, VIEW_W / (2 * tanH)))
  // 가까이 볼 때는 내 테이블 쪽으로 기울인다
  const lean = focus && dist < all * 0.95 ? 0.55 : 0
  const tx = cx + ((focus?.x ?? cx) - cx) * lean
  const tz = cz + ((focus?.z ?? cz) - cz) * lean
  const ty = 0.4
  return {
    target: [tx, ty, tz],
    position: [
      tx + Math.sin(CAM_POLAR) * Math.sin(CAM_AZ) * dist,
      ty + Math.cos(CAM_POLAR) * dist,
      tz + Math.sin(CAM_POLAR) * Math.cos(CAM_AZ) * dist,
    ],
    dist,
    maxDist: Math.max(19, all * 1.1, dist + 2),
  }
}

/** 카메라 방향 기준 오른쪽·앞쪽 (바닥 평면) */
export function camBasis(az: number) {
  return { fx: -Math.sin(az), fz: -Math.cos(az), rx: Math.cos(az), rz: -Math.sin(az) }
}

export { CAMX, CAMZ }
