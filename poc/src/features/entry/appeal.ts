// 원탭 등록과 어필 모달이 같이 쓰는 도우미.
// 예원 수정사항: 등록은 '등록하기' 한 번(인원은 비어 있어도 된다), 사진·SNS·인원은 어필 모달에서 채운다.

import { ACCESSORIES, HAIR_COLORS, ORNAMENT_COLORS, ORNAMENT_SHAPES, OUTFIT_COLORS, QUESTIONS, SKIN_TONES, TOP_TYPES } from '../../data/catalog'
import { newId } from '../../domain/ids'
import type { GroupProfile } from '../../domain/logic'
import type { Answer, Gender, Member, Outfit, Scope } from '../../domain/types'
import { rand } from '../../lib/random'

export const INTRO_MAX = 40
export const MAX_PER_GENDER = 6
export const MAX_INTERESTS = 5
export const SNS_MAX = 30

/** SNS 공개 범위 선택지. 기본은 합석 후 공개 (설계 문서 2절 PoC 판단) */
export const SNS_SCOPES: Scope[] = ['public', 'chat', 'matched']
export const DEFAULT_SNS_SCOPE: Scope = 'matched'

export const SCOPE_HELP: Record<Scope, string> = {
  public: '트리를 보는 모든 테이블에 보여요.',
  chat: '우리와 채팅한 테이블에만 보여요.',
  matched: '합석한 테이블에만 보여요.',
  private: '아무에게도 보이지 않아요.',
}

// ───────── 원탭 등록 ─────────

export function randomOrnament(): GroupProfile['ornament'] {
  return { shape: rand.pick(ORNAMENT_SHAPES).shape, color: rand.pick(ORNAMENT_COLORS) }
}

/** '등록하기' 한 번으로 만드는 기본 프로필. 나머지는 어필 모달에서 채운다. */
export function oneTapProfile(ornament: GroupProfile['ornament']): GroupProfile {
  return { members: [], ornament, answers: [], interests: [], mood: '', intro: '', budget: 2, goal: '' }
}

// ───────── 인원·아바타 ─────────

// 멤버마다 다른 옷을 입혀 처음부터 미리보기가 귀엽게 보이도록 한다 (번호로 정해지는 기본 옷).
const PRESETS: Pick<Outfit, 'top' | 'topColor' | 'acc' | 'accColor'>[] = [
  { top: '니트', topColor: '#C8102E', acc: '머플러', accColor: '#EFE6D2' },
  { top: '코트', topColor: '#A8743F', acc: '볼캡', accColor: '#24365E' },
  { top: '니트', topColor: '#1F5C45', acc: '없음', accColor: '#C8102E' },
  { top: '반팔', topColor: '#E8A0B4', acc: '볼캡', accColor: '#EFE6D2' },
  { top: '코트', topColor: '#24365E', acc: '머플러', accColor: '#C8102E' },
  { top: '니트', topColor: '#D9A520', acc: '머플러', accColor: '#1F5C45' },
]
const HAIR_ORDER = [0, 2, 1, 3, 0, 2]

export function defaultOutfit(i: number): Outfit {
  const p = PRESETS[i % PRESETS.length]
  return { ...p, skin: SKIN_TONES[i % SKIN_TONES.length], hair: HAIR_COLORS[HAIR_ORDER[i % HAIR_ORDER.length]] }
}

/** 옷만 무작위로 바꾼다. 피부색·머리색은 그대로 둔다. */
export function shuffleLook(o: Outfit): Outfit {
  const topColor = rand.pick(OUTFIT_COLORS).hex
  const others = OUTFIT_COLORS.filter((c) => c.hex !== topColor)
  return { ...o, top: rand.pick(TOP_TYPES), topColor, acc: rand.pick(ACCESSORIES), accColor: rand.pick(others).hex }
}

/** 화면에 보일 멤버 이름. 닉네임이 비어 있으면 '멤버 1' 처럼 보인다. */
export function memberName(m: { nickname: string }, i: number): string {
  return m.nickname.trim() || `멤버 ${i + 1}`
}

export function genderCounts(members: Pick<Member, 'gender'>[]): { male: number; female: number } {
  let male = 0
  for (const m of members) if (m.gender === '남') male++
  return { male, female: members.length - male }
}

/** '남 2명, 여 1명' / '인원 미정' */
export function peopleLabel(members: Pick<Member, 'gender'>[]): string {
  if (!members.length) return '인원 미정'
  const { male, female } = genderCounts(members)
  return [male && `남 ${male}명`, female && `여 ${female}명`].filter(Boolean).join(', ')
}

/** 남/여 인원 수에 맞춰 멤버를 만든다. 남는 기존 멤버의 옷·닉네임은 그대로, 새 멤버는 기본 옷과 '멤버 N'. */
export function buildMembers(existing: Member[], male: number, female: number): Member[] {
  const want: Record<Gender, number> = { 남: male, 여: female }
  const used: Record<Gender, number> = { 남: 0, 여: 0 }
  const out: Member[] = []
  for (const m of existing) {
    if (used[m.gender] < want[m.gender]) {
      out.push(m)
      used[m.gender]++
    }
  }
  const names = new Set(out.map((m) => m.nickname))
  let n = 1
  for (const g of ['남', '여'] as Gender[]) {
    for (let k = used[g]; k < want[g]; k++) {
      while (names.has(`멤버 ${n}`)) n++
      const nickname = `멤버 ${n}`
      names.add(nickname)
      out.push({ id: newId('m'), nickname, gender: g, outfit: defaultOutfit(n - 1), meta: {} })
    }
  }
  return out
}

// ───────── SNS ─────────

/** 입력값에서 인스타그램 아이디만 남긴다 (@ 없이) */
export function handleInput(raw: string): string {
  return raw.replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, SNS_MAX)
}
export const toHandle = (id: string) => (id ? `@${id}` : '')
export const fromHandle = (v: string | undefined) => (v ?? '').trim().replace(/^@+/, '')

// ───────── 질문 ─────────

const questionOrder = (qid: string) => {
  const i = QUESTIONS.findIndex((q) => q.id === qid)
  return i < 0 ? QUESTIONS.length : i
}

export function sortAnswers(answers: Answer[]): Answer[] {
  return [...answers].sort((a, b) => questionOrder(a.qid) - questionOrder(b.qid))
}
