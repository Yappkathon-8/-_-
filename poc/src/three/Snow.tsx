// 내리는 눈 — 솜뭉치처럼 둥글고 보송한 눈송이가 살랑살랑 떨어진다. <Canvas> 안에서 쓴다.
// 눈송이 모양은 캔버스로 그린 부드러운 스프라이트(에셋 다운로드 없음). 큰 송이·작은 송이 두 겹.
//
//   <Snow count={300} area={[12, 8, 12]} size={0.07} />

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { flakeTexture, hash01, useReducedMotion } from './TreeKit'

interface SnowProps {
  count?: number
  /** 눈이 내리는 상자 [가로, 높이, 세로] — 가운데 기준 */
  area?: [number, number, number]
  /** 작은 송이 크기 (큰 송이는 두 배쯤) */
  size?: number
  color?: string
  opacity?: number
}

interface Layer {
  geo: THREE.BufferGeometry
  speed: Float32Array
  phase: Float32Array
  n: number
}

function makeLayer(n: number, w: number, h: number, d: number, seed: number): Layer {
  const pos = new Float32Array(n * 3)
  const speed = new Float32Array(n)
  const phase = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (hash01(i * 3.1 + seed) - 0.5) * w
    pos[i * 3 + 1] = hash01(i * 5.7 + seed) * h
    pos[i * 3 + 2] = (hash01(i * 7.3 + seed) - 0.5) * d
    speed[i] = 0.18 + hash01(i * 1.9 + seed) * 0.32
    phase[i] = hash01(i * 2.3 + seed) * Math.PI * 2
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  return { geo, speed, phase, n }
}

export function Snow({ count = 400, area = [14, 9, 10], size = 0.06, color = '#ffffff', opacity = 0.9 }: SnowProps) {
  const still = useReducedMotion()
  const [w, h, d] = area
  const big = Math.round(count * 0.3)
  const layers = useMemo(() => [makeLayer(count - big, w, h, d, 1), makeLayer(big, w, h, d, 2)], [count, big, w, h, d])
  useEffect(() => () => layers.forEach((l) => l.geo.dispose()), [layers])
  const time = useRef(0)

  useFrame((_, dt) => {
    if (still) return
    const step = Math.min(dt, 0.05)
    time.current += step
    const t = time.current
    layers.forEach((l, li) => {
      const attr = l.geo.getAttribute('position') as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      const fall = li === 1 ? 0.8 : 1
      for (let i = 0; i < l.n; i++) {
        const k = i * 3
        arr[k + 1] -= l.speed[i] * fall * step
        arr[k] += Math.sin(t * 0.7 + l.phase[i]) * 0.12 * step
        arr[k + 2] += Math.cos(t * 0.55 + l.phase[i] * 1.3) * 0.08 * step
        if (arr[k + 1] < 0) {
          arr[k + 1] = h
          arr[k] = (hash01(i + t) - 0.5) * w
        }
      }
      attr.needsUpdate = true
    })
  })

  const map = flakeTexture()
  return (
    <group>
      {layers.map((l, i) => (
        <points key={i} geometry={l.geo} frustumCulled={false}>
          <pointsMaterial
            map={map}
            color={color}
            size={size * (i === 1 ? 4.2 : 2.4)}
            sizeAttenuation
            transparent
            opacity={i === 1 ? opacity : opacity * 0.85}
            depthWrite={false}
            alphaTest={0.01}
          />
        </points>
      ))}
    </group>
  )
}
