# 테이블 트리 PoC — 컨테이너 안에서 빌드하고, 정적 결과물(dist)을 nginx 로 서빙한다.
#
#   docker build -t table-tree-poc .
#   docker run -d --name table-tree-poc -p 8787:80 table-tree-poc
#   → http://localhost:8787

# 1) 빌드 — TypeScript 7·Rolldown 네이티브 바이너리가 glibc 용이라 Debian 계열 이미지를 쓴다
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# 2) 서빙
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
