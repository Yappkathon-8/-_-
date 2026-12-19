import '@fontsource/bagel-fat-one/400.css'
import '@fontsource/gaegu/400.css'
import '@fontsource/gaegu/700.css'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './styles/global.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from './routes'
import { startSim } from './sim'
import { demoQuickJoin } from './sim/demo'
import { startSync } from './store/sync'
import { actions, resetDemo, useDB } from './store/useDB'

startSync()
startSim()

// 자동 스크린샷·디버깅용 훅 (PoC 전용)
Object.assign(window, { __tt: { quickJoin: demoQuickJoin, actions, resetDemo, state: () => useDB.getState() } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
