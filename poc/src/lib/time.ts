import { useEffect, useState } from 'react'

// 라이브 모드에서는 서버 시각을 기준으로 한다(폰마다 시계가 조금씩 달라서 5분 채팅 카운트다운이 어긋나지 않게).
// store/live.ts 가 서버 응답을 받을 때마다 차이를 맞춘다.
let skew = 0

export function setClockSkew(ms: number) {
  skew = ms
}

/** 지금 시각(ms). 라이브에서는 서버 시각에 맞춘 값 */
export function nowMs(): number {
  return Date.now() + skew
}

/** 주기적으로 갱신되는 현재 시각 (카운트다운용) */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => nowMs())
  useEffect(() => {
    const id = window.setInterval(() => setNow(nowMs()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

/** mm:ss */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** "방금", "3분 전", "1시간 전" */
export function ago(at: number, now = nowMs()): string {
  const s = Math.max(0, Math.round((now - at) / 1000))
  if (s < 45) return '방금'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}분 전`
  const h = Math.round(m / 60)
  return `${h}시간 전`
}

/** "오후 9:41" */
export function hm(at: number): string {
  return new Date(at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })
}

export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`
export const pct = (r: number) => `${Math.round(r * 100)}%`
