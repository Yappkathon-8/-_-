// qrcode 브라우저 진입점에서 이 화면이 쓰는 함수만 선언한다.
// 'qrcode' 로 가져오면 @types/qrcode 가 @types/node 를 전역으로 끌어와
// 다른 화면의 타입(setTimeout 반환값 등)이 바뀌기 때문에, 진입 파일을 직접 가리킨다.

declare module 'qrcode/lib/browser.js' {
  export interface QrDataUrlOptions {
    width?: number
    margin?: number
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H'
    color?: { dark?: string; light?: string }
  }
  export function toDataURL(text: string, options?: QrDataUrlOptions): Promise<string>
}
