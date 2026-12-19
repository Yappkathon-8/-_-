// 아바타 꾸미기 (성빈 S9 / 2차 리뷰: 어필 고치기 안이 아니라 내 테이블에서 바로 꾸미기).
// 멤버 전원 3D 미리보기 + 멤버별 상의·색, 소품(머플러·볼캡·없음)·색, 피부, 머리 — 어필 모달과 같은 OutfitEditor.
// 고르면 화면은 바로 바뀌고 저장은 0.4초 모아서 한 번 보낸다 (라이브 매장에 탭마다 보내지 않게).
// 3D 캔버스는 이 섹션이 화면 가까이 왔을 때 처음 올리고, 화면 밖이거나 시트에 가려지면 멈춘다.

import { Users } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { Button, cx } from '../../components/ui'
import type { Group, Member } from '../../domain/types'
import { toast } from '../../lib/toast'
import { actions } from '../../store/useDB'
import { OutfitEditor } from '../entry/editors'
import s from './profile.module.css'

const SAVE_DELAY = 400
/** 연달아 고를 때 '바꿨어요' 토스트가 쌓이지 않게 (토스트가 떠 있는 시간과 비슷하게) */
const TOAST_GAP = 3000

export interface AvatarDraft {
  members: Member[]
  change: (members: Member[]) => void
  /** 기다리는 저장을 바로 보낸다 — 같은 멤버를 고치는 어필 시트를 열기 전에 부른다 */
  flush: () => void
}

export function useAvatarDraft(me: Group): AvatarDraft {
  const [draft, setDraft] = useState<Member[] | null>(null)
  const pending = useRef<Member[] | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const toastAt = useRef(0)
  const groupId = me.id

  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    const members = pending.current
    if (!members) return
    pending.current = null
    setDraft(null)
    const r = actions.updateGroup(groupId, { members })
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    const now = Date.now()
    if (now - toastAt.current > TOAST_GAP) {
      toastAt.current = now
      toast('아바타를 바꿨어요', 'success')
    }
  }, [groupId])

  const change = useCallback(
    (members: Member[]) => {
      pending.current = members
      setDraft(members)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(flush, SAVE_DELAY)
    },
    [flush],
  )

  // 저장을 기다리는 중에 화면을 떠나도 잃지 않게
  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  })
  useEffect(() => () => flushRef.current(), [])

  return { members: draft ?? me.members, change, flush }
}

/** seen: 한 번이라도 화면 가까이 왔는지 (캔버스 올리기), near: 지금 화면 가까이 있는지 (렌더 루프) */
function useNearScreen(ref: RefObject<Element | null>) {
  const [state, setState] = useState({ seen: false, near: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setState({ seen: true, near: true })
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        const near = entries.some((e) => e.isIntersecting)
        setState((v) => (v.near === near && (v.seen || !near) ? v : { seen: v.seen || near, near }))
      },
      { rootMargin: '160px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return state
}

interface Props {
  avatar: AvatarDraft
  /** 어필·나가기 시트가 위를 덮고 있는지 */
  covered: boolean
  onSetHeadcount: () => void
}

export function AvatarSection({ avatar, covered, onSetHeadcount }: Props) {
  const ref = useRef<HTMLElement>(null)
  const { seen, near } = useNearScreen(ref)
  const { hash, key } = useLocation()

  // 어필 시트의 '내 테이블에서 아바타 꾸미기' 로 오면 (#avatar) 이 섹션으로 내려 준다
  useEffect(() => {
    if (hash !== '#avatar') return
    const id = requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    return () => cancelAnimationFrame(id)
  }, [hash, key])

  const { members, change } = avatar
  return (
    <section ref={ref} id="avatar" className={cx('section', s.avatarSection)} aria-labelledby="avatar-title">
      <div className={s.sectionHead}>
        <h2 id="avatar-title">아바타 꾸미기</h2>
        <Mark items={['S9']} />
      </div>
      {members.length === 0 ? (
        <div className={cx('patch', s.avatarEmpty)}>
          <p className={s.lead}>인원을 먼저 정하면 멤버마다 아바타가 생겨요</p>
          <Button variant="berry" icon={<Users />} onClick={onSetHeadcount}>
            인원 정하기
          </Button>
        </div>
      ) : (
        <>
          <p className={s.lead}>3D 매장에서 이 모습으로 보여요. 고르면 바로 저장돼요.</p>
          <OutfitEditor members={members} onChange={change} stageHeight={220} stageMounted={seen} stagePaused={!near || covered} />
        </>
      )}
    </section>
  )
}
