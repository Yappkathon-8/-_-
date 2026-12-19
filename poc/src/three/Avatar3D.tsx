// 착장 아바타 3D (성빈 S9: 상의 니트·반팔·코트 + 색상, 머플러·볼캡만. three.js 로 렌더링).
// 폭닥폭닥 봉제 인형 같은 2등신 — 큰 머리(키의 약 45%), 동그란 몸, 짧은 팔다리, 수놓은 얼굴.
// 니트 = 노르딕 띠 + 고무단, 반팔 = 짧은 소매 + 맨팔, 코트 = 긴 기장 + 토글 단추. 머플러·볼캡·없음.
// <Canvas> 안에서만 쓸 것. 키는 약 1.6 단위, 발바닥 y = 0.
//
//   <Avatar3D outfit={member.outfit} pose="sit" highlight />
//   <Avatar3D outfit={member.outfit} pose="sit" seat={false} />   // 의자를 따로 그리는 장면(3D 매장)

import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { memo, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Outfit } from '../domain/types'
import { fabric, faceMaterial, glowMaterial, luminance, nordicMaterial, plainMaterial, ringMaterial, shade, STOOL } from './AvatarFabric'

export interface Avatar3DProps {
  outfit: Outfit
  pose?: 'stand' | 'sit' | 'walk'
  scale?: number
  /** 발밑에 빛나는 링 (내 아바타·선택된 아바타). 문자열이면 그 색 */
  highlight?: boolean | string
  /** 숨 쉬듯 살짝 움직임 */
  idle?: boolean
  onClick?: (e: ThreeEvent<MouseEvent>) => void
  /** sit 일 때 방석 의자를 같이 그린다 (기본 true). 의자를 따로 그리는 장면이면 false */
  seat?: boolean
  /** 그림자 드리우기 (기본 true) */
  shadow?: boolean
  /** 2.5차 수정사항: 남녀 구분 — 여자는 어깨까지 오는 긴 머리와 리본, 남자는 짧은 머리 */
  gender?: '남' | '여'
}

/** 인원·착장을 아직 정하지 않은 테이블의 기본 착장 (예: 일행 정보가 없을 때 3D 매장에서 걷는 내 아바타) */
export const DEFAULT_OUTFIT: Outfit = {
  top: '니트',
  topColor: '#f3e3d3',
  acc: '머플러',
  accColor: '#d63447',
  skin: '#f6d3bd',
  hair: '#4a2b22',
}

/** 키 (scale 1 기준) */
export const AVATAR_HEIGHT = 1.6
/** sit 포즈에서 방석 윗면 높이 (scale 1 기준) — 의자를 따로 그릴 때 이 높이에 맞춘다 */
export const AVATAR_SEAT_Y = STOOL.seatY

const HIP_Y = 0.3
const HEAD_Y = 1.215
const SIT_LIFT = STOOL.seatY + 0.05 - HIP_Y

const PANTS = '#4b587a'
const SHOES = '#6e4536'
const TOGGLE = '#f6e6cc'
const WOOD = '#8b5a3c'
const CUSHION = '#d63447'
const GOLD = '#ffc447'

const v2 = (r: number, y: number) => new THREE.Vector2(r, y)

/** 니트·반팔 몸통 옆모습 (반지름, 높이) — 아래가 통통한 방울 모양 */
const BODY = [
  v2(0.001, 0.235), v2(0.12, 0.237), v2(0.2, 0.25), v2(0.255, 0.285), v2(0.283, 0.34), v2(0.293, 0.41), v2(0.288, 0.49),
  v2(0.272, 0.57), v2(0.25, 0.65), v2(0.222, 0.72), v2(0.185, 0.78), v2(0.14, 0.83), v2(0.09, 0.862), v2(0.001, 0.875),
]
/** 코트 — 기장이 길고 아래가 퍼진다 */
const COAT = [
  v2(0.001, 0.115), v2(0.16, 0.117), v2(0.27, 0.135), v2(0.318, 0.18), v2(0.322, 0.26), v2(0.31, 0.36), v2(0.298, 0.45),
  v2(0.283, 0.54), v2(0.264, 0.62), v2(0.24, 0.69), v2(0.212, 0.75), v2(0.178, 0.8), v2(0.135, 0.84), v2(0.09, 0.865), v2(0.001, 0.878),
]

function radiusAt(pts: THREE.Vector2[], y: number): number {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if (y <= b.y) {
      const t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y || 1)))
      return a.x + (b.x - a.x) * t
    }
  }
  return pts[pts.length - 1].x
}

function slice(pts: THREE.Vector2[], y0: number, y1: number, k: number, n = 7) {
  return Array.from({ length: n }, (_, i) => {
    const y = y0 + ((y1 - y0) * i) / (n - 1)
    return v2(radiusAt(pts, y) * k, y)
  })
}

function heartGeometry() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.045)
  s.bezierCurveTo(-0.062, -0.004, -0.05, 0.048, 0, 0.022)
  s.bezierCurveTo(0.05, 0.048, 0.062, -0.004, 0, -0.045)
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 10,
  })
  g.center()
  return g
}

/** 모든 아바타가 같이 쓰는 지오메트리 (한 번만 만든다) */
const G = {
  head: new THREE.SphereGeometry(1, 32, 24),
  ball: new THREE.SphereGeometry(1, 14, 10),
  hair: new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
  crown: new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
  brim: new THREE.CylinderGeometry(0.25, 0.25, 0.028, 24, 1, false, -Math.PI / 2, Math.PI),
  body: new THREE.LatheGeometry(BODY, 32),
  coat: new THREE.LatheGeometry(COAT, 32),
  band: new THREE.LatheGeometry(slice(BODY, 0.47, 0.61, 1.018), 32),
  hem: new THREE.TorusGeometry(radiusAt(BODY, 0.262) + 0.004, 0.04, 10, 40),
  collar: new THREE.TorusGeometry(0.112, 0.046, 10, 30),
  coatCollar: new THREE.TorusGeometry(0.15, 0.056, 10, 30),
  leg: new THREE.CapsuleGeometry(0.085, 0.09, 6, 14),
  arm: new THREE.CapsuleGeometry(0.066, 0.13, 6, 14),
  scarf: new THREE.TorusGeometry(0.185, 0.082, 12, 32),
  tail: new THREE.CapsuleGeometry(0.068, 0.2, 4, 12),
  toggle: new THREE.CapsuleGeometry(0.02, 0.07, 3, 8),
  curl: new THREE.TorusGeometry(0.055, 0.02, 8, 18, Math.PI * 1.35),
  longHair: new THREE.CapsuleGeometry(0.3, 0.26, 8, 24),
  lock: new THREE.CapsuleGeometry(0.07, 0.2, 6, 12),
  heart: heartGeometry(),
  ring: new THREE.RingGeometry(0.34, 0.42, 48),
  glow: new THREE.CircleGeometry(0.78, 40),
  post: new THREE.CylinderGeometry(STOOL.postR, STOOL.postR * 1.15, 1, 12),
  foot: new THREE.CylinderGeometry(STOOL.footR * 0.9, STOOL.footR, STOOL.footH, 24),
}

/** 코트 토글 단추 자리 */
const TOGGLES = [0.64, 0.5, 0.36].map((y) => ({ y, z: radiusAt(COAT, y) + 0.008 }))
const HEART_Z = Math.sqrt(Math.max(0, radiusAt(BODY, 0.6) ** 2 - 0.09 ** 2)) + 0.006

const SIDES = [-1, 1] as const

function setCursor(v: string) {
  document.body.style.cursor = v
}

/** 방석 의자 (sit 포즈 기본) */
function Stool({ shadow }: { shadow: boolean }) {
  const postH = STOOL.seatY - STOOL.cushionH - STOOL.footH + 0.01
  return (
    <group>
      <mesh
        geometry={G.ball}
        material={fabric('knit', CUSHION)}
        position={[0, STOOL.seatY - STOOL.cushionH, 0]}
        scale={[STOOL.cushionR, STOOL.cushionH, STOOL.cushionR]}
        castShadow={shadow}
      />
      <mesh
        geometry={G.post}
        material={plainMaterial(WOOD, 0.7)}
        position={[0, STOOL.footH + postH / 2, 0]}
        scale={[1, postH, 1]}
        castShadow={shadow}
      />
      <mesh geometry={G.foot} material={plainMaterial(WOOD, 0.7)} position={[0, STOOL.footH / 2, 0]} />
    </group>
  )
}

const BOW = '#e0282e'

function Avatar3DImpl({ outfit, pose = 'stand', scale = 1, highlight, idle = true, onClick, seat = true, shadow = true, gender }: Avatar3DProps) {
  const female = gender === '여'
  const root = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const [seed] = useState(() => Math.random() * 100)

  const { top, topColor, acc, accColor, skin, hair } = outfit
  const m = useMemo(() => {
    const light = luminance(topColor) > 0.6
    return {
      top: fabric(top === '니트' ? 'knit' : top === '코트' ? 'wool' : 'cotton', topColor),
      rib: fabric('rib', topColor),
      trim: fabric(top === '코트' ? 'wool' : 'cotton', shade(topColor, -0.16)),
      nordic: nordicMaterial(topColor),
      heart: fabric('cotton', light ? shade(topColor, -0.45) : shade(topColor, 0.62)),
      skin: fabric('skin', skin),
      face: faceMaterial(skin),
      hair: fabric('hair', hair),
      acc: fabric('plush', accColor),
      accRib: fabric('rib', accColor),
      pants: fabric('denim', PANTS),
      shoes: plainMaterial(SHOES, 0.55),
      toggle: plainMaterial(TOGGLE, 0.5),
      bow: fabric('plush', BOW),
    }
  }, [top, topColor, skin, hair, accColor])

  const sitting = pose === 'sit'
  const walking = pose === 'walk'

  useFrame(({ clock }) => {
    const r = root.current
    const to = torso.current
    const h = head.current
    const ll = legL.current
    const lr = legR.current
    const al = armL.current
    const ar = armR.current
    if (!r || !to || !h || !ll || !lr || !al || !ar) return
    const t = clock.elapsedTime + seed
    if (walking) {
      // 뒤뚱뒤뚱
      const w = t * 10
      const s = Math.sin(w)
      ll.rotation.x = s * 0.6
      lr.rotation.x = -s * 0.6
      al.rotation.x = -s * 0.55
      ar.rotation.x = s * 0.55
      r.position.y = Math.abs(Math.cos(w)) * 0.045
      r.rotation.z = s * 0.085
      to.scale.set(1, 1 - Math.abs(s) * 0.025, 1)
      h.rotation.z = -s * 0.06
      h.rotation.x = 0
    } else {
      const b = idle ? Math.sin(t * 2.2) : 0
      const legRest = sitting ? -1.45 : 0
      const kick = sitting && idle ? 0.12 : 0
      ll.rotation.x = legRest + Math.sin(t * 2.6) * kick
      lr.rotation.x = legRest + Math.sin(t * 2.6 + 1.7) * kick
      const armRest = sitting ? -0.5 : 0
      const sway = idle ? Math.sin(t * 1.4) * 0.05 : 0
      al.rotation.x = armRest + sway
      ar.rotation.x = armRest - sway
      r.position.y = sitting ? SIT_LIFT : 0
      r.rotation.z = 0
      to.scale.set(1 + b * 0.012, 1 + b * 0.022, 1 + b * 0.012)
      h.rotation.z = idle ? Math.sin(t * 0.8) * 0.06 : 0
      h.rotation.x = idle ? Math.sin(t * 1.1) * 0.025 : 0
    }
    const rg = ring.current
    if (rg) {
      const k = 1 + Math.sin(t * 3) * 0.05
      rg.scale.set(k, k, 1)
    }
  })

  const isKnit = top === '니트'
  const isTee = top === '반팔'
  const isCoat = top === '코트'
  const hasScarf = acc === '머플러'
  const hasCap = acc === '볼캡'
  const ringColor = typeof highlight === 'string' ? highlight : GOLD

  return (
    <group
      scale={scale}
      onClick={onClick}
      onPointerOver={
        onClick
          ? (e) => {
              e.stopPropagation()
              setCursor('pointer')
            }
          : undefined
      }
      onPointerOut={onClick ? () => setCursor('') : undefined}
    >
      {highlight && (
        <group position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={G.glow} material={glowMaterial(ringColor, 0.5)} renderOrder={1} />
          <mesh ref={ring} geometry={G.ring} material={ringMaterial(ringColor)} renderOrder={2} />
        </group>
      )}
      {sitting && seat && <Stool shadow={shadow} />}

      <group ref={root} position={[0, sitting ? SIT_LIFT : 0, 0]}>
        {/* 다리 — 짧고 통통하게, 동그란 신발 */}
        {SIDES.map((side) => (
          <group key={side} ref={side < 0 ? legL : legR} position={[side * 0.105, HIP_Y, 0]}>
            <mesh geometry={G.leg} material={m.pants} position={[0, -0.13, 0]} />
            <mesh
              geometry={G.ball}
              material={m.shoes}
              position={[0, -0.255, 0.035]}
              scale={[0.092, 0.06, 0.128]}
              castShadow={shadow}
            />
          </group>
        ))}

        <group ref={torso}>
          {/* 몸통 (상의) */}
          <mesh geometry={isCoat ? G.coat : G.body} material={m.top} castShadow={shadow} />

          {isKnit && (
            <>
              {/* 노르딕 띠 + 고무단 밑단 + 목 시보리 */}
              <mesh geometry={G.band} material={m.nordic} />
              <mesh geometry={G.hem} material={m.rib} position={[0, 0.262, 0]} rotation={[Math.PI / 2, 0, 0]} />
              {!hasScarf && (
                <mesh geometry={G.collar} material={m.rib} position={[0, 0.848, 0]} rotation={[Math.PI / 2, 0, 0]} />
              )}
            </>
          )}

          {isTee && (
            <>
              <mesh
                geometry={G.hem}
                material={m.trim}
                position={[0, 0.258, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                scale={[1, 1, 0.5]}
              />
              {/* 가슴의 작은 하트 프린트 */}
              <mesh geometry={G.heart} material={m.heart} position={[-0.09, 0.6, HEART_Z]} rotation={[0, -0.33, 0]} />
            </>
          )}

          {isCoat && (
            <>
              {TOGGLES.map((tg) => (
                <mesh key={tg.y} geometry={G.toggle} material={m.toggle} position={[0, tg.y, tg.z]} rotation={[0, 0, Math.PI / 2]} />
              ))}
              {!hasScarf && (
                <mesh geometry={G.coatCollar} material={m.trim} position={[0, 0.835, 0.01]} rotation={[Math.PI / 2 - 0.15, 0, 0]} />
              )}
            </>
          )}

          {/* 팔 — 반팔이면 맨팔 + 봉긋한 소매 */}
          {SIDES.map((side) => (
            <group key={side} ref={side < 0 ? armL : armR} position={[side * 0.215, 0.75, 0]} rotation={[0, 0, side * 0.42]}>
              <mesh geometry={G.arm} material={isTee ? m.skin : m.top} position={[0, -0.12, 0]} />
              {isTee && <mesh geometry={G.ball} material={m.top} position={[0, -0.025, 0]} scale={[0.098, 0.088, 0.098]} />}
              <mesh geometry={G.ball} material={m.skin} position={[0, -0.25, 0]} scale={0.072} />
            </group>
          ))}

          {/* 머플러 — 두툼한 고무단 + 앞으로 늘어진 꼬리 */}
          {hasScarf && (
            <>
              <mesh geometry={G.scarf} material={m.accRib} position={[0, 0.86, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.9]} />
              <mesh geometry={G.tail} material={m.accRib} position={[0.1, 0.69, 0.232]} rotation={[-0.34, 0, -0.1]} scale={[1, 1, 0.45]} />
            </>
          )}

          {/* 머리 — 키의 약 45% */}
          <group ref={head} position={[0, HEAD_Y, 0]}>
            <mesh geometry={G.head} material={m.face} scale={[0.37, 0.35, 0.35]} castShadow={shadow} />
            <mesh geometry={G.hair} material={m.hair} scale={[0.385, 0.37, 0.37]} rotation={[-0.38, 0, 0]} position={[0, 0.012, -0.008]} />
            {female ? (
              <>
                {/* 여자: 어깨까지 내려오는 뒷머리 + 얼굴 옆머리 + 리본 */}
                <mesh geometry={G.longHair} material={m.hair} position={[0, -0.17, -0.13]} scale={[1.13, 1, 0.8]} castShadow={shadow} />
                {SIDES.map((side) => (
                  <mesh key={side} geometry={G.lock} material={m.hair} position={[side * 0.29, -0.13, 0.09]} rotation={[0.12, 0, side * 0.1]} scale={[1, 1, 0.8]} />
                ))}
                {!hasCap && (
                  <group position={[0.2, 0.25, 0.19]} rotation={[0.3, 0.45, -0.45]}>
                    {SIDES.map((side) => (
                      <mesh key={side} geometry={G.ball} material={m.bow} position={[side * 0.06, 0, 0]} rotation={[0, 0, side * 0.5]} scale={[0.07, 0.05, 0.035]} />
                    ))}
                    <mesh geometry={G.ball} material={m.bow} scale={0.03} />
                  </group>
                )}
              </>
            ) : (
              !hasCap && <mesh geometry={G.curl} material={m.hair} position={[0.01, 0.41, -0.03]} rotation={[0, 0.4, -Math.PI / 2]} />
            )}
            {hasCap && (
              <>
                <mesh geometry={G.crown} material={m.acc} scale={[0.395, 0.36, 0.39]} rotation={[-0.2, 0, 0]} position={[0, 0.035, -0.01]} />
                <mesh geometry={G.brim} material={m.acc} position={[0, 0.085, 0.19]} rotation={[0.12, 0, 0]} />
                <mesh geometry={G.ball} material={m.acc} position={[0, 0.39, -0.08]} scale={0.03} />
              </>
            )}
          </group>
        </group>
      </group>
    </group>
  )
}

export const Avatar3D = memo(Avatar3DImpl)
