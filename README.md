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

노션 「테이블 트리」 기획(초안·예원·성빈·대현·시우)을 모두 반영한 시연용 웹앱입니다. 데이터는 전부 목업이에요.

```bash
cd poc
npm install
npm run dev        # http://localhost:5173
npm run build      # 타입 검사 + 정적 빌드 (dist/)
```

Docker로 띄우기 (nginx로 정적 서빙, 이미지 약 60MB):

```bash
cd poc
docker compose up -d --build   # → http://localhost:8787 (기본은 이 컴퓨터에서만 열림)
# 같은 와이파이의 다른 기기에서도 열려면: BIND=0.0.0.0 docker compose up -d --build
# 새 코드를 받은 뒤에는: git pull && docker compose up -d --build
```

- 상단 PoC 바에서 손님 앱, 사장님 관리자, 매장 스크린, 기획 반영표, 시연 가이드를 오갈 수 있습니다.
- 각 기능 옆의 선물 태그가 그 기능이 누구 기획에서 왔는지 보여줍니다. 누르면 노션 원문과 조정 사유가 나오고, 상단의 '기획자 마커'로 켜고 끌 수 있어요.
- 2기기 시연: 같은 브라우저에서 창을 두 개 열고 서로 다른 테이블 QR로 입장하면 실시간으로 이어집니다. 순서는 앱의 '시연 가이드'에 있습니다.
- 기획끼리 충돌한 8가지와 그 결정은 [설계 문서](./docs/specs/2026-12-19-table-tree-poc-design.md)에 정리했습니다.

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
