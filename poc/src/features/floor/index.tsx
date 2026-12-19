// 3D 매장 — 꿀색 마루 미니어처 디오라마. 솔로 테이블(성빈 S2)·솔로 테이블 수(S3)·오늘 매칭(S4),
// 테이블을 누르면 크레딧 채팅 신청(S8 조정), 조이스틱으로 걸어가 말 걸기(S11 조정), 상대 진동·푸시(S12).

import { Canvas } from '@react-three/fiber'
import { Heart, Sparkles, Users } from 'lucide-react'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Mark } from '../../components/mark/Mark'
import { activeGroups, storeLive } from '../../domain/selectors'
import { useDB, useMe } from '../../store/useDB'
import { FloorScene, type WalkInput } from './FloorScene'
import { GroupSheet } from './GroupSheet'
import { Joystick } from './Joystick'
import s from './floor.module.css'

const MOVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'])

export function FloorPage() {
  const { storeId = '' } = useParams()
  const db = useDB((st) => st.db)
  const me = useMe()
  const store = db.stores[storeId]
  const groups = useMemo(() => activeGroups(db, storeId), [db, storeId])
  const live = useMemo(() => storeLive(db, storeId), [db, storeId])
  const matches = useMemo(
    () =>
      Object.values(db.matches)
        .filter((m) => m.storeId === storeId)
        .sort((a, b) => b.at - a.at)
        .slice(0, 4)
        .map((m) => ({ id: m.id, a: db.groups[m.a]?.tableNo, b: db.groups[m.b]?.tableNo })),
    [db, storeId],
  )
  const [picked, setPicked] = useState<string | null>(null)
  const input = useRef<WalkInput>({ x: 0, y: 0 })
  const keys = useRef<Set<string>>(new Set())
  const onPick = useCallback((id: string) => setPicked(id), [])
  const close = useCallback(() => setPicked(null), [])

  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    }
    const down = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (!MOVE_KEYS.has(k) || typing(e) || picked) return
      keys.current.add(k)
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
    <div className={s.page}>
      <div className={s.hud}>
        <div className={s.hudStats}>
          <div className={s.stat}>
            <span className={s.statIcon} aria-hidden>
              <Users size={16} strokeWidth={2.4} />
            </span>
            <span>
              솔로 테이블 <b className="num">{live.soloGroups}</b>개
            </span>
            <Mark items={['S2', 'S3']} />
          </div>
          <div className={`${s.stat} ${s.statBerry}`}>
            <span className={s.statIcon} aria-hidden>
              <Sparkles size={16} strokeWidth={2.4} />
            </span>
            <span>
              오늘 매칭 <b className="num">{live.matchesToday}</b>팟
            </span>
            <Mark items={['S4']} />
          </div>
        </div>
        {matches.length > 0 && (
          <ul className={s.matches} aria-label="오늘 이 매장에서 합석한 테이블">
            {matches.map((m) => (
              <li key={m.id} className={s.match}>
                {m.a ?? '?'}번 <Heart size={12} fill="currentColor" aria-hidden /> <span className={s.sr}>와</span> {m.b ?? '?'}번
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={s.stage}>
        <Canvas dpr={[1, 2]} shadows camera={{ fov: 36, near: 0.1, far: 80, position: [12, 10, 6] }} gl={{ antialias: true }}>
          <color attach="background" args={['#fff7f2']} />
          <fog attach="fog" args={['#fff7f2', 26, 46]} />
          <Suspense fallback={null}>
            <FloorScene
              store={store}
              groups={groups}
              meId={me?.id}
              myOutfit={me?.members[0]?.outfit}
              input={input}
              keys={keys}
              onPick={onPick}
            />
          </Suspense>
        </Canvas>
        <Mark items={['S2', 'S8', 'S9']} float style={{ top: 12, right: 12 }} />

        {me && (
          <div className={s.controls}>
            <Joystick input={input} />
            <div className={`hand ${s.howto}`}>
              <span>
                끌어서 걸어가요 <Mark items={['S11']} />
              </span>
              <span>테이블에 다가가 말을 걸면 상대 핸드폰이 진동하고 푸시가 가요</span>
              <Mark items={['S12']} />
            </div>
          </div>
        )}
      </div>

      <GroupSheet db={db} store={store} me={me} groupId={picked} onClose={close} />
    </div>
  )
}
