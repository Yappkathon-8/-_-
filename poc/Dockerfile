# 테이블 트리 — 화면을 빌드하고, Node 서버 하나로 화면 + 얍식당 라이브 API 를 띄운다.
#
#   docker compose up -d --build
#   → http://localhost:8787 (라이브: 얍식당)   http://localhost:8787/demo/ (데모)

# 1) 빌드 — TypeScript 7·Rolldown 네이티브 바이너리가 glibc 용이라 Debian 계열 이미지를 쓴다
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# 2) 실행 — 서버 번들은 의존성까지 한 파일이라 node_modules 가 필요 없다
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8787 DATA_DIR=/data STATIC_DIR=/app/dist
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
VOLUME /data
EXPOSE 8787
CMD ["node", "dist-server/index.js"]
