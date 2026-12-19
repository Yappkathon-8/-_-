// 3D 매장의 테이블 — 펠트 상판, 니트 방석 의자, 앉아 있는 아바타, 솔로 테이블 빛 링과 떠 있는 펠트 배지.
// 그룹이 없는 테이블은 아무 표시 없이 그대로 둔다 (결정 5: 빈자리는 보여주지 않는다).
// 인원을 아직 안 적은 테이블(members 가 빈 배열)은 아바타 없이 빛 링과 '인원 미정' 배지만 보여준다.
// 2차 수정사항: 합석 중인 테이블은 배지에 작은 '합석 중' 표시를 단다 (채팅을 걸 수도, 받을 수도 없다).

import { Html } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { memo } from 'react'
import * as THREE from 'three'
import type { Group } from '../../domain/types'
import { Avatar3D } from '../../three/Avatar3D'
import { glowMaterial, ringMaterial, STOOL } from '../../three/AvatarFabric'
import { COLORS, cushionMaterial, cyl, DISC, feltMaterial, MAT, rbox, RING } from './kit'
import { AV, reach, SEAT_TOP, type TableGeo } from './layout'
import s from './floor.module.css'

const cushionMats = new Map<string, THREE.MeshPhysicalMaterial>()
function cushion(color: string): THREE.MeshPhysicalMaterial {
  let m = cushionMats.get(color)
  if (!m) {
    m = cushionMaterial().clone()
    m.color.set(color)
    cushionMats.set(color, m)
  }
  return m
}

const PLANE = new THREE.PlaneGeometry(1, 1)

function Stool({ x, z, lift, color }: { x: number; z: number; lift: number; color: string }) {
  const cushionH = STOOL.cushionH * AV
  const top = SEAT_TOP + lift
  const postH = top - cushionH
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={cyl(STOOL.footR * AV, STOOL.footR * AV * 1.08, STOOL.footH * AV, 18)} material={MAT.walnut} position={[0, (STOOL.footH * AV) / 2, 0]} receiveShadow />
      <mesh geometry={cyl(STOOL.postR * AV, STOOL.postR * AV, postH, 10)} material={MAT.walnut} position={[0, postH / 2, 0]} castShadow />
      <mesh geometry={cyl(STOOL.cushionR * AV, STOOL.cushionR * AV * 0.94, cushionH, 20)} material={cushion(color)} position={[0, top - cushionH / 2, 0]} castShadow receiveShadow />
    </group>
  )
}

function TableBody({ geo }: { geo: TableGeo }) {
  const round = geo.kind === 'round'
  const slab = 0.06
  const felt = feltMaterial(round, round ? 1 : geo.hx / geo.hz)
  const legs = geo.kind === 'rect' || geo.kind === 'bar' ? [-geo.hz * 0.55, geo.hz * 0.55] : [0]
  return (
    <group>
      {round ? (
        <>
          <mesh geometry={cyl(geo.hx, geo.hx * 0.97, slab, 40)} material={MAT.walnut} position={[0, geo.topY - slab / 2, 0]} castShadow receiveShadow />
          <mesh geometry={DISC} material={felt} position={[0, geo.topY + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={geo.hx - 0.035} receiveShadow />
        </>
      ) : (
        <>
          <mesh geometry={rbox(geo.hx * 2, slab, geo.hz * 2, 0.025)} material={MAT.walnut} position={[0, geo.topY - slab / 2, 0]} castShadow receiveShadow />
          <mesh geometry={PLANE} material={felt} position={[0, geo.topY + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[geo.hx * 2 - 0.07, geo.hz * 2 - 0.07, 1]} receiveShadow />
        </>
      )}
      {legs.map((lz) => (
        <group key={lz} position={[0, 0, lz]}>
          <mesh geometry={cyl(0.055, 0.065, geo.topY - slab, 12)} material={MAT.walnut} position={[0, (geo.topY - slab) / 2, 0]} castShadow />
          <mesh geometry={cyl(0.2, 0.24, 0.04, 20)} material={MAT.walnut} position={[0, 0.02, 0]} receiveShadow />
        </group>
      ))}
    </group>
  )
}

interface TableProps {
  geo: TableGeo
  group?: Group
  mine: boolean
  /** 조이스틱으로 걷고 있어 자리에 없는 일행 id (내 테이블) */
  awayId?: string
  /** 지금 합석 중 (isJoined) */
  joined?: boolean
  onPick: (groupId: string) => void
}

function FloorTableImpl({ geo, group, mine, awayId, joined, onPick }: TableProps) {
  const solo = !!group
  const members = group?.members ?? []
  const known = members.length
  const males = members.filter((m) => m.gender === '남').length
  const glowR = reach(geo.block) + 0.35
  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!group) return
    e.stopPropagation()
    if (e.delta > 8) return
    onPick(group.id)
  }
  const cushionColor = mine ? COLORS.gold : solo ? COLORS.berry : '#f3d9c9'
  return (
    <group position={[geo.x, 0, geo.z]}>
      {solo && (
        <mesh geometry={DISC} material={glowMaterial(mine ? COLORS.gold : COLORS.berry, mine ? 0.6 : 0.5)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} scale={glowR} />
      )}
      {mine && <mesh geometry={RING} material={ringMaterial(COLORS.goldDeep, 0.95)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]} scale={glowR * 0.82} />}
      <group
        onClick={click}
        onPointerOver={solo ? () => (document.body.style.cursor = 'pointer') : undefined}
        onPointerOut={solo ? () => (document.body.style.cursor = '') : undefined}
      >
        <TableBody geo={geo} />
        {geo.seats.map((seat, i) => (
          <Stool key={i} x={seat.x} z={seat.z} lift={geo.lift} color={cushionColor} />
        ))}
        {members.slice(0, geo.seats.length).map((m, i) => {
          const seat = geo.seats[i]
          if (!seat || m.id === awayId) return null
          return (
            <group key={m.id} position={[seat.x, geo.lift, seat.z]} rotation={[0, seat.yaw, 0]}>
              <Avatar3D outfit={m.outfit} gender={m.gender} pose="sit" seat={false} scale={AV} idle />
            </group>
          )
        })}
      </group>
      {solo && group && (
        <Html position={[0, geo.topY + geo.lift + 1.05, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
          <button
            type="button"
            className={mine ? `${s.badge} ${s.badgeMine}` : s.badge}
            style={{ pointerEvents: 'auto' }}
            onClick={() => onPick(group.id)}
            aria-label={`${group.tableNo}번 테이블, ${mine ? '우리 테이블' : known ? `남 ${males}명 여 ${known - males}명` : '인원 미정'}${joined ? ', 합석 중' : ''}. 눌러서 보기`}
          >
            <span className={s.badgeNo}>{group.tableNo}</span>
            <span className={known || mine ? s.badgeText : `${s.badgeText} ${s.badgeUnknown}`}>
              {mine ? '우리 테이블' : known ? `${known}명` : '인원 미정'}
            </span>
            {!mine && known > 0 && (
              <span className={s.badgeDots} aria-hidden>
                {members.slice(0, 6).map((m) => (
                  <i key={m.id} className={m.gender === '남' ? s.dotM : s.dotF} />
                ))}
              </span>
            )}
            {joined && (
              <span className={s.badgeJoined} aria-hidden>
                합석 중
              </span>
            )}
          </button>
        </Html>
      )}
    </group>
  )
}

export const FloorTable = memo(FloorTableImpl)
