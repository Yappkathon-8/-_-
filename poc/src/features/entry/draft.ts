// 등록·수정 폼의 초안 모델.
// QR 입장(초안 D1) 화면과 내 테이블 화면이 같이 쓴다.
// 화면에서는 이 초안을 고치다가 저장할 때 toProfile / finalizeMembers 로 도메인 값(GroupProfile)으로 바꾼다.

import { ACCESSORIES, OUTFIT_COLORS, QUESTIONS, SKIN_TONES, TOP_TYPES, HAIR_COLORS } from '../../data/catalog'
import { newId } from '../../domain/ids'
import type { GroupProfile } from '../../domain/logic'
import type { Answer, Gender, Group, Member, MetaKey, OrnamentShape, Outfit, Scope } from '../../domain/types'
import { rand } from '../../lib/random'

export const MAX_MEMBERS = 6
/** 대현 H5: 백지 대신 질문 — 최소 3개는 답하게 한다 */
export const MIN_ANSWERS = 3
export const MAX_INTERESTS = 5
export const INTRO_MAX = 60

/** 성별은 처음엔 비어 있다. 저장하기 전에 반드시 고르게 한다(결정 5: 성비를 항상 보여주므로). */
export type DraftMember = Omit<Member, 'gender'> & { gender: Gender | null }

export interface AppealDraft {
  answers: Answer[]
  interests: string[]
  mood: string
  goal: string
  intro: string
  budget: 1 | 2 | 3
}

export interface OrnamentDraft {
  shape: OrnamentShape
  color: string
}

export interface ProfileDraft extends AppealDraft {
  members: DraftMember[]
  ornament: OrnamentDraft
}

/** 연락처 항목 순서 (selectors.META_LABEL 과 같은 순서) */
export const META_KEYS: MetaKey[] = ['instagram', 'blog', 'age', 'phone']

/** 기본 공개 범위: 연락처는 합석 후, 나이는 전체 (설계 문서 2절 PoC 판단) */
export const DEFAULT_SCOPE: Record<MetaKey, Scope> = {
  instagram: 'matched',
  blog: 'matched',
  age: 'public',
  phone: 'matched',
}

// 멤버마다 다른 옷을 입혀 처음부터 미리보기가 귀엽게 보이도록 한다.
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
  return {
    ...p,
    skin: SKIN_TONES[i % SKIN_TONES.length],
    hair: HAIR_COLORS[HAIR_ORDER[i % HAIR_ORDER.length]],
  }
}

/** 옷만 무작위로 바꾼다. 피부색·머리색은 사용자가 고른 그대로 둔다. */
export function shuffleLook(o: Outfit): Outfit {
  const topColor = rand.pick(OUTFIT_COLORS).hex
  const others = OUTFIT_COLORS.filter((c) => c.hex !== topColor)
  return {
    ...o,
    top: rand.pick(TOP_TYPES),
    topColor,
    acc: rand.pick(ACCESSORIES),
    accColor: rand.pick(others).hex,
  }
}

export function newDraftMember(i: number): DraftMember {
  return { id: newId('m'), nickname: '', gender: null, outfit: defaultOutfit(i), meta: {} }
}

export function emptyDraft(): ProfileDraft {
  return {
    members: [newDraftMember(0), newDraftMember(1)],
    ornament: { shape: 'ball', color: '#D63447' },
    answers: [],
    interests: [],
    mood: '',
    goal: '',
    intro: '',
    budget: 2,
  }
}

export function draftMembersOf(g: Pick<Group, 'members'>): DraftMember[] {
  return g.members.map((m) => ({ ...m, outfit: { ...m.outfit }, meta: { ...m.meta } }))
}

export function appealOf(g: AppealDraft): AppealDraft {
  return {
    answers: g.answers.map((a) => ({ ...a })),
    interests: [...g.interests],
    mood: g.mood,
    goal: g.goal,
    intro: g.intro,
    budget: g.budget,
  }
}

/** 화면에 보일 멤버 이름. 닉네임을 비워 두면 '멤버 1' 처럼 보인다. */
export function memberName(m: { nickname: string }, i: number): string {
  return m.nickname.trim() || `멤버 ${i + 1}`
}

export function filledMetaCount(m: Pick<Member, 'meta'>): number {
  return META_KEYS.filter((k) => m.meta[k]?.value.trim()).length
}

/** 공개 범위 계산용 — 성별을 아직 안 고른 초안 멤버도 visibleMeta 에 넘길 수 있게 한다(메타만 본다). */
export function asMember(m: DraftMember): Member {
  return { ...m, gender: m.gender ?? '남' }
}

// ───────── 검사 — 무엇이 빠졌고 어떻게 고치면 되는지 알려준다 ─────────

export function membersIssue(members: DraftMember[]): string | undefined {
  if (members.length === 0) return '인원을 1명 이상 골라주세요.'
  const left = members.filter((m) => !m.gender).length
  if (left === members.length) return '멤버마다 성별을 골라주세요.'
  if (left) return `성별을 아직 안 고른 멤버가 ${left}명 있어요.`
  return undefined
}

export function appealIssue(a: AppealDraft): string | undefined {
  if (a.answers.length < MIN_ANSWERS) return `질문에 ${MIN_ANSWERS - a.answers.length}개 더 답해주세요.`
  if (!a.mood) return '좋아하는 분위기를 골라주세요.'
  if (!a.goal) return '오늘의 목표를 골라주세요.'
  if (a.intro.trim().length > INTRO_MAX) return `한 줄 소개는 ${INTRO_MAX}자까지 쓸 수 있어요.`
  return undefined
}

// ───────── 도메인 값으로 바꾸기 ─────────

function cleanValue(key: MetaKey, raw: string): string {
  const v = raw.trim()
  // 인스타그램 아이디만 적었다면 @ 를 붙여 준다
  if (key === 'instagram' && v && /^[A-Za-z0-9._]+$/.test(v)) return `@${v}`
  return v
}

export function finalizeMembers(members: DraftMember[]): Member[] {
  return members.map((m, i) => {
    const meta: Member['meta'] = {}
    for (const key of META_KEYS) {
      const f = m.meta[key]
      const value = f ? cleanValue(key, f.value) : ''
      if (f && value) meta[key] = { value, scope: f.scope }
    }
    return {
      id: m.id,
      nickname: memberName(m, i),
      gender: m.gender ?? '남',
      outfit: { ...m.outfit },
      meta,
    }
  })
}

const questionOrder = (qid: string) => {
  const i = QUESTIONS.findIndex((q) => q.id === qid)
  return i < 0 ? QUESTIONS.length : i
}

export function sortAnswers(answers: Answer[]): Answer[] {
  return [...answers].sort((a, b) => questionOrder(a.qid) - questionOrder(b.qid))
}

export function appealPatch(a: AppealDraft): Pick<GroupProfile, 'answers' | 'interests' | 'mood' | 'goal' | 'intro' | 'budget'> {
  return {
    answers: sortAnswers(a.answers).map((x) => ({ ...x })),
    interests: [...a.interests],
    mood: a.mood,
    goal: a.goal,
    intro: a.intro.trim().slice(0, INTRO_MAX),
    budget: a.budget,
  }
}

export function toProfile(d: ProfileDraft): GroupProfile {
  return {
    members: finalizeMembers(d.members),
    ornament: { ...d.ornament },
    ...appealPatch(d),
  }
}
