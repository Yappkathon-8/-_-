// 어필 사진 (예원 수정사항: 어필하기에서 본인 사진을 넣는다).
// 폰 사진은 커서 긴 변 720px JPEG 로 줄인 뒤, 라이브는 서버에 올려 주소를 받고 데모는 data URL 로 둔다.

import { IS_LIVE } from '../app/mode'
import type { Result } from '../domain/types'
import { uploadPhoto } from '../store/live'

const MAX = 720

async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('image'))
      el.src = url
    })
    const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * k))
    const h = Math.max(1, Math.round(img.naturalHeight * k))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.82))
  } finally {
    URL.revokeObjectURL(url)
  }
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('read'))
    r.readAsDataURL(blob)
  })
}

/** 고른 사진 파일을 줄여서 저장하고, 화면에 쓸 사진 주소를 돌려준다. */
export async function savePhoto(file: File): Promise<Result<string>> {
  if (!file.type.startsWith('image/')) return { ok: false, code: 'type', error: '사진 파일만 올릴 수 있어요.' }
  try {
    const blob = await shrink(file)
    if (IS_LIVE) return await uploadPhoto(blob)
    return { ok: true, value: await toDataUrl(blob) }
  } catch {
    return { ok: false, code: 'photo', error: '사진을 읽지 못했어요. 다른 사진으로 해볼까요?' }
  }
}
