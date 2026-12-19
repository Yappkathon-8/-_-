// 3D 매장 공용 조각 — 지오메트리 캐시, 나무·펠트 재질, 색, 움직임 줄이기 설정.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { knitTexture, plainMaterial } from '../../three/AvatarFabric'
import { feltTexture } from './textures'

export const COLORS = {
  berry: '#d63447',
  berryDeep: '#b02538',
  gold: '#ffc447',
  goldDeep: '#ffad1f',
  pine: '#2e7a57',
  walnut: '#8b5a3c',
  honey: '#d9a066',
  cream: '#fff3e6',
  cocoa: '#3b2119',
} as const

const geos = new Map<string, THREE.BufferGeometry>()

function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geos.get(key)
  if (!g) {
    g = make()
    geos.set(key, g)
  }
  return g
}

const k3 = (n: number) => n.toFixed(3)

/** 모서리가 둥근 상자 (같은 치수면 공유) */
export function rbox(w: number, h: number, d: number, r = 0.04, seg = 3): THREE.BufferGeometry {
  return geo(`rb:${k3(w)}:${k3(h)}:${k3(d)}:${r}:${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, r))
}

/** 원기둥 (같은 치수면 공유) */
export function cyl(rTop: number, rBottom: number, h: number, seg = 24): THREE.BufferGeometry {
  return geo(`cy:${k3(rTop)}:${k3(rBottom)}:${k3(h)}:${seg}`, () => new THREE.CylinderGeometry(rTop, rBottom, h, seg))
}

export const BALL = new THREE.SphereGeometry(1, 18, 14)
export const BALL_LO = new THREE.SphereGeometry(1, 10, 8)
export const DISC = new THREE.CircleGeometry(1, 48)
export const RING = new THREE.RingGeometry(0.93, 1, 64)

export const MAT = {
  walnut: plainMaterial(COLORS.walnut, 0.62),
  base: plainMaterial('#7a4a32', 0.7),
  honey: plainMaterial(COLORS.honey, 0.58),
  wallSide: plainMaterial('#fbe7dc', 0.9),
  pine: plainMaterial(COLORS.pine, 0.85),
  cream: plainMaterial('#fff6ee', 0.7),
  soot: plainMaterial('#3b2119', 0.95),
  log: plainMaterial('#6b3f26', 0.9),
  wax: plainMaterial('#fff4e0', 0.5),
  flame: new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false }),
  flameCore: new THREE.MeshBasicMaterial({ color: '#fff1b8', toneMapped: false }),
  fur: new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 1,
    sheen: 1,
    sheenRoughness: 0.3,
    sheenColor: new THREE.Color('#ffffff'),
  }),
}

/** 매장 의자 방석 (니트, 인스턴스 색과 곱해진다) */
export const CUSHION_MAT = new THREE.MeshPhysicalMaterial({
  color: '#ffffff',
  roughness: 0.95,
  sheen: 1,
  sheenRoughness: 0.5,
  sheenColor: new THREE.Color('#ffffff'),
})

let cushionReady = false
export function cushionMaterial(): THREE.MeshPhysicalMaterial {
  if (!cushionReady) {
    CUSHION_MAT.map = knitTexture(5, 2)
    CUSHION_MAT.needsUpdate = true
    cushionReady = true
  }
  return CUSHION_MAT
}

const felts = new Map<string, THREE.MeshPhysicalMaterial>()
/** 바느질선이 있는 펠트 상판 */
export function feltMaterial(round: boolean, aspect: number): THREE.MeshPhysicalMaterial {
  const key = `${round}:${aspect.toFixed(2)}`
  let m = felts.get(key)
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({
      map: feltTexture(round, aspect),
      roughness: 0.98,
      sheen: 0.7,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#ffffff'),
    })
    felts.set(key, m)
  }
  return m
}

let reduced: boolean | undefined
/** prefers-reduced-motion — 켜져 있으면 반짝임·깜빡임·카메라 이동을 줄인다 */
export function calm(): boolean {
  if (reduced === undefined) {
    reduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  return reduced
}

/** 겹치지 않게 흩뜨릴 때 쓰는 0~1 해시 */
export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
