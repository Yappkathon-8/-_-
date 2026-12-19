// 색 이름과 밝기 — 스와치 체크 표시 색, 접근성 이름에 쓴다.

import { HAIR_COLORS, ORNAMENT_SHAPES, OUTFIT_COLORS, SKIN_TONES } from '../../../data/catalog'
import type { OrnamentShape } from '../../../domain/types'

/** 밝은 색이면 true (그 위에는 코코아 글자, 어두우면 흰 글자) */
export function isLight(hex: string): boolean {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  if (Number.isNaN(n)) return true
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150
}

const ORNAMENT_COLOR_NAMES: Record<string, string> = {
  '#D63447': '크랜베리',
  '#FFC447': '버터',
  '#86BFE8': '하늘',
  '#FFFFFF': '눈송이',
  '#C9B2FF': '라벤더',
  '#FF9FB6': '딸기우유',
  '#3E9A6C': '솔잎',
}

export const ornamentColorName = (hex: string) => ORNAMENT_COLOR_NAMES[hex.toUpperCase()] ?? '그 밖의 색'

export const ornamentShapeLabel = (shape: OrnamentShape) => ORNAMENT_SHAPES.find((o) => o.shape === shape)?.label ?? '오너먼트'

const SKIN_NAMES = ['밝은 톤', '내추럴 톤', '허니 톤', '브라운 톤']
const HAIR_NAMES = ['검정', '흑갈색', '갈색', '금발', '애쉬 그레이']

export const skinName = (hex: string) => SKIN_NAMES[SKIN_TONES.indexOf(hex)] ?? '피부색'
export const hairName = (hex: string) => HAIR_NAMES[HAIR_COLORS.indexOf(hex)] ?? '머리색'
export const outfitColorName = (hex: string) =>
  OUTFIT_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? '그 밖의 색'
