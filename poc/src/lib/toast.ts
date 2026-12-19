// 간단한 토스트 버스. <NotificationHost/> 가 화면에 그린다.
//   toast('쪽지를 걸었어요')            // 일반
//   toast(r.error, 'error')            // 실패 메시지
//   buzz()                             // 진동 (지원 기기만) — 성빈: 말 걸면 진동

import { create } from 'zustand'

export type ToastTone = 'info' | 'success' | 'error'
export interface ToastItem {
  id: number
  text: string
  tone: ToastTone
}

export const useToasts = create<{ items: ToastItem[] }>(() => ({ items: [] }))

let seq = 1
export function toast(text: string, tone: ToastTone = 'info') {
  const id = seq++
  useToasts.setState((s) => ({ items: [...s.items.slice(-2), { id, text, tone }] }))
  window.setTimeout(() => {
    useToasts.setState((s) => ({ items: s.items.filter((x) => x.id !== id) }))
  }, tone === 'error' ? 4200 : 2800)
}

/** 진동 API. iOS Safari·샌드박스에서는 조용히 무시된다. */
export function buzz(pattern: number | number[] = [120, 60, 120]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* noop */
  }
}
