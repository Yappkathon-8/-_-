// 채팅·쿠폰·2차 화면이 같이 쓰는 문구 도우미.

/** 받침에 맞춰 '로/으로'를 붙인다. 예: 펍 루돌프로, 포차 눈사람으로 */
export function withRo(name: string): string {
  const code = name.charCodeAt(name.length - 1)
  if (Number.isNaN(code) || code < 0xac00 || code > 0xd7a3) return `${name}(으)로`
  const jong = (code - 0xac00) % 28
  // 받침 없음(0)이나 ㄹ 받침(8)은 '로'
  return jong === 0 || jong === 8 ? `${name}로` : `${name}으로`
}

/** 예산 라벨의 앞부분만. '적당히 (1인 2~4만원)' → '적당히' */
export function shortBudget(label: string): string {
  const i = label.indexOf(' (')
  return i > 0 ? label.slice(0, i) : label
}
