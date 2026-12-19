// 테이블 QR (대현 H1: 테이블오더 QR로 들어오는 경로, H2: 가게별 링크).
// QR 이미지는 브라우저에서 바로 만든다. 서버나 외부 이미지 없이 동작한다.

import { toDataURL } from 'qrcode/lib/browser.js'
import { useEffect, useState } from 'react'

/** 앱이 열린 주소 (해시 앞부분). 정적 호스팅·LAN 주소 어디서든 그대로 쓴다. */
export function appBase(): string {
  return `${location.origin}${location.pathname}`
}

/** 테이블 QR 이 담는 주소 */
export function tableQrUrl(storeId: string, tableNo: number): string {
  return `${appBase()}#/qr/${storeId}/${tableNo}`
}

/** 매장 소개 링크 (가게별 링크) */
export function storePageUrl(storeId: string): string {
  return `${appBase()}#/store/${storeId}`
}

/** 주소 목록 → QR 이미지(data URL). 만드는 중이거나 실패한 주소는 빠져 있다. */
export function useQrImages(urls: string[]): Record<string, string> {
  const key = urls.join('\n')
  const [images, setImages] = useState<Record<string, string>>({})
  useEffect(() => {
    let alive = true
    const list = key ? key.split('\n') : []
    Promise.all(
      list.map((url) =>
        toDataURL(url, {
          width: 480,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#4A2B22', light: '#FFFFFF' },
        })
          .then((src) => [url, src] as const)
          .catch(() => [url, ''] as const),
      ),
    ).then((pairs) => {
      if (!alive) return
      const next: Record<string, string> = {}
      for (const [url, src] of pairs) if (src) next[url] = src
      setImages(next)
    })
    return () => {
      alive = false
    }
  }, [key])
  return images
}
