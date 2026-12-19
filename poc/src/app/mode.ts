// 실행 모드.
// - 라이브(기본): 얍식당 한 곳. 여러 폰이 서버(/api/live)로 같은 데이터를 본다. 봇 없음.
// - 데모(/demo/ 경로): 가상 매장 6곳 + 봇 테이블. 이 브라우저 안에서만 돌고, 같은 브라우저 창끼리 동기화된다.
// 같은 빌드를 두 경로에 올리고, 주소의 경로로 모드를 고른다.

export type Mode = 'live' | 'demo'

const isDemoPath = (p: string) => /^\/demo(\/|$)/.test(p)

export const MODE: Mode = typeof location !== 'undefined' && isDemoPath(location.pathname) ? 'demo' : 'live'
export const IS_DEMO = MODE === 'demo'
export const IS_LIVE = MODE === 'live'

/** 라이브 매장 */
export const LIVE_STORE_ID = 'st-yapp'
/** 데모의 기본 매장 */
export const DEMO_HOME_STORE_ID = 'st-rudolph'
/** 지금 모드의 기본 매장 (관리자·스크린 링크 등) */
export const HOME_STORE_ID = IS_LIVE ? LIVE_STORE_ID : DEMO_HOME_STORE_ID

/** 다른 모드의 같은 화면으로 가는 주소. hash 는 '#/...' 형태. */
export function modeUrl(mode: Mode, hash = '#/'): string {
  return `${location.origin}${mode === 'demo' ? '/demo/' : '/'}${hash}`
}

/** 이 앱 안의 해시 경로를 완전한 주소로 (QR, 새 창 열기용) */
export function appUrl(hash: string): string {
  return `${location.origin}${location.pathname}${hash.startsWith('#') ? hash : `#${hash}`}`
}
