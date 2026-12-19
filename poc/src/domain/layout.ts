// 매장 평면(가로 14m × 세로 10m)의 테이블 자리. 트리는 (0, -3.6)에 선다.
// 시드 매장과 관리자의 '테이블 수' 설정이 같이 쓴다.

import type { TableSpot } from './types'

const SLOTS: [number, number][] = [
  [-5.2, -3.0], [5.2, -3.0], [-5.2, -0.2], [-2.6, 0.3], [0, 0.6], [2.6, 0.3], [5.2, -0.2],
  [-5.2, 2.8], [-2.6, 3.1], [0, 3.4], [2.6, 3.1], [5.2, 2.8], [-2.6, -2.4], [2.6, -2.4],
]

export const MAX_TABLES = SLOTS.length

export function makeTables(n: number): TableSpot[] {
  return SLOTS.slice(0, Math.max(1, Math.min(MAX_TABLES, n))).map(([x, z], i) => {
    const seats = (i % 3 === 0 ? 2 : i % 3 === 1 ? 4 : 6) as 2 | 4 | 6
    return { no: i + 1, x, z, seats, shape: seats === 2 ? 'round' : i % 5 === 4 ? 'bar' : 'square' }
  })
}
