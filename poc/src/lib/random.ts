// 결정적 난수 — 시드 데이터가 새로고침해도 같게 나오도록.

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export type Rng = () => number

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const rngFor = (key: string) => mulberry32(hashString(key))

export function pick<T>(rng: Rng, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]
}

export function int(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

export function pickN<T>(rng: Rng, arr: readonly T[], n: number): T[] {
  const copy = arr.slice()
  const out: T[] = []
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0])
  return out
}

/** Math.random 기반 (시뮬레이션 런타임용) */
export const rand = {
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(Math.random() * arr.length)]
  },
  int(min: number, max: number) {
    return min + Math.floor(Math.random() * (max - min + 1))
  },
  chance(p: number) {
    return Math.random() < p
  },
}
