// 3D 매장 텍스처 — 꿀색 원목 마루, 줄무늬 벽지, 펠트 상판(바느질선), 캔디케인 줄무늬, 눈 오는 창문, 크림 벽돌.
// 모두 로컬 <canvas> 로 그린다. 한 번 만들면 계속 같이 쓴다.

import * as THREE from 'three'
import { canvasTexture, makeCanvas } from '../../three/AvatarFabric'

const cache = new Map<string, THREE.CanvasTexture>()

function once(key: string, make: () => THREE.CanvasTexture): THREE.CanvasTexture {
  let t = cache.get(key)
  if (!t) {
    t = make()
    cache.set(key, t)
  }
  return t
}

/** 매번 같은 무늬가 나오게 하는 작은 난수 */
function rng(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** 꿀색 원목 마루 (판자 8줄, 엇갈린 이음매, 나뭇결). 판자는 텍스처 가로(u) 방향으로 길다. */
export function woodTexture(repeatU: number, repeatV: number): THREE.CanvasTexture {
  return once(`wood:${repeatU.toFixed(2)}:${repeatV.toFixed(2)}`, () => {
    const S = 512
    const rows = 8
    const rh = S / rows
    const [c, g] = makeCanvas(S, S)
    const tones = ['#e8b880', '#dfaa71', '#ebc08c', '#dba268', '#e5b47c', '#f0c792']
    const r = rng(11)
    for (let row = 0; row < rows; row++) {
      let x = -r() * 220
      while (x < S) {
        const len = 160 + r() * 190
        g.fillStyle = tones[Math.floor(r() * tones.length)]
        g.fillRect(x, row * rh, len, rh)
        g.strokeStyle = 'rgba(150, 92, 48, 0.14)'
        g.lineWidth = 1.4
        for (let k = 0; k < 4; k++) {
          const y = row * rh + 9 + r() * (rh - 18)
          g.beginPath()
          g.moveTo(x + 8, y)
          g.bezierCurveTo(x + len * 0.3, y + (r() - 0.5) * 7, x + len * 0.7, y + (r() - 0.5) * 7, x + len - 8, y)
          g.stroke()
        }
        if (r() < 0.3) {
          // 옹이
          g.fillStyle = 'rgba(150, 92, 48, 0.18)'
          g.beginPath()
          g.ellipse(x + len * (0.2 + r() * 0.6), row * rh + rh / 2, 7, 3.5, 0, 0, Math.PI * 2)
          g.fill()
        }
        g.fillStyle = 'rgba(118, 70, 38, 0.42)'
        g.fillRect(x, row * rh, 2, rh)
        x += len
      }
      g.fillStyle = 'rgba(118, 70, 38, 0.5)'
      g.fillRect(0, row * rh, S, 2.5)
      g.fillStyle = 'rgba(255, 240, 220, 0.25)'
      g.fillRect(0, row * rh + 2.5, S, 1.5)
    }
    return canvasTexture(c, [repeatU, repeatV])
  })
}

/** 크림 바탕에 로지 줄무늬 + 작은 눈송이 점 벽지 (가로 1m = 128px) */
export function wallpaperTexture(repeatU: number, repeatV: number): THREE.CanvasTexture {
  return once(`paper:${repeatU.toFixed(2)}:${repeatV.toFixed(2)}`, () => {
    const [c, g] = makeCanvas(128, 128)
    g.fillStyle = '#fff3ea'
    g.fillRect(0, 0, 128, 128)
    for (const x of [0, 64]) {
      g.fillStyle = '#f7d7cc'
      g.fillRect(x + 22, 0, 20, 128)
      g.fillStyle = 'rgba(214, 52, 71, 0.22)'
      g.fillRect(x + 31, 0, 2, 128)
      g.fillStyle = '#f3cbbd'
      for (let y = 0; y < 128; y += 32) {
        g.beginPath()
        g.arc(x + 9, y + 10, 2.6, 0, Math.PI * 2)
        g.fill()
        g.beginPath()
        g.arc(x + 55, y + 26, 2.6, 0, Math.PI * 2)
        g.fill()
      }
    }
    return canvasTexture(c, [repeatU, repeatV])
  })
}

function roundRectPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

function snowflake(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const x = cx + Math.cos(a) * r
    const y = cy + Math.sin(a) * r
    g.beginPath()
    g.moveTo(cx, cy)
    g.lineTo(x, y)
    g.stroke()
    const bx = cx + Math.cos(a) * r * 0.6
    const by = cy + Math.sin(a) * r * 0.6
    for (const s of [-1, 1]) {
      g.beginPath()
      g.moveTo(bx, by)
      g.lineTo(bx + Math.cos(a + s * 0.8) * r * 0.28, by + Math.sin(a + s * 0.8) * r * 0.28)
      g.stroke()
    }
  }
}

/** 오트밀 펠트 상판 — 안쪽 바느질선 + 가운데 눈송이 수 */
export function feltTexture(round: boolean, aspect: number): THREE.CanvasTexture {
  const a = Math.round(aspect * 20) / 20
  return once(`felt:${round ? 'o' : 'r'}:${a}`, () => {
    const W = 256
    const H = Math.max(64, Math.round(W * a))
    const [c, g] = makeCanvas(W, H)
    g.fillStyle = '#f5e5d3'
    g.fillRect(0, 0, W, H)
    const r = rng(5)
    g.fillStyle = 'rgba(160, 110, 80, 0.07)'
    for (let i = 0; i < 420; i++) g.fillRect(r() * W, r() * H, 2, 2)
    g.strokeStyle = '#c79a80'
    g.lineWidth = 4
    g.setLineDash([12, 9])
    g.lineCap = 'round'
    if (round) {
      g.beginPath()
      g.ellipse(W / 2, H / 2, W / 2 - 16, H / 2 - 16, 0, 0, Math.PI * 2)
      g.stroke()
    } else {
      roundRectPath(g, 15, 15, W - 30, H - 30, 22)
      g.stroke()
    }
    g.setLineDash([])
    g.strokeStyle = 'rgba(199, 154, 128, 0.75)'
    g.lineWidth = 3
    snowflake(g, W / 2, H / 2, Math.min(W, H) * 0.11)
    return canvasTexture(c)
  })
}

/** 캔디케인 사선 줄무늬 */
export function candyTexture(): THREE.CanvasTexture {
  return once('candy', () => {
    const [c, g] = makeCanvas(64, 64)
    g.fillStyle = '#fff8f3'
    g.fillRect(0, 0, 64, 64)
    g.fillStyle = '#d63447'
    for (let k = -64; k < 128; k += 32) {
      g.beginPath()
      g.moveTo(k, 0)
      g.lineTo(k + 14, 0)
      g.lineTo(k + 14 - 64, 64)
      g.lineTo(k - 64, 64)
      g.closePath()
      g.fill()
    }
    return canvasTexture(c, [1, 7])
  })
}

/** 눈 오는 저녁 창밖 */
export function windowTexture(): THREE.CanvasTexture {
  return once('window', () => {
    const [c, g] = makeCanvas(128, 128)
    const sky = g.createLinearGradient(0, 0, 0, 128)
    sky.addColorStop(0, '#8fb5e3')
    sky.addColorStop(1, '#e3eefa')
    g.fillStyle = sky
    g.fillRect(0, 0, 128, 128)
    const r = rng(3)
    g.fillStyle = 'rgba(255,255,255,0.9)'
    for (let i = 0; i < 40; i++) {
      g.beginPath()
      g.arc(r() * 128, r() * 110, 1 + r() * 1.8, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.moveTo(0, 128)
    g.lineTo(0, 108)
    g.bezierCurveTo(30, 96, 60, 112, 90, 102)
    g.bezierCurveTo(108, 96, 120, 100, 128, 104)
    g.lineTo(128, 128)
    g.closePath()
    g.fill()
    return canvasTexture(c)
  })
}

/** 크림색 둥근 벽돌 (벽난로) */
export function brickTexture(): THREE.CanvasTexture {
  return once('brick', () => {
    const [c, g] = makeCanvas(128, 128)
    g.fillStyle = '#e7d2c0'
    g.fillRect(0, 0, 128, 128)
    const r = rng(9)
    const rows = 6
    const rh = 128 / rows
    for (let row = 0; row < rows; row++) {
      const off = row % 2 ? -21 : 0
      for (let x = off; x < 128; x += 42) {
        const tone = 236 + Math.floor(r() * 14)
        g.fillStyle = `rgb(${tone}, ${tone - 14}, ${tone - 30})`
        roundRectPath(g, x + 2, row * rh + 2, 38, rh - 4, 6)
        g.fill()
      }
    }
    return canvasTexture(c, [2, 2])
  })
}
