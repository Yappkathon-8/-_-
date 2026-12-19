// 토스트 + 푸시형 배너 + 진동 (성빈 S12: 말 걸면 상대 폰에 진동·푸시).
// 이 창의 내 테이블에 buzz 알림이 새로 오면 화면 위에 배너를 띄우고 화면을 흔든다.

import { Bell, Gift, Heart, MessageCircle, StickyNote, Ticket, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Notification } from '../../domain/types'
import { buzz, useToasts } from '../../lib/toast'
import { actions, useDB } from '../../store/useDB'
import s from './shell.module.css'

export function notiLink(n: Notification, storeId: string): string {
  switch (n.kind) {
    case 'note-tag':
      return `/s/${storeId}/tree${n.ref?.noteId ? `?note=${n.ref.noteId}` : ''}`
    case 'chat-request':
      // 지금은 신청하면 바로 채팅방이 열린다
      return n.ref?.roomId ? `/s/${storeId}/chat/${n.ref.roomId}` : `/s/${storeId}/chats`
    case 'chat-declined':
    case 'chat-expired':
    case 'chat-cancelled':
      return `/s/${storeId}/chats`
    case 'chat-accepted':
    case 'join-pressed':
    case 'chat-ended':
    case 'matched':
      return n.ref?.roomId ? `/s/${storeId}/chat/${n.ref.roomId}` : `/s/${storeId}/chats`
    case 'coupon':
    case 'credit':
      return `/s/${storeId}/coupons`
  }
}

export function NotiIcon({ kind }: { kind: Notification['kind'] }) {
  if (kind === 'note-tag') return <StickyNote size={20} />
  if (kind === 'matched') return <Heart size={20} />
  if (kind === 'coupon') return <Ticket size={20} />
  if (kind === 'credit') return <Gift size={20} />
  if (kind.startsWith('chat') || kind === 'join-pressed') return <MessageCircle size={20} />
  return <Bell size={20} />
}

export function NotificationHost() {
  const toasts = useToasts((t) => t.items)
  const me = useDB((st) => st.me)
  const notis = useDB((st) => st.db.notis)
  const storeId = useDB((st) => (st.me ? st.db.groups[st.me]?.storeId : undefined))
  const seen = useRef<Set<string> | null>(null)
  const [pushes, setPushes] = useState<Notification[]>([])
  const nav = useNavigate()

  // 처음 그릴 때 이미 있던 알림은 배너로 띄우지 않는다
  useEffect(() => {
    seen.current = new Set(Object.keys(notis))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me])

  useEffect(() => {
    if (!seen.current || !me) return
    const fresh = Object.values(notis).filter((n) => n.groupId === me && !seen.current!.has(n.id))
    if (!fresh.length) return
    for (const n of fresh) seen.current.add(n.id)
    const loud = fresh.filter((n) => n.buzz)
    if (!loud.length) return
    buzz()
    document.getElementById('root')?.classList.remove('buzzing')
    void document.getElementById('root')?.offsetWidth
    document.getElementById('root')?.classList.add('buzzing')
    window.setTimeout(() => document.getElementById('root')?.classList.remove('buzzing'), 650)
    setPushes((p) => [...loud.reverse(), ...p].slice(0, 3))
    for (const n of loud) window.setTimeout(() => setPushes((p) => p.filter((x) => x.id !== n.id)), 6500)
  }, [notis, me])

  return (
    <>
      <div className={s.pushes} aria-live="assertive">
        {pushes.map((n) => (
          <div key={n.id} style={{ position: 'relative' }}>
            <button
              className={s.push}
              onClick={() => {
                actions.markRead(n.id)
                setPushes((p) => p.filter((x) => x.id !== n.id))
                if (storeId) nav(notiLink(n, storeId))
              }}
            >
              <span className={s.pushIcon}>
                <NotiIcon kind={n.kind} />
              </span>
              <span>
                <span className={s.pushApp}>테이블 트리</span>
                <span className={s.pushTitle} style={{ display: 'block' }}>
                  {n.title}
                </span>
                {n.body && <span className={s.pushBody}>{n.body}</span>}
              </span>
              <span style={{ width: 36 }} />
            </button>
            <button
              className={s.pushX}
              style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)' }}
              aria-label="알림 닫기"
              onClick={() => setPushes((p) => p.filter((x) => x.id !== n.id))}
            >
              <X size={18} />
            </button>
          </div>
        ))}
      </div>
      <div className={s.toasts} aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`${s.toast} ${t.tone === 'error' ? s.toastError : t.tone === 'success' ? s.toastSuccess : ''}`}>
            {t.text}
          </div>
        ))}
      </div>
    </>
  )
}
