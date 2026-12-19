// 3D 매장 — 꿀색 마루 미니어처 디오라마. 솔로 테이블(성빈 S2)·솔로 테이블 수(S3)·오늘 매칭(S4),
// 테이블을 누르면 크레딧 채팅 걸기(S8 조정), 조이스틱으로 걸어가 말 걸기(S11 조정), 상대 진동·푸시(S12).
// 수정사항(대현·성빈): 모바일에서 3D 화면이 작게 나오던 문제 — 헤더와 하단 탭 사이를 꽉 채우고,
// 통계는 화면 위에 작은 칩으로 띄운다.
// 2차 수정사항: 합석 중인 테이블 표시(isJoined), 3D 바탕색은 전역 토큰(--bg)을 따른다.

import { Canvas } from '@react-three/fiber'
import { Heart, Sparkles, Users } from 'lucide-react'
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { activeGroups, isJoined, storeLive } from '../../domain/selectors'
import { useDB, useMe } from '../../store/useDB'
import { DEFAULT_OUTFIT } from '../../three/Avatar3D'
import { FloorScene, type WalkerLook, type WalkInput } from './FloorScene'
import { GroupSheet } from './GroupSheet'
import { Joystick } from './Joystick'
import { FOV } from './layout'
import s from './floor.module.css'

const MOVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'])
const BG_FALLBACK = '#fff7f2'

/** 3D 바탕·안개 색 — CSS 토큰 --bg 를 읽는다 (three 가 읽을 수 있는 hex·rgb·hsl 일 때만) */
function readBg(el: HTMLElement | null): string {
  const v = el ? getComputedStyle(el).getPropertyValue('--bg').trim() : ''
  return /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i.test(v) ? v : BG_FALLBACK
}

export function FloorPage() {
  const { storeId = '' } = useParams()
  const db = useDB((st) => st.db)
  const me = useMe()
  const store = db.stores[storeId]
  const groups = useMemo(() => activeGroups(db, storeId), [db, storeId])
  const joined = useMemo(() => {
    const ids = new Set(groups.filter((g) => isJoined(db, g.id)).map((g) => g.id))
    if (me && isJoined(db, me.id)) ids.add(me.id)
    return ids
  }, [db, groups, me])
  const pageRef = useRef<HTMLDivElement>(null)
  const [bg, setBg] = useState(BG_FALLBACK)
  useLayoutEffect(() => setBg(readBg(pageRef.current)), [storeId, !!store])
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])
  const matches = useMemo(
    () =>
      Object.values(db.matches)
        .filter((m) => m.storeId === storeId)
        .sort((a, b) => b.at - a.at)
        .slice(0, 2)
        .map((m) => ({ id: m.id, a: db.groups[m.a]?.tableNo, b: db.groups[m.b]?.tableNo })),
    [db, storeId],
  )
  // 조이스틱으로 걷는 사람 = 우리 일행 첫 번째. 일행 정보가 없으면 기본 착장으로 걷고 테이블에는 아무도 앉지 않는다.
  const first = me?.members?.[0]
  const walker = useMemo<WalkerLook | undefined>(
    () => (me ? (first ? { memberId: first.id, outfit: first.outfit, gender: first.gender } : { outfit: DEFAULT_OUTFIT }) : undefined),
    [me, first],
  )
  const [picked, setPicked] = useState<string | null>(null)
  const [walked, setWalked] = useState(false)
  const input = useRef<WalkInput>({ x: 0, y: 0 })
  const keys = useRef<Set<string>>(new Set())
  const onPick = useCallback((id: string) => setPicked(id), [])
  const close = useCallback(() => setPicked(null), [])
  const onWalk = useCallback(() => setWalked(true), [])

  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    }
    const down = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (!MOVE_KEYS.has(k) || typing(e) || picked) return
      keys.current.add(k)
      setWalked(true)
      if (k.startsWith('Arrow')) e.preventDefault()
    }
    const up = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      keys.current.delete(k)
    }
    const blur = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [picked])

  if (!store) return null

  return (
    <div ref={pageRef} className={s.page}>
      <div className={s.stage}>
        <Canvas dpr={[1, 2]} shadows camera={{ fov: FOV, near: 0.1, far: 160, position: [14, 12, 8] }} gl={{ antialias: true }}>
          <color attach="background" args={[bg]} />
          <fog attach="fog" args={[bg, 36, 90]} />
          <Suspense fallback={null}>
            <FloorScene store={store} groups={groups} meId={me?.id} walker={walker} input={input} keys={keys} onPick={onPick} joined={joined} />
          </Suspense>
        </Canvas>
      </div>

      <div className={s.hud}>
        <div className={s.stat}>
          <span className={s.statIcon} aria-hidden>
            <Users size={15} strokeWidth={2.4} />
          </span>
          <span>
            솔로 테이블 <b className="num">{live.soloGroups}</b>
          </span>
          <Mark items={['S2', 'S3']} />
        </div>
        <div className={`${s.stat} ${s.statBerry}`}>
          <span className={s.statIcon} aria-hidden>
            <Sparkles size={15} strokeWidth={2.4} />
          </span>
          <span>
            오늘 매칭 <b className="num">{live.matchesToday}</b>
          </span>
          <Mark items={['S4']} />
        </div>
        {matches.length > 0 && (
          <ul className={s.matches} aria-label="최근 이 매장에서 합석한 테이블">
            {matches.map((m) => (
              <li key={m.id} className={s.match}>
                {m.a ?? '?'}번 <Heart size={12} fill="currentColor" aria-hidden /> <span className={s.sr}>와</span> {m.b ?? '?'}번
              </li>
            ))}
          </ul>
        )}
      </div>
      <Mark items={['S2', 'S8', 'S9']} float style={{ top: 60, right: 12 }} />

      {me && (
        <div className={s.controls}>
          <Joystick input={input} onStart={onWalk} />
          {!walked && (
            <div className={s.howto}>
              <strong>
                끌어서 걸어가요 <Mark items={['S11']} />
              </strong>
              <span>
                테이블 가까이 가면 ‘말 걸기’가 떠요. 테이블을 눌러도 돼요. <Mark items={['S12']} />
              </span>
            </div>
          )}
        </div>
      )}

      <GroupSheet db={db} store={store} me={me} groupId={picked} onClose={close} />
    </div>
  )
}
