import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // 상대 경로로 빌드해 정적 호스팅·아티팩트 어디서든 열리게 한다
  base: './',
  plugins: [react()],
  server: {
    // 같은 와이파이의 폰으로 2기기 시연할 때 LAN 주소로 접속
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 1600,
  },
})
