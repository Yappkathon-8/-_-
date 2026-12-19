// ID·쿠폰 코드 만들기.
// 라이브 모드에서는 같은 동작을 폰(먼저 화면에 반영)과 서버(진짜 기록)에서 두 번 실행한다.
// 그때 만들어지는 ID·코드가 같아야 하므로, 폰에서 만든 값을 순서대로 기록(record)해 서버로 보내고
// 서버는 그 값을 그대로 다시 쓴다(replay). 기록 중이 아니면 평소처럼 시간+난수로 만든다.

interface Tape {
  mode: 'record' | 'replay'
  items: string[]
  i: number
}

let tape: Tape | null = null

function gen(make: () => string): string {
  if (tape?.mode === 'replay' && tape.i < tape.items.length) return tape.items[tape.i++]
  const s = make()
  if (tape?.mode === 'record') tape.items.push(s)
  return s
}

/** fn 을 실행하는 동안 만든 ID·코드를 순서대로 모아 돌려준다 */
export function recordIds<T>(fn: () => T): { value: T; ids: string[] } {
  const prev = tape
  tape = { mode: 'record', items: [], i: 0 }
  try {
    const value = fn()
    return { value, ids: tape.items }
  } finally {
    tape = prev
  }
}

/** fn 을 실행하는 동안 ids 를 순서대로 다시 쓴다 (모자라면 새로 만든다) */
export function replayIds<T>(ids: string[], fn: () => T): T {
  const prev = tape
  tape = { mode: 'replay', items: ids, i: 0 }
  try {
    return fn()
  } finally {
    tape = prev
  }
}

export function newId(prefix: string): string {
  return gen(() => {
    const t = Date.now().toString(36)
    const r = Math.random().toString(36).slice(2, 7)
    return `${prefix}-${t}${r}`
  })
}

// 직원이 소리 내어 읽기 쉬운 글자만 쓴다 (0/O, 1/I 제외).
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** 쿠폰 코드. 예: "K7Q-2MX" */
export function newCouponCode(existing: Set<string>): string {
  return gen(() => {
    for (;;) {
      let s = ''
      for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
      const code = `${s.slice(0, 3)}-${s.slice(3)}`
      if (!existing.has(code)) return code
    }
  })
}

/** 사용자가 입력한 코드를 비교용으로 정규화한다. */
export function normalizeCode(input: string): string {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : s
}
