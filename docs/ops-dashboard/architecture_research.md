# architecture_research.md — Ops Console (nextidealab.app 관리자 대시보드)

> 상태: 초안 v0.1 (2026-10-05) · Source of Truth. 코드 변경은 `plan.md` 확정 + "구현해" 이후에만 한다.
> 와이어프레임: `wireframe_main.html`

---

## 0. 한 줄 목표

nextidealab.app의 `/devlog` 안에 **관리자 전용 Ops Console**을 추가해, 바이브코딩 포트폴리오 전체(Notion·Vercel·GA4·GitHub)와 Dev Log를 한 화면에서 보고 "다음에 뭘 해야 하는지"를 즉시 판단한다.

## 1. 현재 상태 (폴더 검토 결과)

| 항목 | 내용 |
|---|---|
| 스택 | React 19 · Vite 7 · Tailwind 3 · Firebase(Firestore/Auth/Storage) · framer-motion · Vercel(GitHub push 자동배포) |
| 라우팅 | 라우터 없음. `App.jsx`의 `view` state로 화면 전환. `vercel.json`은 전 경로 → `/` rewrite |
| Devlog | `DevlogView.jsx` 1,599줄 단일 파일. 프로젝트/로그/아이디어/수익/관리자 로그인 전부 포함 |
| 데이터 | Firestore `devlog_projects`, `devlog_logs`, `devlog_ideas` |
| 디자인 | `GEMINI.md` §2 팔레트(#050a14 계열, 시안 #00d4ff) + Space Grotesk/Mono. 값이 `DevlogView` 내부 `COLORS` 객체에 하드코딩 |
| 관리자 | Firebase Auth 로그인 여부(`!!user`)를 `isAdmin`으로 사용 |

## 2. 문제 정의 (제1원칙)

1. **원본 이중화** — Notion `Projects [NIL]`(Stage/Tier/Health/Deploy/Revenue Path/Payment Ready/Next Action…)과 Firestore `devlog_projects`(progress/revenue…)가 따로 존재 → 이중 입력, 불일치.
2. **수동 입력** — 진행률·수익만 있고 트래픽/배포/커밋 등 실측 신호가 없음.
3. **확장 불가 구조** — 단일 거대 파일, URL 없는 state 라우팅.
4. **보안 맹점** — Firestore 규칙이 `request.auth != null`만 확인. Auth 계정이 늘면 수익·아이디어 데이터가 노출됨. (`isAdmin`은 UI 숨김일 뿐)

## 3. 소스별 연동 가능성 (2026-10-05 점검)

| 소스 | 상태 | 확보 가능한 데이터 | 연동 방식 (서버리스) |
|---|---|---|---|
| Notion | ✅ 연결 확인 | Projects [NIL] 22행: Stage, Tier, Health, Deploy Status, Revenue Path, Payment Ready, Promo, Stack, Dev Environment, Last Touched, Next Action, Resume Condition, Weekly Focus, Repo, Live URL, Hours Total, Completion. + Tasks/Roadmap/Dev Log DB | Notion API (Integration token) |
| Vercel | ✅ 연결 확인 | 팀 1개, 프로젝트 17개. 배포 상태/횟수/최근 배포일 | Vercel REST API (token) |
| GA4 | ⚠️ 인증 필요 | 방문자·세션·전환 (프로젝트별 Property) | GA Data API + 서비스 계정 (Property에 뷰어 권한 부여) |
| GitHub | ⚠️ 토큰 필요 | 커밋·PR·최근 push (Repo URL은 Notion에 이미 있음) | GitHub REST API (fine-grained PAT, read-only) |

> 프로젝트 매핑 키: Notion `Repo`(GitHub), `Live URL`(Vercel 도메인). 추가 컬럼 필요: `Vercel Project`, `GA Property ID` (Notion Projects에 text 2개 추가).

## 4. 목표 아키텍처

```
 Notion ─┐
 Vercel ─┤  Vercel Cron (매일 06:00 KST)      Firestore                 React (관리자만)
 GA4 ────┼─▶ /api/sync (serverless, Node) ─▶ devlog_snapshots/{date} ─▶ /devlog/ops
 GitHub ─┘   · Firebase Admin SDK                devlog_projects (공개용 사본)
                                               devlog_logs (단일 소스)
```

핵심 결정:

- **D1. 프로젝트 원본 = Notion.** `/api/sync`가 Notion → Firestore `devlog_projects`로 단방향 동기화(공개 필드만). Notion에서만 수정하면 사이트가 따라온다.
- **D2. Dev Log 원본 = Firestore `devlog_logs`.** 사이트 UI(ADD LOG)로 작성, 기존 워크플로우 유지. Notion Dev Log는 1회 이관 후 읽기 전용.
- **D3. 실측 지표 = 스냅샷 컬렉션.** 대시보드는 외부 API를 직접 호출하지 않고 `devlog_snapshots`만 읽는다 (빠름, 키 노출 없음, 비용 0).
- **D4. 공개/비공개 분리.** 공개 `/devlog` 그대로 유지. `/devlog/ops`는 관리자 UID만 접근.
- **D5. 새 의존성 최소화.** 라우팅은 `window.location` + History API 최소 구현(라이브러리 미추가). Firebase Admin은 `/api`에서만 사용(클라이언트 번들 영향 없음).

## 5. Firestore 스키마 (추가분)

```js
// devlog_snapshots/{YYYY-MM-DD}   — 관리자 전용
{
  date: "2026-10-05",
  syncedAt: Timestamp,
  projects: {
    "<notionPageId>": {
      name, stage, tier, health, deployStatus, revenuePath, paymentReady,
      nextAction, lastTouched, hoursTotal,
      vercel:  { project, lastDeployAt, lastState, deploys7d },
      ga:      { visitors7d, sessions7d, series14d: number[] },
      github:  { commits7d, lastPushAt }
    }
  },
  totals: { visitors7d, commits7d, deployErrors }
}

// devlog_projects (기존) — 추가 필드
{ notionId, tier, health, paymentReady, revenuePath, syncedFromNotion: true }
```

## 6. 보안 규칙 변경 (1단계 필수)

```js
function isAdmin() { return request.auth != null && request.auth.uid == "<ADMIN_UID>"; }

match /devlog_projects/{id} { allow read: if true;  allow write: if isAdmin(); }
match /devlog_logs/{id}     { allow read: if true;  allow write: if isAdmin(); }
match /devlog_ideas/{id}    { allow read, write: if isAdmin(); }
match /devlog_snapshots/{id}{ allow read: if isAdmin(); allow write: if false; } // 서버(Admin SDK)만 쓰기
```

- Firebase Auth에서 신규 가입 비활성화 확인.
- ⚠️ `revenue`, `revenueHistory`, `targetMRR`는 현재 `devlog_projects`(공개 read) 문서 안에 있음 → 공개 문서에서 분리해 `devlog_private/{projectId}`(관리자 전용)로 이동 필요. **UI 숨김만으로는 규칙상 누구나 읽을 수 있다.**

## 7. 프론트엔드 구조

```
src/presentation/views/devlog/
├── DevlogView.jsx        ← 공개 페이지 (분리 후 얇게)
├── ops/
│   ├── OpsConsole.jsx    ← 관리자 가드 + 탭 레이아웃
│   ├── OverviewTab.jsx   ← KPI, Needs Attention, Funnel, Activity, Stack
│   ├── ProjectsTab.jsx   ← 카드 그리드 + Stage/Tier 필터
│   ├── DevLogTab.jsx     ← 타임라인 + ADD/EDIT LOG
│   ├── RevenueTab.jsx    ← 기존 REVENUE TRACKER/HISTORY 이전
│   └── IdeasTab.jsx      ← 기존 IDEA VAULT 이전
├── hooks/useSnapshots.js, useDevlogData.js
└── theme.js              ← COLORS/FONTS 단일 모듈 (GEMINI.md §2 값 그대로)
```

- 기능 변경 없는 **추출 리팩터링**을 먼저 하고(동작 동일 확인), 그 위에 Ops 탭을 추가한다.
- 라우트: `/devlog`(공개), `/devlog/ops`(관리자). 비로그인 접근 시 로그인 모달.

## 8. "Needs Attention" 규칙 (대시보드 핵심 가치)

| 규칙 | 판정 |
|---|---|
| 배포 오류 | `Deploy Status = 배포 오류` 또는 Vercel 최근 배포 ERROR |
| 돈 안 되는 Tier A | `Tier = A` 이고 `Payment Ready ≠ 연동 완료` |
| 수익 경로 없는 Live | `Stage = Live` 이고 `Revenue Path = 없음` |
| Building 중 주의/막힘 | `Stage = Building` 이고 `Health ≠ 정상` |
| 방치 | `Last Touched` 14일 이상 + Stage가 Live/Building |
| 트래픽 정체 | GA 7일 방문자 전주 대비 -30% 이하 (GA 연결 후) |

현재 Notion 실데이터로 계산 시 10개 프로젝트가 걸림 (admin-os 배포 오류, HonestPick/Lineup/The Canteen Tier A 결제 미연동, Live 5개 수익 경로 없음 등).

## 9. 구현 단계 (plan.md 입력)

| Phase | 내용 | 산출물 | 선행조건 |
|---|---|---|---|
| 1 | Firestore 규칙 강화 + 민감 필드 분리 + 간이 라우팅 + `theme.js` | 보안 패치, `/devlog/ops` 진입 | 관리자 UID 확인 |
| 2 | `DevlogView` 분리(동작 동일) | 파일 분리 PR | — |
| 3 | Ops Overview/Projects 탭 (Notion 기준 데이터, 임시 수동 동기화 스크립트) | 와이어프레임 반영 UI | Notion Integration token |
| 4 | `/api/sync` + Vercel Cron (Notion + Vercel) | 일일 스냅샷 | Vercel token, Firebase Admin 키(서버 env) |
| 5 | Dev Log 탭 통합 + Notion Dev Log 1회 이관 | 단일 로그 화면 | — |
| 6 | GA4, GitHub 연결 | 트래픽·커밋 위젯 실데이터 | GA 서비스 계정, GitHub PAT |

## 10. 리스크 / 오픈 이슈

- **Firebase Admin 서버 키**: Vercel env에만 저장. 레포 커밋 금지 (`GEMINI.md` §7 준수).
- **Notion 속성 매핑**: `Vercel Project`, `GA Property ID` 컬럼 신설 필요.
- **Dev Log 이관 범위**: Notion Dev Log 기존 행 수/형식 확인 후 이관 스크립트 설계.
- **GA 권한**: 프로젝트별 Property 여부(공용 하나인지) 확인 필요.
- **Hours 데이터**: Notion Dev Log의 Hours를 Ops 대시보드에서 쓸지(= Notion 유지) 결정 필요 → D2와 충돌 가능, Phase 5에서 확정.
- 이 문서의 수치(프로젝트 수, 집계)는 2026-10-05 Notion/Vercel 조회 시점 값.
