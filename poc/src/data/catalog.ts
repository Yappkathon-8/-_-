// 선택지 카탈로그 — 등록 화면, 아바타 꾸미기, 시드 생성, 목업 AI 가 함께 쓴다.

import type { Accessory, NotePaper, OrnamentShape, TopType } from '../domain/types'

/** 대현: 백지 대신 질문에 답하는 자기 어필. 남녀가 서로 궁금해하는 것 위주. */
export interface Question {
  id: string
  text: string
  options: string[]
}

export const QUESTIONS: Question[] = [
  { id: 'first-drink', text: '첫 잔은 뭘로 시작해요?', options: ['소맥', '하이볼', '와인', '생맥주', '칵테일', '논알콜'] },
  { id: 'capacity', text: '우리 테이블 주량은?', options: ['한두 잔', '반 병', '한 병', '끝까지 간다'] },
  { id: 'game', text: '합석하면 하고 싶은 건?', options: ['밸런스 게임', '이미지 게임', '보드게임', '그냥 수다'] },
  { id: 'curious', text: '상대 테이블에 제일 궁금한 건?', options: ['무슨 일 해요?', '어디서 왔어요?', '오늘 몇 차예요?', '최애 술집은?'] },
  { id: 'type', text: '이런 사람이랑 얘기하고 싶어요', options: ['드립 잘 치는 사람', '리액션 좋은 사람', '잘 들어주는 사람', '술 게임 고수'] },
  { id: 'xmas', text: '작년 크리스마스엔 뭐 했어요?', options: ['집에서 넷플릭스', '친구들과 파티', '일했어요', '기억이 안 나요'] },
  { id: 'gift', text: '크리스마스에 받고 싶은 선물은?', options: ['새 인연', '꿀잠', '여행 티켓', '맛있는 한 끼'] },
  { id: 'mbti', text: '우리 테이블 분위기 MBTI는?', options: ['E 가득', 'I 가득', '반반', '술 들어가면 E'] },
]

export const questionById = (id: string) => QUESTIONS.find((q) => q.id === id)

/** 시우: 관심사 */
export const INTERESTS = [
  '보드게임', '축구', '야구', '러닝', '헬스', '여행', '캠핑', '영화', '넷플릭스', 'K-POP', '힙합',
  '인디음악', '와인', '위스키', '요리', '고양이', '강아지', '게임', '독서', '사진', '패션', '전시',
]

/** 시우: 선호 분위기 */
export const MOODS = ['조용히 대화', '왁자지껄', '게임하며', '음악 들으며']

/** 예원: 연애 목적이 없는 솔로도 타깃 — 오늘의 목표 */
export const GOALS = ['새 친구 만들기', '같이 신나게 놀기', '설레는 인연', '분위기만 즐기기']

/** 시우: AI 2차 추천의 예산 */
export const BUDGETS: Record<1 | 2 | 3, string> = {
  1: '가볍게 (1인 2만원 이하)',
  2: '적당히 (1인 2~4만원)',
  3: '넉넉하게 (1인 4만원 이상)',
}

/** 성빈: 상의는 니트·반팔·코트, 모자류는 머플러·볼캡만 */
export const TOP_TYPES: TopType[] = ['니트', '반팔', '코트']
export const ACCESSORIES: Accessory[] = ['없음', '머플러', '볼캡']

export const OUTFIT_COLORS: { name: string; hex: string }[] = [
  { name: '레드', hex: '#C8102E' },
  { name: '포레스트', hex: '#1F5C45' },
  { name: '아이보리', hex: '#EFE6D2' },
  { name: '네이비', hex: '#24365E' },
  { name: '카멜', hex: '#A8743F' },
  { name: '그레이', hex: '#7A7F86' },
  { name: '핑크', hex: '#E8A0B4' },
  { name: '블랙', hex: '#1C1C1E' },
  { name: '머스터드', hex: '#D9A520' },
  { name: '스카이', hex: '#7DB7E0' },
]

export const SKIN_TONES = ['#F6D7C3', '#EDC3A4', '#D8A07C', '#B47A56']
export const HAIR_COLORS = ['#1B1714', '#3B2A20', '#6B4A2F', '#C9A26B', '#8E8B88']

export const colorName = (hex: string) => OUTFIT_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? ''

/** 대현: 트리 꾸미기 — 오너먼트 */
export const ORNAMENT_SHAPES: { shape: OrnamentShape; label: string }[] = [
  { shape: 'ball', label: '방울' },
  { shape: 'star', label: '별' },
  { shape: 'bell', label: '종' },
  { shape: 'gift', label: '선물상자' },
  { shape: 'candy', label: '캔디케인' },
  { shape: 'heart', label: '하트' },
]
export const ORNAMENT_COLORS = ['#D63447', '#FFC447', '#86BFE8', '#FFFFFF', '#C9B2FF', '#FF9FB6', '#3E9A6C']

/** 트리 쪽지 종이 */
export const NOTE_PAPERS: { paper: NotePaper; label: string; bg: string; ink: string }[] = [
  { paper: 'kraft', label: '크라프트', bg: '#E2BF94', ink: '#4A2B22' },
  { paper: 'snow', label: '눈송이', bg: '#FFFFFF', ink: '#4A2B22' },
  { paper: 'berry', label: '크랜베리', bg: '#D63447', ink: '#FFF7F2' },
  { paper: 'pine', label: '솔잎', bg: '#2E7A57', ink: '#FFF7F2' },
]
export const paperStyle = (p: NotePaper) => NOTE_PAPERS.find((x) => x.paper === p) ?? NOTE_PAPERS[0]

/** 성빈: 크리스마스 한정, 적극적으로 플러팅해보기를 권장 — 쪽지 예시 문구 */
export const NOTE_PROMPTS = [
  '{table}번 테이블 {color} {top} 입으신 분, 오늘 분위기 최고예요',
  '합석하실 분! 저희 {mine}번 테이블은 {game} 준비돼 있어요',
  '{table}번 테이블 웃음소리 덕분에 여기까지 따뜻해요',
  '산타 할아버지, 오늘은 꼭 좋은 인연 주세요',
  '메리 크리스마스! 오늘 여기 온 사람들 다 행복하길',
]
