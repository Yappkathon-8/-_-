// 트리 3D 공용 도구 — 절차적 지오메트리, 캔버스로 그린 텍스처, 모션 설정.
// 런타임에 내려받는 에셋은 하나도 없다. 텍스처는 전부 <canvas> 로 그리고 모듈 안에 한 번만 만든다.

import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { NotePaper } from '../domain/types'

// ───────────────────────── 수학 ─────────────────────────

/** 결정적 의사난수 0~1 (같은 입력이면 같은 값) */
export function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

export function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** 살짝 튀어나왔다 돌아오는 등장 곡선 */
export function easeOutBack(t: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  const x = clamp01(t) - 1
  return 1 + c3 * x * x * x + c1 * x * x
}

// ───────────────────────── 모션 ─────────────────────────

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)'

/** 사용자가 움직임 줄이기를 켰는지. 켜져 있으면 회전·흔들림·눈 내림을 멈춘다. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(REDUCE_QUERY).matches === true)
  useEffect(() => {
    const mq = window.matchMedia?.(REDUCE_QUERY)
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

// ───────────────────────── 지오메트리 ─────────────────────────

/** 정점을 합치고 노멀을 다시 계산해 모서리를 말랑하게 만든다 (봉제 인형처럼 통통한 음영). */
export function smoothed(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.deleteAttribute('normal')
  geo.deleteAttribute('uv')
  const merged = mergeVertices(geo, 1e-4)
  merged.computeVertexNormals()
  geo.dispose()
  return merged
}

let fluffGeo: THREE.BufferGeometry | undefined
/** 털 방울(폼폼) — 반지름 1 근처의 울퉁불퉁한 공. 인스턴스로 크기를 정한다. */
export function fluffGeometry(): THREE.BufferGeometry {
  if (fluffGeo) return fluffGeo
  const base = new THREE.IcosahedronGeometry(1, 3)
  base.deleteAttribute('normal')
  base.deleteAttribute('uv')
  const g = mergeVertices(base, 1e-4)
  base.dispose()
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const lump =
      Math.sin(v.x * 9.1 + Math.sin(v.y * 7.3)) * Math.sin(v.y * 8.7 + Math.sin(v.z * 6.1)) * Math.sin(v.z * 9.7 + Math.sin(v.x * 5.3))
    const tuft = Math.sin(v.x * 23 + v.y * 19 + v.z * 21)
    const k = 1 + 0.1 * lump + 0.035 * tuft
    p.setXYZ(i, v.x * k, v.y * k, v.z * k)
  }
  g.computeVertexNormals()
  fluffGeo = g
  return g
}

let roundedBox: THREE.BufferGeometry | undefined
/** 1×1×1 둥근 상자 (선물 상자·리본에 크기만 바꿔 쓴다) */
export function roundedBoxUnit(): THREE.BufferGeometry {
  if (!roundedBox) roundedBox = new RoundedBoxGeometry(1, 1, 1, 3, 0.12)
  return roundedBox
}

/** 끝이 동글동글한 별 모양 */
export function roundedStarShape(outer: number, inner: number, round = 0.3): THREE.Shape {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = Math.PI / 2 + (i * Math.PI) / 5
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r))
  }
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const p = pts[i]
    const prev = pts[(i + 9) % 10]
    const next = pts[(i + 1) % 10]
    const k = i % 2 === 0 ? round : round * 0.55
    const a = p.clone().lerp(prev, k)
    const b = p.clone().lerp(next, k)
    if (i === 0) s.moveTo(a.x, a.y)
    else s.lineTo(a.x, a.y)
    s.quadraticCurveTo(p.x, p.y, b.x, b.y)
  }
  s.closePath()
  return s
}

/** 통통한 하트 (뾰족한 끝이 아래). size 는 대략 가로 폭. */
export function heartShape(size: number): THREE.Shape {
  const k = size / 22
  const P = (x: number, y: number) => [(x - 5) * k, -(y - 9) * k] as const
  const s = new THREE.Shape()
  s.moveTo(...P(5, 5))
  s.bezierCurveTo(...P(5, 5), ...P(4, 0), ...P(0, 0))
  s.bezierCurveTo(...P(-6, 0), ...P(-6, 7), ...P(-6, 7))
  s.bezierCurveTo(...P(-6, 11), ...P(-3, 15.4), ...P(5, 19))
  s.bezierCurveTo(...P(12, 15.4), ...P(16, 11), ...P(16, 7))
  s.bezierCurveTo(...P(16, 7), ...P(16, 0), ...P(10, 0))
  s.bezierCurveTo(...P(7, 0), ...P(5, 5), ...P(5, 5))
  return s
}

// ───────────────────────── 캔버스 텍스처 ─────────────────────────

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return { c, ctx }
}

function finish(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping
    t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
  }
  t.anisotropy = 4
  return t
}

let halo: THREE.Texture | undefined
/** 부드러운 빛 번짐 (별·전구 주변 광륜) */
export function haloTexture(): THREE.Texture {
  if (halo) return halo
  const { c, ctx } = canvas(64, 64)
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.2, 'rgba(255,255,255,0.6)')
  g.addColorStop(0.55, 'rgba(255,255,255,0.14)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  halo = finish(c)
  return halo
}

let flake: THREE.Texture | undefined
/** 솜뭉치 같은 둥근 눈송이 */
export function flakeTexture(): THREE.Texture {
  if (flake) return flake
  const { c, ctx } = canvas(64, 64)
  const blob = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(255,255,255,${a})`)
    g.addColorStop(0.55, `rgba(255,255,255,${a * 0.75})`)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  blob(32, 32, 22, 0.95)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4
    blob(32 + Math.cos(a) * 13, 32 + Math.sin(a) * 13, 10, 0.5)
  }
  flake = finish(c)
  return flake
}

const woodCache = new Map<boolean, THREE.Texture>()
/** 따뜻한 원목 마루 */
export function woodTexture(night: boolean): THREE.Texture {
  const hit = woodCache.get(night)
  if (hit) return hit
  const { c, ctx } = canvas(256, 256)
  const tones = night ? ['#4a2a18', '#432514', '#52301b', '#3e2214'] : ['#ecc8a4', '#e6bf98', '#f0cfad', '#e9c39e']
  const plankH = 32
  const plankW = 128 // 256 을 나누어 떨어지게 해서 반복해도 이음매가 맞는다
  const wave = (Math.PI * 2 * 2) / 256
  for (let row = 0; row < 256 / plankH; row++) {
    const y = row * plankH
    const shift = (row * 53) % plankW
    for (let seg = -1; seg <= 2; seg++) {
      const x = shift + seg * plankW
      const parity = ((seg % 2) + 2) % 2
      ctx.fillStyle = tones[(row + parity * 2) % tones.length]
      ctx.fillRect(x, y, plankW, plankH)
      ctx.fillStyle = night ? 'rgba(0,0,0,0.3)' : 'rgba(150,90,55,0.22)'
      ctx.fillRect(x, y, 2, plankH)
    }
    // 나뭇결
    ctx.strokeStyle = night ? 'rgba(255,200,140,0.07)' : 'rgba(160,100,60,0.12)'
    ctx.lineWidth = 1
    for (let k = 0; k < 3; k++) {
      ctx.beginPath()
      const gy = y + 7 + k * 9
      for (let x = 0; x <= 256; x += 8) ctx.lineTo(x, gy + Math.sin(x * wave + row * 1.3 + k) * 1.6)
      ctx.stroke()
    }
    ctx.fillStyle = night ? 'rgba(0,0,0,0.35)' : 'rgba(140,85,50,0.28)'
    ctx.fillRect(0, y + plankH - 2, 256, 2)
  }
  const t = finish(c, [7, 7])
  woodCache.set(night, t)
  return t
}

const wallCache = new Map<boolean, THREE.Texture>()
/** 줄무늬와 물방울 무늬가 있는 포근한 벽지 */
export function wallpaperTexture(night: boolean): THREE.Texture {
  const hit = wallCache.get(night)
  if (hit) return hit
  if (night) {
    const t = pubBrickTexture()
    wallCache.set(night, t)
    return t
  }
  const { c, ctx } = canvas(128, 128)
  const [a, b] = night ? ['#1a4233', '#183e30'] : ['#f7efe5', '#efe3d4']
  ctx.fillStyle = a
  ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = b
  ctx.fillRect(64, 0, 64, 128)
  ctx.fillStyle = night ? 'rgba(210,255,230,0.06)' : 'rgba(255,255,255,0.75)'
  for (const [x, y, r] of [
    [32, 24, 3.2],
    [32, 88, 3.2],
    [96, 56, 3.2],
    [96, 120, 3.2],
  ] as const) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  // 작은 하트
  ctx.fillStyle = night ? 'rgba(210,255,230,0.0)' : 'rgba(224,40,46,0.22)'
  const heart = (x: number, y: number, s: number) => {
    ctx.beginPath()
    ctx.moveTo(x, y + s * 0.35)
    ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.35, y - s, x, y - s * 0.4)
    ctx.bezierCurveTo(x + s * 0.35, y - s, x + s, y - s * 0.4, x, y + s * 0.35)
    ctx.fill()
  }
  heart(32, 58, 5)
  heart(96, 94, 5)
  const t = finish(c, [40, 7])
  wallCache.set(night, t)
  return t
}

const scribbleCache = new Map<NotePaper, THREE.Texture>()
/** 쪽지 앞면의 손글씨 낙서 (글자 대신 물결선 + 작은 하트) */
export function scribbleTexture(paper: NotePaper): THREE.Texture {
  const hit = scribbleCache.get(paper)
  if (hit) return hit
  const { c, ctx } = canvas(128, 160)
  const dark = paper === 'kraft' || paper === 'snow'
  ctx.strokeStyle = dark ? 'rgba(74,43,34,0.72)' : 'rgba(255,247,242,0.88)'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  const lines = [
    [26, 52, 102],
    [26, 80, 96],
    [26, 108, 74],
  ] as const
  lines.forEach(([x0, y, x1], i) => {
    ctx.beginPath()
    for (let x = x0; x <= x1; x += 4) ctx.lineTo(x, y + Math.sin(x * 0.22 + i * 1.7) * 3.2)
    ctx.stroke()
  })
  ctx.fillStyle = paper === 'berry' ? '#fff7f2' : '#d63447'
  const x = 92
  const y = 118
  const s = 11
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.4)
  ctx.bezierCurveTo(x - s, y - s * 0.35, x - s * 0.4, y - s, x, y - s * 0.4)
  ctx.bezierCurveTo(x + s * 0.4, y - s, x + s, y - s * 0.35, x, y + s * 0.4)
  ctx.fill()
  const t = finish(c)
  scribbleCache.set(paper, t)
  return t
}

const candyCache = new Map<string, THREE.Texture>()
/** 캔디케인 사선 줄무늬 */
export function candyTexture(color: string): THREE.Texture {
  const hit = candyCache.get(color)
  if (hit) return hit
  const { c, ctx } = canvas(64, 64)
  ctx.fillStyle = '#fffaf5'
  ctx.fillRect(0, 0, 64, 64)
  ctx.fillStyle = color.toLowerCase() === '#ffffff' ? '#d63447' : color
  for (let i = -2; i < 4; i++) {
    ctx.beginPath()
    ctx.moveTo(i * 24, 0)
    ctx.lineTo(i * 24 + 12, 0)
    ctx.lineTo(i * 24 + 12 + 64, 64)
    ctx.lineTo(i * 24 + 64, 64)
    ctx.closePath()
    ctx.fill()
  }
  const t = finish(c, [5, 1])
  candyCache.set(color, t)
  return t
}

/** 따뜻한 술집 벽 — 그을린 붉은 벽돌 + 줄전구 불빛 번짐 */
function pubBrickTexture(): THREE.Texture {
  const W = 256
  const H = 256
  const { c, ctx } = canvas(W, H)
  ctx.fillStyle = '#2a140c' // 줄눈
  ctx.fillRect(0, 0, W, H)
  const bricks = ['#6b2f1c', '#74361f', '#5f2918', '#7a3b22', '#663019']
  const bh = 21
  const bw = 64
  let i = 0
  for (let row = 0; row * bh < H; row++) {
    const off = row % 2 ? bw / 2 : 0
    for (let x = -bw; x < W + bw; x += bw) {
      ctx.fillStyle = bricks[(row * 3 + i++) % bricks.length]
      ctx.fillRect(x + off + 1.5, row * bh + 1.5, bw - 3, bh - 3)
    }
  }
  // 위로 갈수록 어둡게 (천장 쪽 그늘)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, 'rgba(20,8,4,0.55)')
  g.addColorStop(0.6, 'rgba(20,8,4,0.15)')
  g.addColorStop(1, 'rgba(20,8,4,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // 줄전구 — 살짝 처진 줄을 따라 호박색 불빛
  for (const [y0, sag] of [
    [46, 10],
    [96, 8],
  ] as const) {
    for (let k = 0; k < 4; k++) {
      const x = 32 + k * 64
      const y = y0 + Math.sin(((k + 0.5) / 4) * Math.PI) * sag
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 14)
      glow.addColorStop(0, 'rgba(255,214,140,0.95)')
      glow.addColorStop(0.25, 'rgba(255,170,80,0.55)')
      glow.addColorStop(1, 'rgba(255,140,50,0)')
      ctx.fillStyle = glow
      ctx.fillRect(x - 14, y - 14, 28, 28)
    }
  }
  return finish(c, [10, 3])
}
