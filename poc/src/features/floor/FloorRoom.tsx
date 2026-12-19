// 3D 매장의 방 — 꿀색 마루 디오라마 받침, 잘라 낸 벽 두 개(뒷벽·왼쪽 벽, 인형의 집처럼),
// 벽난로·양말·리스, 눈 오는 창문, 바 카운터, 산타 모자 털 테두리, 캔디케인 기둥에 건 꼬마전구, 따뜻한 조명.

import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { fabric, glowTexture } from '../../three/AvatarFabric'
import { BALL, BALL_LO, calm, COLORS, cyl, hash, MAT, rbox } from './kit'
import type { RoomLayout } from './layout'
import { brickTexture, candyTexture, wallpaperTexture, windowTexture, woodTexture } from './textures'

// ───────────────────────── 조명 ─────────────────────────

function Lights() {
  return (
    <>
      <hemisphereLight args={['#fff3e6', '#c98f66', 1.15]} />
      <directionalLight
        position={[5.5, 11, 7.5]}
        intensity={2.05}
        color="#ffe5c8"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-camera-near={2}
        shadow-camera-far={34}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
        shadow-radius={4}
      />
      {/* 앞쪽에서 들어오는 분홍빛 보조광 */}
      <directionalLight position={[-6, 6, 10]} intensity={0.35} color="#ffd9e0" />
    </>
  )
}

// ───────────────────────── 바닥·벽 ─────────────────────────

function FloorBase({ room }: { room: RoomLayout }) {
  const w = room.maxX - room.minX
  const d = room.maxZ - room.minZ
  const cx = (room.minX + room.maxX) / 2
  const cz = (room.minZ + room.maxZ) / 2
  const floorMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: woodTexture(w / 2.25, d / 2.25), roughness: 0.7 }),
    [w, d],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} material={floorMat} receiveShadow>
        <planeGeometry args={[w, d]} />
      </mesh>
      {/* 디오라마 받침 (호두나무) */}
      <mesh geometry={rbox(w + 0.36, 0.38, d + 0.36, 0.1)} material={MAT.base} position={[cx, -0.2, cz]} receiveShadow />
    </group>
  )
}

function Walls({ room }: { room: RoomLayout }) {
  const { minX, maxX, minZ, maxZ, wallH, wallT } = room
  const backLen = maxX - minX + wallT
  const leftLen = maxZ - minZ
  const mats = useMemo(() => {
    const paperBack = new THREE.MeshStandardMaterial({ map: wallpaperTexture(backLen, wallH), roughness: 0.95 })
    const paperLeft = new THREE.MeshStandardMaterial({ map: wallpaperTexture(leftLen, wallH), roughness: 0.95 })
    const side = MAT.wallSide
    // BoxGeometry 면 순서: +x, -x, +y, -y, +z, -z
    return {
      back: [side, side, side, side, paperBack, side],
      left: [paperLeft, side, side, side, side, side],
    }
  }, [backLen, leftLen, wallH])
  const railY = 0.66
  return (
    <group>
      <mesh position={[(minX - wallT + maxX) / 2, wallH / 2, minZ - wallT / 2]} material={mats.back} castShadow receiveShadow>
        <boxGeometry args={[backLen, wallH, wallT]} />
      </mesh>
      <mesh position={[minX - wallT / 2, wallH / 2, (minZ + maxZ) / 2]} material={mats.left} castShadow receiveShadow>
        <boxGeometry args={[wallT, wallH, leftLen]} />
      </mesh>
      {/* 솔잎색 징두리 + 크림 몰딩 */}
      <mesh geometry={rbox(maxX - minX, railY, 0.05, 0.02, 2)} material={MAT.pine} position={[(minX + maxX) / 2, railY / 2, minZ + 0.025]} receiveShadow />
      <mesh geometry={rbox(0.05, railY, leftLen, 0.02, 2)} material={MAT.pine} position={[minX + 0.025, railY / 2, (minZ + maxZ) / 2]} receiveShadow />
      <mesh geometry={rbox(maxX - minX, 0.05, 0.08, 0.02, 2)} material={MAT.cream} position={[(minX + maxX) / 2, railY, minZ + 0.04]} />
      <mesh geometry={rbox(0.08, 0.05, leftLen, 0.02, 2)} material={MAT.cream} position={[minX + 0.04, railY, (minZ + maxZ) / 2]} />
    </group>
  )
}

/** 산타 모자 털 테두리 — 벽 윗단과 디오라마 앞·오른쪽 가장자리를 보송한 털 방울로 두른다 */
function FurTrim({ room }: { room: RoomLayout }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const items = useMemo(() => {
    const { minX, maxX, minZ, maxZ, wallH, wallT } = room
    const segs: [number, number, number, number, number, number, number][] = [
      // ax, az, bx, bz, y, 크기, 간격
      [minX - wallT, minZ - wallT / 2, maxX + 0.02, minZ - wallT / 2, wallH + 0.03, 0.12, 0.12],
      [minX - wallT / 2, minZ - wallT / 2, minX - wallT / 2, maxZ + 0.02, wallH + 0.03, 0.12, 0.12],
      [minX - 0.18, maxZ + 0.2, maxX + 0.2, maxZ + 0.2, 0.01, 0.14, 0.14],
      [maxX + 0.2, minZ - 0.18, maxX + 0.2, maxZ + 0.2, 0.01, 0.14, 0.14],
    ]
    const list: { x: number; y: number; z: number; s: number }[] = []
    let k = 0
    for (const [ax, az, bx, bz, y, size, step] of segs) {
      const len = Math.hypot(bx - ax, bz - az)
      const n = Math.max(2, Math.round(len / step))
      for (let i = 0; i <= n; i++) {
        const u = i / n
        k++
        list.push({
          x: ax + (bx - ax) * u + (hash(k) - 0.5) * 0.035,
          y: y + (hash(k * 7.1) - 0.5) * 0.03,
          z: az + (bz - az) * u + (hash(k * 3.7) - 0.5) * 0.035,
          s: size * (0.85 + hash(k * 11.3) * 0.35),
        })
      }
    }
    return list
  }, [room])

  useLayoutEffect(() => {
    const im = ref.current
    if (!im) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    items.forEach((it, i) => {
      p.set(it.x, it.y, it.z)
      s.set(it.s, it.s * 0.9, it.s)
      im.setMatrixAt(i, m.compose(p, q, s))
    })
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
  }, [items])

  return <instancedMesh key={items.length} ref={ref} args={[BALL_LO, MAT.fur, items.length]} receiveShadow />
}

// ───────────────────────── 벽난로 (왼쪽 벽) ─────────────────────────

function Stocking({ z, color }: { z: number; color: string }) {
  const knit = fabric('knit', color)
  return (
    <group position={[0.7, 0.98, z]}>
      <mesh geometry={BALL} material={knit} position={[0, -0.08, 0]} scale={[0.07, 0.15, 0.08]} castShadow />
      <mesh geometry={BALL} material={knit} position={[0.06, -0.2, 0]} scale={[0.1, 0.06, 0.075]} />
      <mesh geometry={BALL} material={MAT.fur} position={[0, 0.06, 0]} scale={[0.09, 0.05, 0.095]} />
    </group>
  )
}

function Fireplace({ room }: { room: RoomLayout }) {
  const flames = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const brick = useMemo(() => new THREE.MeshStandardMaterial({ map: brickTexture(), roughness: 0.92 }), [])
  useFrame(({ clock }) => {
    if (calm()) return
    const t = clock.elapsedTime
    const f = flames.current
    if (f) f.scale.set(1, 1 + Math.sin(t * 9) * 0.07 + Math.sin(t * 13.7) * 0.05, 1)
    const l = light.current
    if (l) l.intensity = 3.2 + Math.sin(t * 8.3) * 0.35 + Math.sin(t * 15.1) * 0.25
  })
  return (
    <group position={[room.minX, 0, room.fireZ]}>
      {/* 기둥 둘 + 윗돌 + 그을린 안쪽 */}
      <mesh geometry={rbox(0.56, 1.12, 0.42, 0.05)} material={brick} position={[0.28, 0.56, -0.71]} castShadow receiveShadow />
      <mesh geometry={rbox(0.56, 1.12, 0.42, 0.05)} material={brick} position={[0.28, 0.56, 0.71]} castShadow receiveShadow />
      <mesh geometry={rbox(0.56, 0.4, 1.04, 0.05)} material={brick} position={[0.28, 0.92, 0]} castShadow receiveShadow />
      <mesh geometry={rbox(0.2, 0.74, 1.04, 0.03)} material={MAT.soot} position={[0.1, 0.37, 0]} />
      {/* 받침돌·선반 */}
      <mesh geometry={rbox(0.8, 0.07, 2.02, 0.03)} material={MAT.walnut} position={[0.4, 0.035, 0]} receiveShadow />
      <mesh geometry={rbox(0.7, 0.09, 2.1, 0.035)} material={MAT.walnut} position={[0.35, 1.165, 0]} castShadow receiveShadow />
      {/* 장작과 불꽃 */}
      <mesh geometry={cyl(0.05, 0.05, 0.5, 10)} material={MAT.log} position={[0.36, 0.12, -0.05]} rotation={[Math.PI / 2, 0, 0.25]} />
      <mesh geometry={cyl(0.045, 0.045, 0.45, 10)} material={MAT.log} position={[0.4, 0.12, 0.08]} rotation={[Math.PI / 2, 0, -0.3]} />
      <group ref={flames} position={[0.38, 0.14, 0]}>
        <mesh geometry={BALL} material={MAT.flame} position={[0, 0.16, 0]} scale={[0.09, 0.2, 0.2]} />
        <mesh geometry={BALL} material={MAT.flameCore} position={[0.03, 0.12, 0.03]} scale={[0.05, 0.12, 0.1]} />
      </group>
      <pointLight ref={light} position={[0.95, 0.5, 0]} color="#ff9a52" intensity={3.2} distance={6} decay={1.5} />
      {/* 양말 셋 */}
      <Stocking z={-0.62} color={COLORS.berry} />
      <Stocking z={0} color={COLORS.pine} />
      <Stocking z={0.62} color={COLORS.berry} />
      {/* 리스 */}
      <group position={[0.06, 1.44, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh material={fabric('plush', '#2f8a5e')} castShadow>
          <torusGeometry args={[0.15, 0.065, 12, 32]} />
        </mesh>
        <mesh geometry={BALL} material={fabric('plush', COLORS.berry)} position={[-0.05, -0.15, 0.06]} scale={[0.055, 0.04, 0.03]} />
        <mesh geometry={BALL} material={fabric('plush', COLORS.berry)} position={[0.05, -0.15, 0.06]} scale={[0.055, 0.04, 0.03]} />
        <mesh geometry={BALL} material={fabric('plush', COLORS.berryDeep)} position={[0, -0.15, 0.07]} scale={0.03} />
      </group>
    </group>
  )
}

// ───────────────────────── 창문·카운터 ─────────────────────────

function SnowWindow({ position, rotationY }: { position: [number, number, number]; rotationY: number }) {
  const pane = useMemo(() => new THREE.MeshBasicMaterial({ map: windowTexture(), toneMapped: false }), [])
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh geometry={rbox(1.06, 0.84, 0.07, 0.03)} material={MAT.cream} castShadow />
      <mesh position={[0, 0, 0.037]} material={pane}>
        <planeGeometry args={[0.92, 0.7]} />
      </mesh>
      <mesh geometry={rbox(0.04, 0.7, 0.03, 0.01, 2)} material={MAT.cream} position={[0, 0, 0.05]} />
      <mesh geometry={rbox(0.92, 0.04, 0.03, 0.01, 2)} material={MAT.cream} position={[0, 0, 0.05]} />
      <mesh geometry={BALL} material={MAT.fur} position={[0, -0.43, 0.06]} scale={[0.56, 0.06, 0.08]} />
    </group>
  )
}

const BOTTLES = ['#2e7a57', '#c9822b', '#b02538', '#3f8f6a', '#e0a33c']

function Counter({ room }: { room: RoomLayout }) {
  const [x0, x1] = room.counter
  const len = x1 - x0
  const bodies = useRef<THREE.InstancedMesh>(null)
  const necks = useRef<THREE.InstancedMesh>(null)
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.22, metalness: 0.05 }), [])
  useLayoutEffect(() => {
    const b = bodies.current
    const n = necks.current
    if (!b || !n) return
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    BOTTLES.forEach((col, i) => {
      const x = -len / 2 + 0.5 + i * 0.32
      const z = -0.12 + (i % 2) * 0.1
      b.setMatrixAt(i, m.makeTranslation(x, 1.06, z))
      n.setMatrixAt(i, m.makeTranslation(x, 1.24, z))
      b.setColorAt(i, c.set(col))
      n.setColorAt(i, c.set(col))
    })
    for (const im of [b, n]) {
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
      im.computeBoundingSphere()
    }
  }, [len])
  return (
    <group position={[(x0 + x1) / 2, 0, room.minZ + 0.34]}>
      <mesh geometry={rbox(len, 0.86, 0.6, 0.06)} material={MAT.honey} position={[0, 0.43, 0]} castShadow receiveShadow />
      <mesh geometry={rbox(len - 0.12, 0.12, 0.03, 0.015, 2)} material={fabric('knit', COLORS.berry)} position={[0, 0.6, 0.3]} />
      <mesh geometry={rbox(len + 0.14, 0.07, 0.74, 0.03)} material={MAT.walnut} position={[0, 0.895, 0]} castShadow receiveShadow />
      <instancedMesh ref={bodies} args={[cyl(0.055, 0.06, 0.26, 12), glass, BOTTLES.length]} castShadow />
      <instancedMesh ref={necks} args={[cyl(0.022, 0.03, 0.1, 10), glass, BOTTLES.length]} />
      {/* 머그 둘 */}
      <mesh geometry={cyl(0.06, 0.055, 0.12, 16)} material={MAT.cream} position={[len / 2 - 0.5, 0.99, 0.12]} castShadow />
      <mesh geometry={cyl(0.06, 0.055, 0.12, 16)} material={fabric('knit', COLORS.pine)} position={[len / 2 - 0.75, 0.99, 0.05]} castShadow />
    </group>
  )
}

// ───────────────────────── 캔디케인 기둥 + 꼬마전구 ─────────────────────────

function CandyCane({ x, z }: { x: number; z: number }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: candyTexture(), roughness: 0.35 }), [])
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={cyl(0.06, 0.06, 2, 16)} material={mat} position={[0, 1, 0]} castShadow />
      <mesh material={mat} position={[0, 2, 0.16]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[0.16, 0.06, 12, 24, Math.PI]} />
      </mesh>
      <mesh geometry={BALL} material={MAT.fur} position={[0, 0.04, 0]} scale={[0.17, 0.08, 0.17]} />
    </group>
  )
}

const BULB_COLORS = ['#ffd27a', '#fff1cf', '#ff8c7a', '#ff5d73', '#ffc447', '#9ee59a']
const BULB = new THREE.SphereGeometry(1, 10, 8)
const BULB_MAT = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
const WIRE_MAT = new THREE.MeshStandardMaterial({ color: '#2b4a3a', roughness: 0.6 })

interface Strand {
  wire: THREE.TubeGeometry
  bulbs: THREE.Vector3[]
}

/** a → b 를 잇고 가운데가 sag 만큼 처지는 줄 */
function swag(a: THREE.Vector3, b: THREE.Vector3, sag: number, spacing: number): Strand {
  const len = a.distanceTo(b)
  const samples = Math.max(8, Math.round(len / 0.12))
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= samples; i++) {
    const u = i / samples
    const p = new THREE.Vector3().lerpVectors(a, b, u)
    p.y -= sag * 4 * u * (1 - u)
    pts.push(p)
  }
  const bulbs: THREE.Vector3[] = []
  const n = Math.max(2, Math.round(len / spacing))
  for (let i = 1; i < n; i++) {
    const u = i / n
    const p = new THREE.Vector3().lerpVectors(a, b, u)
    p.y -= sag * 4 * u * (1 - u) + 0.035
    bulbs.push(p)
  }
  return { wire: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), samples, 0.011, 5, false), bulbs }
}

/** 벽을 따라 물결처럼 늘어진 전구 줄 */
function scallops(a: THREE.Vector3, b: THREE.Vector3, every: number, sag: number, spacing: number): Strand[] {
  const len = a.distanceTo(b)
  const n = Math.max(1, Math.round(len / every))
  const out: Strand[] = []
  for (let i = 0; i < n; i++) {
    const p = new THREE.Vector3().lerpVectors(a, b, i / n)
    const q = new THREE.Vector3().lerpVectors(a, b, (i + 1) / n)
    out.push(swag(p, q, sag, spacing))
  }
  return out
}

function FairyLights({ room }: { room: RoomLayout }) {
  const strands = useMemo(() => {
    const { minX, maxX, minZ, maxZ, wallH } = room
    const y = wallH + 0.05
    const list: Strand[] = [
      ...scallops(new THREE.Vector3(minX + 0.12, y, minZ + 0.06), new THREE.Vector3(maxX - 0.12, y, minZ + 0.06), 1.55, 0.22, 0.38),
      ...scallops(new THREE.Vector3(minX + 0.06, y, minZ + 0.12), new THREE.Vector3(minX + 0.06, y, maxZ - 0.12), 1.55, 0.22, 0.38),
      ...room.canes.map((c) => swag(new THREE.Vector3(c.x, wallH + 0.14, minZ + 0.06), new THREE.Vector3(c.x, 2.12, c.z + 0.12), 0.42, 0.42)),
    ]
    return list
  }, [room])
  const bulbs = useMemo(() => strands.flatMap((s) => s.bulbs), [strands])
  const inst = useRef<THREE.InstancedMesh>(null)
  const halo = useRef<THREE.Points>(null)
  const data = useMemo(() => {
    const base = bulbs.map((_, i) => new THREE.Color(BULB_COLORS[i % BULB_COLORS.length]))
    const pos = new Float32Array(bulbs.length * 3)
    bulbs.forEach((p, i) => p.toArray(pos, i * 3))
    const col = new Float32Array(bulbs.length * 3)
    base.forEach((c, i) => c.toArray(col, i * 3))
    const phase = bulbs.map((_, i) => hash(i * 1.7) * Math.PI * 2)
    return { base, pos, col, phase }
  }, [bulbs])
  const tmp = useMemo(() => new THREE.Color(), [])
  const haloMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: glowTexture(),
        size: 0.5,
        sizeAttenuation: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
        toneMapped: false,
        opacity: 0.85,
      }),
    [],
  )

  useLayoutEffect(() => {
    const im = inst.current
    if (!im) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3(0.045, 0.055, 0.045)
    bulbs.forEach((p, i) => {
      im.setMatrixAt(i, m.compose(p, q, s))
      im.setColorAt(i, data.base[i])
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.computeBoundingSphere()
  }, [bulbs, data])

  useFrame(({ clock }) => {
    if (calm()) return
    const im = inst.current
    const pts = halo.current
    if (!im || !pts) return
    const t = clock.elapsedTime
    const attr = pts.geometry.getAttribute('color') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < data.base.length; i++) {
      const k = 0.45 + 0.55 * Math.max(0, Math.sin(t * 1.7 + data.phase[i]))
      const c = data.base[i]
      tmp.copy(c).multiplyScalar(0.7 + 0.5 * k)
      im.setColorAt(i, tmp)
      arr[i * 3] = c.r * k
      arr[i * 3 + 1] = c.g * k
      arr[i * 3 + 2] = c.b * k
    }
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    attr.needsUpdate = true
  })

  return (
    <group>
      {strands.map((s, i) => (
        <mesh key={i} geometry={s.wire} material={WIRE_MAT} />
      ))}
      <instancedMesh key={bulbs.length} ref={inst} args={[BULB, BULB_MAT, bulbs.length]} />
      <points ref={halo} material={haloMat} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
          <bufferAttribute attach="attributes-color" args={[data.col, 3]} />
        </bufferGeometry>
      </points>
    </group>
  )
}

// ───────────────────────── 방 전체 ─────────────────────────

export function FloorRoom({ room }: { room: RoomLayout }) {
  return (
    <group>
      <Lights />
      <FloorBase room={room} />
      <Walls room={room} />
      <FurTrim room={room} />
      <Fireplace room={room} />
      <SnowWindow position={[room.minX + 0.035, 1.06, room.leftWindowZ]} rotationY={Math.PI / 2} />
      <SnowWindow position={[room.backWindowX, 1.06, room.minZ + 0.035]} rotationY={0} />
      <Counter room={room} />
      {room.canes.map((c) => (
        <CandyCane key={c.x} x={c.x} z={c.z} />
      ))}
      <FairyLights room={room} />
    </group>
  )
}
