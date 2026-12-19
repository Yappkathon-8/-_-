# Yappkathon-8

YAPP 8th 해커톤 프로젝트 저장소입니다.

## 📌 개요

| 항목 | 내용 |
| --- | --- |
| 프로젝트명 | (미정) |
| 기간 | (미정) |
| 팀원 | (미정) |

## 🗂 저장소 구조

```
.
├── README.md    # 프로젝트 개요 (이 문서)
├── IDEAS.md     # 아이디어 공유 보드
├── docs/specs/  # 설계 문서 (테이블 트리 PoC 설계)
└── poc/         # 테이블 트리 PoC 웹앱 (Vite + React + three.js)
```

## 🎄 테이블 트리 PoC

노션 「테이블 트리」 기획(초안·예원·성빈·대현·시우)과 1차 리뷰 수정사항을 반영한 웹앱입니다.

| 주소 | 내용 |
|---|---|
| `/` | **라이브**: 얍식당 한 곳. 여러 폰이 서버를 통해 같은 데이터를 봅니다. 첫 화면에서 손님용과 매장용을 고릅니다. |
| `/demo/` | **데모**: 가상 매장 6곳과 봇 테이블. 이 브라우저 안에서만 돌고, 상단 바에 시연 가이드·기획 반영표·기획자 마커가 있습니다. |

### 서버에 띄우기 (Docker)

```bash
git clone https://github.com/Yappkathon-8/-_-.git table-tree
cd table-tree/poc
docker compose up -d --build        # → http://127.0.0.1:8787
# 새 코드를 받은 뒤에는: git pull && docker compose up -d --build
```

- **포트 열기:** 같은 서버의 nginx만 접근한다면 기본값 그대로 두세요. 다른 기기나 다른 컨테이너의 nginx가 접근한다면 `poc/.env`에 `BIND=0.0.0.0`을 넣으세요.
- **지우기 PIN:** '테스트 데이터 지우기'에 PIN을 걸려면 `poc/.env`에 `RESET_PIN=1234`를 넣으세요.
- **데이터 보관:** 라이브 데이터와 어필 사진은 Docker 볼륨 `tabletree-data`에 남아서, 컨테이너를 다시 만들어도 유지됩니다.
- **nginx:** 동기화가 롱폴링(25초)이라 WebSocket 설정은 필요 없습니다. 기본 `proxy_read_timeout`(60초)이면 충분하고, 어필 사진 업로드를 위해 `client_max_body_size`는 3MB 이상을 권합니다.

### 개발

```bash
cd poc
npm install
npm run server     # 라이브 API 서버 (http://localhost:8787, 빌드된 화면도 서빙)
npm run dev        # 화면 개발 서버 (http://localhost:5173, /api 는 8787 로 프록시)
npm run build      # 타입 검사 + 화면 빌드(dist) + 서버 번들(dist-server)
```

기획끼리 충돌한 결정과 수정사항은 [설계 문서](./docs/specs/2026-12-19-table-tree-poc-design.md)에 정리했습니다.

## 🤝 협업 규칙

### 브랜치

- `main` : 배포 가능한 상태만 유지
- `feat/<기능명>` : 기능 개발
- `fix/<이슈명>` : 버그 수정

### 커밋 메시지

```
<type>: <요약>

예) feat: 로그인 API 추가
    docs: README 저장소 구조 보완
```

`feat`, `fix`, `docs`, `refactor`, `test`, `chore` 를 사용합니다.

### 작업 흐름

1. `main` 에서 브랜치를 생성합니다.
2. 작업 후 PR 을 올립니다.
3. 팀원 1명 이상 리뷰 후 머지합니다.

## 💡 아이디어 제안

아이디어는 [IDEAS.md](./IDEAS.md) 에 템플릿을 복사해 추가해주세요.
