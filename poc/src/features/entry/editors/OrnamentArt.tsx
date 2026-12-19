// 트리 오너먼트 2D 펠트 일러스트 (대현 H3: 트리에 자기 어필하는 트리 꾸미기).
// 모양 6종 × 색. tableNo 를 주면 버터색 테이블 번호 태그가 함께 달린다 (결정 1: 번호는 처음부터 공개).

import { useId } from 'react'
import type { OrnamentShape } from '../../../domain/types'
import { isLight } from './colors'

const GOLD = '#FFC447'
const GOLD_DK = '#E09E18'
const BERRY = '#D63447'
const PINE = '#2E7A57'
const RIM = 'rgba(74, 43, 34, 0.3)'
const INK = '#3B2119'
const STRING = '#B98B4E'

interface Props {
  shape: OrnamentShape
  color: string
  /** 테이블 번호 태그 */
  tableNo?: number
  /** 그림 너비(px) */
  size?: number
  /** 귀여운 얼굴 (작은 썸네일에서는 끌 수 있다) */
  face?: boolean
  className?: string
  title?: string
}

function starPath(cx: number, cy: number, R: number, r: number) {
  let d = ''
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : r
    const a = (i * Math.PI) / 5
    d += `${i === 0 ? 'M' : 'L'}${(cx + rad * Math.sin(a)).toFixed(1)} ${(cy - rad * Math.cos(a)).toFixed(1)} `
  }
  return `${d}Z`
}

const STAR = starPath(60, 80, 42, 19)
const STAR_IN = starPath(60, 80, 28, 13)
const BELL =
  'M60 36 C44 36 37 50 37 68 C37 84 33 92 25 99 Q23 103 28 103 L92 103 Q97 103 95 99 C87 92 83 84 83 68 C83 50 76 36 60 36 Z'
const HEART =
  'M60 50 C60 40 49 32 38 34 C24 37 20 54 30 68 C38 79 50 90 60 104 C70 90 82 79 90 68 C100 54 96 37 82 34 C71 32 60 40 60 50 Z'
const CANE = 'M77 128 V56 A17 17 0 0 0 43 56 V64'

/** 모양별: 줄이 닿는 높이, 태그를 매다는 자리 */
const HANG: Record<OrnamentShape, { top: number; attach: [number, number] }> = {
  ball: { top: 25, attach: [86, 104] },
  star: { top: 26, attach: [82, 110] },
  bell: { top: 22, attach: [86, 104] },
  gift: { top: 37, attach: [86, 107] },
  candy: { top: 30, attach: [80, 118] },
  heart: { top: 40, attach: [84, 80] },
}

function Face({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <ellipse cx="-15" cy="6" rx="4.4" ry="2.7" fill="#FF9FB6" opacity="0.8" />
      <ellipse cx="15" cy="6" rx="4.4" ry="2.7" fill="#FF9FB6" opacity="0.8" />
      <ellipse cx="-9" cy="0" rx="2.7" ry="3.5" fill={INK} />
      <ellipse cx="9" cy="0" rx="2.7" ry="3.5" fill={INK} />
      <circle cx="-8.2" cy="-1.2" r="0.9" fill="#fff" />
      <circle cx="9.8" cy="-1.2" r="0.9" fill="#fff" />
      <path d="M-4.5 5.5 Q0 9.5 4.5 5.5" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  )
}

function Loop({ y }: { y: number }) {
  return <circle cx="60" cy={y} r="4.5" fill="none" stroke={GOLD_DK} strokeWidth="2.2" />
}

function Cap({ y }: { y: number }) {
  return (
    <g>
      <Loop y={y - 6} />
      <rect x="51" y={y - 1} width="18" height="10" rx="3" fill={GOLD} stroke={GOLD_DK} strokeWidth="1.5" />
      <path d={`M55 ${y + 1.5} v5 M60 ${y + 1.5} v5 M65 ${y + 1.5} v5`} stroke={GOLD_DK} strokeWidth="1" opacity="0.7" />
    </g>
  )
}

function Tag({ no, attach }: { no: number; attach: [number, number] }) {
  const [ax, ay] = attach
  const hx = ax + 5
  const hy = ay + 9
  const w = 22 + String(no).length * 7.5 + 12
  return (
    <g>
      <path d={`M${ax} ${ay} Q${ax + 1} ${ay + 6} ${hx + 1.8} ${hy + 0.8}`} stroke={STRING} strokeWidth="1.4" fill="none" />
      <g transform={`translate(${hx} ${hy}) rotate(30)`}>
        <path
          d={`M-7 0 L1 -10 H${w - 5} Q${w} -10 ${w} -5 V5 Q${w} 10 ${w - 5} 10 H1 Z`}
          fill={GOLD}
          stroke={GOLD_DK}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <circle cx="2" cy="0" r="2.3" fill="#FFF7F2" stroke={GOLD_DK} strokeWidth="1" />
        <text
          x={(w + 6) / 2}
          y="4.6"
          textAnchor="middle"
          fontSize="12.5"
          fill="#4A2B22"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {no}번
        </text>
      </g>
    </g>
  )
}

export function OrnamentArt({ shape, color, tableNo, size = 120, face = true, className, title }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const gloss = `url(#${uid}g)`
  const light = isLight(color)
  const stitch = light ? 'rgba(74, 43, 34, 0.38)' : 'rgba(255, 255, 255, 0.8)'
  const withTag = tableNo !== undefined
  const vb = withTag ? { x: -15, y: 0, w: 150, h: 155 } : { x: 0, y: 2, w: 120, h: 138 }
  const hang = HANG[shape]
  const ribbon = color.toUpperCase() === GOLD ? BERRY : GOLD
  const stripe = color.toUpperCase() === '#FFFFFF' ? BERRY : color
  const dash = { fill: 'none', stroke: stitch, strokeWidth: 1.8, strokeDasharray: '3.5 3.5', vectorEffect: 'non-scaling-stroke' } as const

  return (
    <svg
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      width={size}
      height={(size * vb.h) / vb.w}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <radialGradient id={`${uid}g`} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#000" stopOpacity="0.14" />
        </radialGradient>
      </defs>

      {/* 매다는 끈 */}
      <path d={`M60 ${vb.y} V${hang.top}`} stroke={STRING} strokeWidth="1.6" />

      {shape === 'ball' && (
        <g>
          <circle cx="60" cy="78" r="38" fill={color} stroke={RIM} strokeWidth="2" />
          <circle cx="60" cy="78" r="31" {...dash} />
          {face && <Face x={60} y={80} />}
          <circle cx="60" cy="78" r="38" fill={gloss} />
          <Cap y={36} />
        </g>
      )}

      {shape === 'star' && (
        <g>
          <path d={STAR} fill={color} stroke={RIM} strokeWidth="9" strokeLinejoin="round" />
          <path d={STAR} fill={color} stroke={color} strokeWidth="6" strokeLinejoin="round" />
          <path d={STAR_IN} {...dash} strokeLinejoin="round" />
          {face && <Face x={60} y={84} k={0.78} />}
          <path d={STAR} fill={gloss} />
          <Loop y={30} />
        </g>
      )}

      {shape === 'bell' && (
        <g>
          <circle cx="60" cy="110" r="6.5" fill={GOLD} stroke={GOLD_DK} strokeWidth="1.5" />
          <path d={BELL} fill={color} stroke={RIM} strokeWidth="2" strokeLinejoin="round" />
          <path d={BELL} transform="translate(60 72) scale(0.78) translate(-60 -72)" {...dash} />
          {face && <Face x={60} y={74} k={0.9} />}
          <path d={BELL} fill={gloss} />
          <rect x="23" y="98" width="74" height="9" rx="4.5" fill={color} stroke={RIM} strokeWidth="2" />
          <rect x="23" y="98" width="74" height="9" rx="4.5" fill={gloss} />
          {/* 호랑가시 잎과 열매 */}
          <ellipse cx="50" cy="37" rx="10" ry="5" transform="rotate(-22 50 37)" fill={PINE} />
          <ellipse cx="70" cy="37" rx="10" ry="5" transform="rotate(22 70 37)" fill={PINE} />
          <circle cx="56.5" cy="35" r="3.6" fill={BERRY} stroke={RIM} strokeWidth="0.8" />
          <circle cx="63.5" cy="35" r="3.6" fill={BERRY} stroke={RIM} strokeWidth="0.8" />
          <Loop y={27} />
        </g>
      )}

      {shape === 'gift' && (
        <g>
          <rect x="24" y="50" width="72" height="58" rx="8" fill={color} stroke={RIM} strokeWidth="2" />
          <rect x="30" y="57" width="60" height="45" rx="5" {...dash} />
          <rect x="24" y="50" width="72" height="58" rx="8" fill={gloss} />
          <rect x="54" y="50" width="12" height="58" fill={ribbon} />
          <rect x="24" y="73" width="72" height="11" fill={ribbon} />
          <rect x="19" y="42" width="82" height="16" rx="6" fill={color} stroke={RIM} strokeWidth="2" />
          <rect x="19" y="42" width="82" height="16" rx="6" fill={gloss} />
          <rect x="54" y="42" width="12" height="16" fill={ribbon} />
          <path d="M60 42 C50 28 36 30 40 40 C42 46 52 44 60 42 Z" fill={ribbon} stroke={RIM} strokeWidth="1.5" />
          <path d="M60 42 C70 28 84 30 80 40 C78 46 68 44 60 42 Z" fill={ribbon} stroke={RIM} strokeWidth="1.5" />
          <circle cx="60" cy="42" r="5" fill={ribbon} stroke={RIM} strokeWidth="1.5" />
        </g>
      )}

      {shape === 'candy' && (
        <g>
          <path d={CANE} stroke={RIM} strokeWidth="19" fill="none" strokeLinecap="round" />
          <path d={CANE} stroke="#FFFFFF" strokeWidth="16" fill="none" strokeLinecap="round" />
          <path d={CANE} stroke={stripe} strokeWidth="16" fill="none" strokeDasharray="8 9" />
          <path d="M73 124 V58" stroke="rgba(255, 255, 255, 0.55)" strokeWidth="3" strokeLinecap="round" />
          {/* 솔잎색 작은 리본 */}
          <path d="M77 92 C70 84 62 86 64 92 C65 96 71 95 77 92 Z" fill={PINE} />
          <path d="M77 92 C84 84 92 86 90 92 C89 96 83 95 77 92 Z" fill={PINE} />
          <circle cx="77" cy="92" r="3.4" fill={BERRY} />
        </g>
      )}

      {shape === 'heart' && (
        <g>
          <path d={HEART} fill={color} stroke={RIM} strokeWidth="2" strokeLinejoin="round" />
          <path d={HEART} transform="translate(60 66) scale(0.78) translate(-60 -66)" {...dash} />
          {face && <Face x={60} y={66} k={0.9} />}
          <path d={HEART} fill={gloss} />
          <Loop y={44} />
        </g>
      )}

      {withTag && <Tag no={tableNo} attach={hang.attach} />}
    </svg>
  )
}
