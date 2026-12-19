import { useEffect, useState } from 'react'

/** 1초마다 갱신되는 현재 시각 (카운트다운용) */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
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
export function ago(at: number, now = Date.now()): string {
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
