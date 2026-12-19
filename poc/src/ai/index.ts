// 목업 AI (시우: AI 산타 매칭 추천 / AI 쪽지 도우미 / AI 2차 매장 추천).
// 실제 LLM 대신 규칙 기반 점수와 문장 템플릿을 쓴다. 같은 입력이면 같은 결과가 나온다.

import { colorName, questionById } from '../data/catalog'
import { activeGroups, walkMeters, walkMinutes } from '../domain/selectors'
import type { DB, Group, GroupId, Store } from '../domain/types'

export interface SantaPick {
  group: Group
  score: number
  reasons: string[]
}

const people = (g: Group) => g.members.length

/** AI 산타의 매칭 추천 — 관심사, 인원, 선호 분위기, 오늘의 목표, 질문지 답을 비교한다. */
export function santaRecommend(db: DB, me: Group, limit = 3): SantaPick[] {
  const candidates = activeGroups(db, me.storeId).filter((g) => g.id !== me.id)
  const picks = candidates.map((g) => {
    let score = 0
    const reasons: string[] = []
    const shared = g.interests.filter((i) => me.interests.includes(i))
    if (shared.length) {
      score += 30 * shared.length
      reasons.push(`둘 다 ‘${shared.slice(0, 2).join('’, ‘')}’을 좋아해요`)
    }
    const diff = people(g) && people(me) ? Math.abs(people(g) - people(me)) : -1
    if (diff === 0) {
      score += 25
      reasons.push(`인원이 ${people(me)}:${people(g)}로 딱 맞아요`)
    } else if (diff === 1) {
      score += 12
      reasons.push(`인원이 ${people(me)}:${people(g)}라 합석하기 부담 없어요`)
    }
    if (g.mood && g.mood === me.mood) {
      score += 20
      reasons.push(`둘 다 ‘${g.mood}’ 분위기를 좋아해요`)
    }
    if (g.goal && g.goal === me.goal) {
      score += 18
      reasons.push(`오늘 목표가 ‘${g.goal}’로 같아요`)
    }
    for (const a of me.answers) {
      const b = g.answers.find((x) => x.qid === a.qid)
      if (b && b.answer === a.answer) {
        score += 10
        const q = questionById(a.qid)
        reasons.push(`‘${q?.text ?? a.qid}’에 똑같이 ‘${a.answer}’라고 답했어요`)
      }
    }
    if (!reasons.length) reasons.push('아직 겹치는 건 없지만, 새로운 사람을 만나기엔 이런 조합이 더 재밌어요')
    return { group: g, score, reasons: reasons.slice(0, 3) }
  })
  return picks.sort((a, b) => b.score - a.score || a.group.tableNo - b.group.tableNo).slice(0, limit)
}

/** AI 첫마디 추천 (시우 AI 쪽지 도우미 → 결정 3·4로 채팅 첫마디로 조정) */
export function openerSuggestions(me: Group | undefined, target: Group): string[] {
  const out: string[] = []
  const shared = me ? target.interests.filter((i) => me.interests.includes(i)) : []
  if (shared[0]) out.push(`저희도 ${shared[0]} 좋아해요! 요즘 제일 빠져 있는 거 있어요?`)
  else if (target.interests[0]) out.push(`${target.interests[0]} 좋아하신다고 봤어요. 어떻게 시작하게 됐어요?`)
  const game = target.answers.find((a) => a.qid === 'game')
  if (game) out.push(`합석하면 ${game.answer} 하고 싶다고 하셨죠? 저희 진짜 잘해요`)
  const drink = target.answers.find((a) => a.qid === 'first-drink')
  if (drink) out.push(`첫 잔 ${drink.answer} 파시군요. 저희 테이블 지금 뭐 마시는지 맞혀보세요`)
  const xmas = target.answers.find((a) => a.qid === 'xmas')
  if (xmas) out.push(`작년 크리스마스에 ${xmas.answer}였다니, 올해는 저희랑 재밌게 보내요`)
  const m = target.members[0]
  if (m) out.push(`${colorName(m.outfit.topColor)} ${m.outfit.top} 진짜 잘 어울리세요. 오늘 분위기 최고예요`)
  out.push(`메리 크리스마스! ${target.tableNo}번 테이블 오너먼트 보고 말 걸어봐요`)
  return out.slice(0, 3)
}

/** 트리 쪽지 문구 추천 (성빈: 적극적 플러팅 권장 + 시우 AI 도우미) */
export function noteSuggestions(me: Group | undefined, target?: Group): string[] {
  if (!target) {
    return [
      '산타 할아버지, 오늘은 꼭 좋은 인연 주세요',
      me ? (me.mood ? `합석하실 분! 저희 ${me.tableNo}번 테이블 ${me.mood} 분위기예요` : `합석하실 분! 저희 ${me.tableNo}번 테이블로 놀러 오세요`) : '합석하실 분 찾아요!',
      '메리 크리스마스! 오늘 여기 온 사람들 다 행복하길',
    ]
  }
  const m = target.members[0]
  const look = m ? `${colorName(m.outfit.topColor)} ${m.outfit.top}` : ''
  return [
    look ? `${target.tableNo}번 테이블 ${look} 입으신 분, 오늘 분위기 최고예요` : `${target.tableNo}번 테이블 분위기 최고예요`,
    `${target.tableNo}번 테이블 웃음소리 덕분에 여기까지 따뜻해요`,
    me ? `${target.tableNo}번 테이블! 저희 ${me.tableNo}번이랑 건배 한 번 해요` : `${target.tableNo}번 테이블 건배해요!`,
  ]
}

export interface SecondPick {
  store: Store
  score: number
  meters: number
  minutes: number
  reasons: string[]
}

/** AI 2차 매장 추천 — 두 그룹의 취향(분위기·관심사), 예산, 거리를 종합 */
export function secondStoreRecommend(db: DB, matchId: string): SecondPick[] {
  const m = db.matches[matchId]
  if (!m) return []
  const origin = db.stores[m.storeId]
  const ga = db.groups[m.a]
  const gb = db.groups[m.b]
  const groups = [ga, gb].filter(Boolean) as Group[]
  const avgBudget = groups.reduce((s, g) => s + g.budget, 0) / Math.max(1, groups.length)
  const moods = new Set(groups.map((g) => g.mood))
  const likesWine = groups.some((g) => g.interests.includes('와인') || g.answers.some((a) => a.answer === '와인'))
  const likesGame = groups.some((g) => g.mood === '게임하며' || g.interests.includes('보드게임'))
  return Object.values(db.stores)
    .filter((s) => s.id !== origin.id && s.event.active)
    .map((s) => {
      let score = 0
      const reasons: string[] = []
      const shared = s.mood.filter((x) => moods.has(x))
      if (shared.length) {
        score += 30
        reasons.push(`두 테이블이 좋아하는 ‘${shared[0]}’ 분위기예요`)
      }
      const budgetGap = Math.abs(s.priceLevel - avgBudget)
      if (budgetGap < 0.6) {
        score += 25
        reasons.push('두 테이블 예산에 잘 맞아요')
      } else if (budgetGap < 1.2) score += 10
      const meters = walkMeters(origin, s)
      const minutes = walkMinutes(meters)
      score += Math.max(0, 30 - minutes * 2)
      reasons.push(`걸어서 ${minutes}분 (${meters}m)`)
      if (likesWine && s.category.includes('와인')) {
        score += 15
        reasons.push('와인 좋아하는 분이 있어요')
      }
      if (likesGame && s.mood.includes('게임하며')) {
        score += 12
        reasons.push('게임하기 좋은 곳이에요')
      }
      if (s.coupons.welcome.enabled) reasons.push(`웰컴 쿠폰: ${s.coupons.welcome.benefit}`)
      return { store: s, score, meters, minutes, reasons: reasons.slice(0, 4) }
    })
    .sort((a, b) => b.score - a.score)
}

/** 봇 테이블의 채팅 답장 (시뮬레이션용) */
export function botReply(bot: Group, text: string, turn: number): string {
  const drink = bot.answers.find((a) => a.qid === 'first-drink')?.answer ?? '하이볼'
  const game = bot.answers.find((a) => a.qid === 'game')?.answer ?? '밸런스 게임'
  if (/합석|오세요|갈게|가도/.test(text)) return '좋아요! 저희도 합석하기 누를게요'
  if (/몇 ?명|인원/.test(text)) return `저희 ${bot.members.length}명이에요!`
  if (/술|마셔|잔|뭐 마/.test(text)) return `저희는 ${drink} 마시는 중이에요. 거기는요?`
  if (/게임/.test(text)) return `게임 좋아요! 합석하면 ${game} 한 판 어때요?`
  if (/어디|동네|사세요|살아요/.test(text)) return '저희 다 근처 살아요. 퇴근하고 바로 왔어요'
  if (/나이|몇 ?살|학번/.test(text)) return '그건 합석하면 알려드릴게요 ㅋㅋ'
  if (/일|직업|회사/.test(text)) return '다들 회사원이에요. 오늘은 일 얘기 금지!'
  const pool = [
    'ㅋㅋㅋ 좋네요',
    '오 진짜요? 저희도요!',
    '크리스마스에 이렇게 얘기하는 것도 인연이네요',
    `${bot.interests[0] ?? '여행'} 얘기 나오니까 반갑다`,
    '트리에 쪽지 거신 거 혹시 그쪽이에요?',
  ]
  return pool[turn % pool.length]
}

export function botOpener(bot: Group, other: Group | undefined): string {
  const i = bot.interests[0]
  return other
    ? `안녕하세요! ${bot.tableNo}번 테이블이에요. ${i ? `${i} 좋아하는 ` : ''}${bot.members.length}명이에요 🙂`
    : '안녕하세요!'
}

export const isBotGroup = (db: DB, id: GroupId) => !!db.groups[id]?.isBot
