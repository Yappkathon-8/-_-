// 라이브 연결 상태 띠. 연결이 끊겼을 때만 작게 보인다.

import { IS_LIVE } from '../../app/mode'
import { useLive } from '../../store/live'

export function LiveStatus() {
  const status = useLive((s) => s.status)
  if (!IS_LIVE || status === 'online') return null
  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        top: 8,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 120,
        padding: '8px 14px',
        borderRadius: 999,
        background: 'var(--cocoa)',
        color: '#fff7f2',
        fontSize: 13,
        fontWeight: 700,
        boxShadow: 'var(--shadow-2)',
      }}
    >
      {status === 'connecting' ? '얍식당 서버에 연결하는 중이에요' : '연결이 끊겼어요. 다시 연결하는 중이에요'}
    </div>
  )
}
