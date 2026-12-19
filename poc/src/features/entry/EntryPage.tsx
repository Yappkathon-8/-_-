// QR 입장 — 테이블 QR 이 여는 화면 (/qr/:storeId/:tableNo). 매장 헤더·탭 바 없이 한 화면.
// 초안 D1: 테이블오더 QR 로 진입 → 매장별 트리 / 대현 H1·H2: 가게마다 다른 서비스 링크.
// 예원 수정사항: 등록 단계를 모두 없앴다. '등록하기' 한 번이면 트리로 가서 바로 첫 쪽지를 쓴다(?compose=1).
// 시우 수정사항: QR 로 들어온 사람은 매장 탐색 없이 그 매장 트리로 바로 간다.
// 결정: 테이블 하나 = 그룹 하나. 이미 등록된 테이블이면 같은 테이블 일행으로 함께 쓴다.

import { Gift, TriangleAlert, Users } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { IS_DEMO, IS_LIVE } from '../../app/mode'
import { Mark } from '../../components/mark/Mark'
import { Button, ButtonLink, cx } from '../../components/ui'
import { groupAt } from '../../domain/selectors'
import type { Group, Store } from '../../domain/types'
import { hm } from '../../lib/time'
import { toast } from '../../lib/toast'
import { demoQuickJoin } from '../../sim/demo'
import { useLive } from '../../store/live'
import { actions, useDB, useMe } from '../../store/useDB'
import { oneTapProfile, peopleLabel, randomOrnament } from './appeal'
import { OrnamentArt, ornamentColorName, ornamentShapeLabel } from './editors'
import s from './entry.module.css'

export function EntryPage() {
  const { storeId = '', tableNo: rawNo = '' } = useParams()
  const tableNo = Number(rawNo)
  const store = useDB((st) => st.db.stores[storeId])
  // groupAt 은 DB 안의 객체를 그대로 돌려줘서 셀렉터로 써도 안정적이다
  const occupant = useDB((st) => (Number.isInteger(tableNo) ? groupAt(st.db, storeId, tableNo) : undefined))
  const me = useMe()
  const live = useLive((st) => st.status)

  // 라이브: 서버 데이터를 처음 받기 전에는 이미 등록된 테이블인지 알 수 없다
  if (IS_LIVE && live === 'connecting') {
    return (
      <div className={s.problem} role="status">
        <p className={s.problemText}>매장 정보를 불러오고 있어요</p>
      </div>
    )
  }
  if (!store) {
    return (
      <Problem title="없는 매장이에요" action={<ButtonLink to="/" variant="berry">처음으로</ButtonLink>}>
        QR 주소가 바뀌었을 수 있어요. 테이블에 붙은 QR을 다시 찍어주세요.
      </Problem>
    )
  }
  if (!store.event.active) {
    return (
      <Problem
        store={store}
        title="지금은 트리 이벤트가 열려 있지 않아요"
        action={
          <ButtonLink to={`/store/${store.id}`} variant="berry">
            매장 정보 보기
          </ButtonLink>
        }
      >
        이벤트가 열리면 이 QR로 다시 들어와 주세요.
      </Problem>
    )
  }
  if (!Number.isInteger(tableNo) || !store.tables.some((t) => t.no === tableNo)) {
    return (
      <Problem
        store={store}
        title={`${rawNo}번 테이블을 찾을 수 없어요`}
        action={
          <ButtonLink to={`/s/${store.id}/tree`} variant="berry">
            테이블 다시 고르기
          </ButtonLink>
        }
      >
        테이블에 붙은 QR을 다시 찍어주세요.
      </Problem>
    )
  }
  // 이 폰이 이미 이 테이블이면 바로 트리로. 방금 등록했다면 쪽지 쓰기를 열어 둔다 (예원: 등록하면 바로 쪽지)
  if (me && me.storeId === store.id && me.tableNo === tableNo)
    return <Navigate to={`/s/${store.id}/tree${composeNext ? '?compose=1' : ''}`} replace />
  return <Entry key={`${store.id}-${tableNo}`} store={store} tableNo={tableNo} me={me} occupant={occupant} />
}

/** 방금 '등록하기'를 눌렀는지. 등록하면 이 화면이 다시 그려지며 위의 Navigate 가 먼저 트리로 보내기 때문에 여기서 표시해 둔다. */
let composeNext = false

function Entry({ store, tableNo, me, occupant }: { store: Store; tableNo: number; me?: Group; occupant?: Group }) {
  const nav = useNavigate()
  useEffect(() => {
    composeNext = false
  }, [])

  // 등록하면 걸릴 오너먼트를 미리 골라 화면에 그대로 보여준다
  const [ornament] = useState(randomOrnament)
  const shown = occupant?.ornament ?? ornament
  const tree = `/s/${store.id}/tree`
  const credits = store.policy.entryCredits

  const register = () => {
    composeNext = true
    const r = actions.joinTable(store.id, tableNo, oneTapProfile(ornament))
    if (!r.ok) {
      composeNext = false
      toast(r.error, 'error')
      return
    }
    toast('등록했어요. 첫 쪽지를 써 볼까요?', 'success')
    nav(`${tree}?compose=1`, { replace: true })
  }

  const joinTeam = () => {
    if (!occupant) return
    const r = actions.joinAsTeammate(occupant.id)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    toast(`${tableNo}번 테이블에 함께 들어왔어요`, 'success')
    nav(tree, { replace: true })
  }

  const quick = () => {
    const r = demoQuickJoin(store.id, tableNo)
    if (!r.ok) {
      toast(r.error, 'error')
      return
    }
    toast('예시 프로필로 입장했어요', 'success')
    nav(tree, { replace: true })
  }

  return (
    <div className={s.entry}>
      <div className={s.main}>
        <header className={s.hero}>
          <div className={s.ornament}>
            <OrnamentArt
              shape={shown.shape}
              color={shown.color}
              tableNo={tableNo}
              size={112}
              title={`${tableNo}번 테이블 ${ornamentColorName(shown.color)} ${ornamentShapeLabel(shown.shape)} 오너먼트`}
            />
          </div>
          <p className={s.store}>{store.name}</p>
          <h1 className={s.title}>{tableNo}번 테이블</h1>
          {!occupant && <p className={s.lead}>트리에 우리 테이블이 걸리고, 쪽지와 채팅으로 다른 테이블과 이야기할 수 있어요.</p>}
          <Mark items={['D1', 'H1', 'H2']} />
        </header>

        {occupant ? (
          <section className={s.notice} aria-labelledby="entry-taken">
            <h2 id="entry-taken" className={s.noticeTitle}>
              이미 등록된 테이블이에요
            </h2>
            <p className={s.noticeText}>같은 테이블 일행이 먼저 등록했다면 이 폰에서도 함께 쓸 수 있어요. 다른 자리라면 지금 앉은 테이블의 QR을 찍어주세요.</p>
            <p className={s.noticeMeta}>
              <span>{hm(occupant.createdAt)}에 등록</span>
              <span>{peopleLabel(occupant.members)}</span>
            </p>
          </section>
        ) : (
          credits > 0 && (
            <div className={s.gift}>
              <span className={s.giftIcon} aria-hidden>
                <Gift />
              </span>
              <div className={s.giftText}>
                <p className={s.giftLabel}>
                  입장 선물 <Mark items={['H6']} />
                </p>
                <p className={s.giftValue}>크레딧 {credits}개</p>
                <p className={s.giftNote}>마음에 드는 테이블에 채팅을 걸 때 써요.</p>
              </div>
            </div>
          )
        )}

        {me && <SwitchNote me={me} store={store} tableNo={tableNo} />}
      </div>

      <div className={s.cta}>
        {occupant ? (
          <Button variant="berry" size="l" block icon={<Users />} onClick={joinTeam}>
            같은 테이블 일행으로 함께 쓰기
          </Button>
        ) : (
          <Button variant="berry" size="l" block onClick={register}>
            등록하기
          </Button>
        )}
        {IS_DEMO && !occupant && (
          <button type="button" className={s.quick} onClick={quick}>
            예시 프로필로 빠르게 입장
          </button>
        )}
      </div>
    </div>
  )
}

/** 이 폰이 다른 테이블로 들어와 있을 때: 여기서 시작하면 내 테이블이 바뀐다 */
function SwitchNote({ me, store, tableNo }: { me: Group; store: Store; tableNo: number }) {
  const fromStore = useDB((st) => st.db.stores[me.storeId]?.name)
  const where = me.storeId === store.id ? `${me.tableNo}번 테이블` : `${fromStore ?? '다른 매장'} ${me.tableNo}번 테이블`
  return (
    <div className={s.warn} role="note">
      <TriangleAlert aria-hidden />
      <div className={s.warnBody}>
        <p>
          이 폰은 지금 {where}로 들어와 있어요. 여기서 시작하면 {tableNo}번 테이블로 바뀌어요.
        </p>
        <Link to={`/s/${me.storeId}/tree`} className={s.warnLink}>
          {me.tableNo}번 테이블로 돌아가기
        </Link>
      </div>
    </div>
  )
}

function Problem({ store, title, action, children }: { store?: Store; title: string; action: ReactNode; children: ReactNode }) {
  return (
    <div className={s.problem}>
      {store && <p className={s.store}>{store.name}</p>}
      <h1 className={cx(s.title, s.problemTitle)}>{title}</h1>
      <p className={s.problemText}>{children}</p>
      <div className={s.problemAction}>{action}</div>
    </div>
  )
}
