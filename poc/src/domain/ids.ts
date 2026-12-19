// 여러 창이 동시에 상태를 만들 수 있어서(BroadcastChannel 동기화) 순번 대신 시간+난수 ID를 쓴다.

export function newId(prefix: string): string {
  const t = Date.now().toString(36)
  const r = Math.random().toString(36).slice(2, 7)
  return `${prefix}-${t}${r}`
}

// 직원이 소리 내어 읽기 쉬운 글자만 쓴다 (0/O, 1/I 제외).
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** 쿠폰 코드. 예: "K7Q-2MX" */
export function newCouponCode(existing: Set<string>): string {
  for (;;) {
    let s = ''
    for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
    const code = `${s.slice(0, 3)}-${s.slice(3)}`
    if (!existing.has(code)) return code
  }
}

/** 사용자가 입력한 코드를 비교용으로 정규화한다. */
export function normalizeCode(input: string): string {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : s
}
