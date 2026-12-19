import '@fontsource/bagel-fat-one/400.css'
import '@fontsource/gaegu/400.css'
import '@fontsource/gaegu/700.css'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './styles/global.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { IS_LIVE } from './app/mode'
import { router } from './routes'
import { startSim } from './sim'
import { startLive } from './store/live'
import { startSync } from './store/sync'

// 라이브에는 상단 바가 없다
document.documentElement.style.setProperty('--bar-h', IS_LIVE ? '0px' : '52px')

if (IS_LIVE) {
  // 얍식당 라이브: 서버와 동기화
  startLive()
} else {
  // 데모: 이 브라우저 안의 창끼리 동기화 + 봇 시뮬레이션
  startSync()
  startSim()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
