import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  // 상대 경로로 빌드해 라이브(/)와 데모(/demo/) 두 경로에서 같은 빌드가 열리게 한다
  base: './',
  plugins: [react()],
  server: {
    // 같은 와이파이의 폰으로 시연할 때 LAN 주소로 접속
    host: true,
    // 개발 중 라이브 API 는 따로 띄운 서버로 (npm run server)
    proxy: { '/api': { target: process.env.API_TARGET ?? 'http://localhost:8787', changeOrigin: true } },
  },
  // 서버 번들(server/index.ts)은 의존성까지 한 파일로 묶는다
  ssr: { noExternal: true },
  build: {
    chunkSizeWarningLimit: 1600,
    copyPublicDir: !isSsrBuild,
  },
}))
