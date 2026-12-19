// 트리가 놓인 포근한 방 — 원목 마루, 줄무늬 벽지, 크림색 몰딩. 카메라가 어느 쪽으로 돌아도 방 안이다.
// mood='night' 면 따뜻한 술집 — 벽돌 벽, 줄전구, 짙은 원목 마루, 황동 몰딩.

import { useMemo } from 'react'
import * as THREE from 'three'
import { wallpaperTexture, woodTexture } from './TreeKit'

export const ROOM_RADIUS = 13

export function TreeRoom({ mood = 'day' }: { mood?: 'day' | 'night' }) {
  const night = mood === 'night'
  const floor = useMemo(() => woodTexture(night), [night])
  const wall = useMemo(() => wallpaperTexture(night), [night])
  const R = ROOM_RADIUS
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[R, 72]} />
        <meshStandardMaterial map={floor} roughness={0.82} />
      </mesh>
      {/* 벽지 */}
      <mesh position={[0, 7, 0]}>
        <cylinderGeometry args={[R, R, 14, 72, 1, true]} />
        <meshStandardMaterial map={wall} side={THREE.BackSide} roughness={1} />
      </mesh>
      {/* 아랫벽 판넬 */}
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[R - 0.04, R - 0.04, 1.4, 72, 1, true]} />
        <meshStandardMaterial color={night ? '#3a1d10' : '#e9d9c6'} side={THREE.BackSide} roughness={0.9} />
      </mesh>
      {/* 크림색 몰딩 */}
      <mesh position={[0, 1.42, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R - 0.06, 0.07, 8, 120]} />
        <meshStandardMaterial color={night ? '#b8863b' : '#fff4ea'} metalness={night ? 0.6 : 0} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R - 0.06, 0.06, 8, 120]} />
        <meshStandardMaterial color={night ? '#2a140a' : '#fff4ea'} roughness={0.7} />
      </mesh>
    </group>
  )
}
