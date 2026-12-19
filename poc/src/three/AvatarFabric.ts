// 아바타·매장 3D 공용 소재 — 니트·플리스·펠트처럼 보이는 천 재질과 손으로 그린 텍스처.
// 텍스처는 모두 로컬 <canvas> 로 그린다(외부 다운로드 없음). 같은 색이면 재질·텍스처를 공유한다.

import * as THREE from 'three'

const cache = new Map<string, unknown>()

function once<T>(key: string, make: () => T): T {
  let v = cache.get(key) as T | undefined
  if (v === undefined) {
    v = make()
    cache.set(key, v)
  }
  return v
}

// ───────────────────────── 색 도우미 ─────────────────────────

/** k > 0 이면 흰색 쪽으로, k < 0 이면 검은색 쪽으로 섞는다 */
export function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex)
  c.lerp(new THREE.Color(k >= 0 ? '#ffffff' : '#000000'), Math.abs(k))
  return '#' + c.getHexString()
}

/** 대략적인 밝기 0~1 (sRGB 값 그대로) */
export function luminance(hex: string): number {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h.slice(0, 6), 16)
  if (Number.isNaN(n)) return 0.5
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// ───────────────────────── 캔버스 텍스처 ─────────────────────────

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!]
}

export function canvasTexture(c: HTMLCanvasElement, repeat?: [number, number]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping
    t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
  }
  return t
}

/** 니트 V자 코 (회색조 — 재질 색과 곱해져 어떤 색 스웨터에도 쓴다) */
function knitCanvas() {
  return once('canvas:knit', () => {
    const S = 128
    const cols = 4
    const rows = 6
    const [c, g] = makeCanvas(S, S)
    g.fillStyle = '#c9c4c2'
    g.fillRect(0, 0, S, S)
    const cw = S / cols
    const rh = S / rows
    for (let i = -1; i <= cols; i++) {
      for (let j = -1; j <= rows; j++) {
        const cx = (i + 0.5) * cw
        const cy = (j + 0.5) * rh
        for (const side of [-1, 1]) {
          g.save()
          g.translate(cx + side * cw * 0.2, cy)
          g.rotate(side * 0.52)
          const grd = g.createLinearGradient(0, -rh * 0.7, 0, rh * 0.7)
          grd.addColorStop(0, '#ffffff')
          grd.addColorStop(1, '#e2dedc')
          g.fillStyle = grd
          g.beginPath()
          g.ellipse(0, 0, cw * 0.2, rh * 0.66, 0, 0, Math.PI * 2)
          g.fill()
          g.restore()
        }
      }
    }
    return c
  })
}

export function knitTexture(repeatU = 7, repeatV = 3): THREE.CanvasTexture {
  return once(`tex:knit:${repeatU}:${repeatV}`, () => canvasTexture(knitCanvas(), [repeatU, repeatV]))
}

/** 고무단 (세로 골) — 밑단, 목 시보리, 머플러 */
export function ribTexture(repeatU = 18): THREE.CanvasTexture {
  return once(`tex:rib:${repeatU}`, () => {
    const [c, g] = makeCanvas(32, 8)
    const grd = g.createLinearGradient(0, 0, 32, 0)
    grd.addColorStop(0, '#cfcac8')
    grd.addColorStop(0.25, '#ffffff')
    grd.addColorStop(0.5, '#cfcac8')
    grd.addColorStop(0.75, '#ffffff')
    grd.addColorStop(1, '#cfcac8')
    g.fillStyle = grd
    g.fillRect(0, 0, 32, 8)
    return canvasTexture(c, [repeatU, 1])
  })
}

/** 노르딕 띠 (밝은 바탕에 스웨터 색 마름모) */
export function nordicTexture(color: string): THREE.CanvasTexture {
  return once(`tex:nordic:${color}`, () => {
    const [c, g] = makeCanvas(64, 32)
    const light = luminance(color) > 0.66
    const bg = light ? shade(color, -0.5) : '#fff6ec'
    const fg = light ? '#fff6ec' : color
    g.fillStyle = bg
    g.fillRect(0, 0, 64, 32)
    g.fillStyle = fg
    g.beginPath()
    g.moveTo(32, 5)
    g.lineTo(45, 16)
    g.lineTo(32, 27)
    g.lineTo(19, 16)
    g.closePath()
    g.fill()
    g.fillStyle = bg
    g.beginPath()
    g.moveTo(32, 11)
    g.lineTo(38, 16)
    g.lineTo(32, 21)
    g.lineTo(26, 16)
    g.closePath()
    g.fill()
    g.fillStyle = fg
    g.fillRect(30.5, 14.5, 3, 3)
    g.fillRect(3, 13.5, 5, 5)
    g.fillRect(56, 13.5, 5, 5)
    for (let x = 0; x < 64; x += 8) {
      g.fillRect(x + 1, 0, 4, 3)
      g.fillRect(x + 5, 29, 4, 3)
    }
    return canvasTexture(c, [8, 1])
  })
}

/** 수놓은 얼굴 — 동그란 눈(반짝이 하나), 볼터치, 작은 ω 입. 머리 구의 정면(u = 0.25)에 그린다. */
export function faceTexture(skin: string): THREE.CanvasTexture {
  return once(`tex:face:${skin}`, () => {
    const W = 512
    const H = 256
    const [c, g] = makeCanvas(W, H)
    g.fillStyle = skin
    g.fillRect(0, 0, W, H)
    const cx = W * 0.25
    for (const dx of [-60, 60]) {
      const grd = g.createRadialGradient(cx + dx, 154, 2, cx + dx, 154, 27)
      grd.addColorStop(0, 'rgba(255, 112, 130, 0.62)')
      grd.addColorStop(1, 'rgba(255, 112, 130, 0)')
      g.fillStyle = grd
      g.beginPath()
      g.ellipse(cx + dx, 154, 27, 19, 0, 0, Math.PI * 2)
      g.fill()
    }
    for (const dx of [-31, 31]) {
      g.fillStyle = '#2b1a14'
      g.beginPath()
      g.ellipse(cx + dx, 137, 8.5, 11.5, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#ffffff'
      g.beginPath()
      g.arc(cx + dx - 2.6, 132.5, 3.3, 0, Math.PI * 2)
      g.fill()
    }
    g.strokeStyle = '#93402f'
    g.lineWidth = 3
    g.lineCap = 'round'
    for (const dx of [-5, 5]) {
      g.beginPath()
      g.arc(cx + dx, 150, 5, 0.1 * Math.PI, 0.9 * Math.PI)
      g.stroke()
    }
    return canvasTexture(c)
  })
}

/** 가운데가 밝고 가장자리로 사라지는 둥근 빛 (바닥 링, 전구 빛무리) */
export function glowTexture(): THREE.CanvasTexture {
  return once('tex:glow', () => {
    const [c, g] = makeCanvas(128, 128)
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.35, 'rgba(255,255,255,0.55)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
    return canvasTexture(c)
  })
}

// ───────────────────────── 재질 ─────────────────────────

export type FabricKind = 'knit' | 'rib' | 'cotton' | 'wool' | 'plush' | 'skin' | 'hair' | 'denim'

/** 천 재질 (MeshPhysicalMaterial + sheen = 보송보송한 가장자리) */
export function fabric(kind: FabricKind, color: string): THREE.MeshPhysicalMaterial {
  return once(`mat:${kind}:${color}`, () => {
    const m = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.9,
      metalness: 0,
      sheen: 1,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(shade(color, 0.5)),
    })
    switch (kind) {
      case 'knit':
        m.map = knitTexture()
        m.roughness = 0.95
        break
      case 'rib':
        m.map = ribTexture()
        m.roughness = 0.95
        break
      case 'cotton':
        m.roughness = 0.84
        m.sheen = 0.45
        break
      case 'wool':
        m.roughness = 0.96
        m.sheen = 0.85
        m.sheenRoughness = 0.7
        break
      case 'plush':
        m.sheenRoughness = 0.4
        break
      case 'skin':
        m.roughness = 0.7
        m.sheen = 0.3
        m.sheenColor = new THREE.Color('#fff1ea')
        break
      case 'hair':
        m.roughness = 0.8
        m.sheen = 0.6
        m.sheenRoughness = 0.35
        break
      case 'denim':
        m.roughness = 0.92
        m.sheen = 0.3
        break
    }
    return m
  })
}

/** 얼굴을 수놓은 머리 재질 */
export function faceMaterial(skin: string): THREE.MeshPhysicalMaterial {
  return once(`mat:face:${skin}`, () =>
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: faceTexture(skin),
      roughness: 0.7,
      sheen: 0.3,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#fff1ea'),
    }),
  )
}

/** 노르딕 띠 재질 */
export function nordicMaterial(color: string): THREE.MeshPhysicalMaterial {
  return once(`mat:nordic:${color}`, () =>
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: nordicTexture(color),
      roughness: 0.95,
      sheen: 1,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#ffffff'),
    }),
  )
}

/** 나무·단추처럼 천이 아닌 것 */
export function plainMaterial(color: string, roughness = 0.6): THREE.MeshStandardMaterial {
  return once(`mat:plain:${color}:${roughness}`, () => new THREE.MeshStandardMaterial({ color, roughness }))
}

/** 바닥에 번지는 빛 */
export function glowMaterial(color: string, opacity = 0.55): THREE.MeshBasicMaterial {
  return once(`mat:glow:${color}:${opacity}`, () =>
    new THREE.MeshBasicMaterial({
      color,
      map: glowTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    }),
  )
}

/** 또렷한 링 */
export function ringMaterial(color: string, opacity = 0.9): THREE.MeshBasicMaterial {
  return once(`mat:ring:${color}:${opacity}`, () =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  )
}

// ───────────────────────── 방석 의자 치수 (아바타 sit 포즈와 매장 의자가 같이 쓴다) ─────────────────────────

/** scale 1 기준. 방석 윗면 높이 = seatY */
export const STOOL = {
  seatY: 0.44,
  cushionR: 0.24,
  cushionH: 0.075,
  postR: 0.05,
  footR: 0.17,
  footH: 0.035,
} as const
