# 관리자 인증 / Firestore 규칙 배포 가이드

관리자 = **Firebase Auth 로그인(비익명) + Firestore `admins/{uid}` 문서 존재**.
화면 게이트(`AdminAuthView`)는 UX 용이고, 실제 보호는 `firestore.rules` 가 서버에서 강제한다.

## 1회 설정 (순서 중요)

1. **Google 로그인 켜기** — Firebase 콘솔 → Authentication → 로그인 방법 → **Google** 사용 설정. 설정 → 승인된 도메인에 실제 사이트 도메인이 있는지 확인.
2. **규칙 배포** — 레포의 `firestore.rules` 를 배포한다.
   - CLI: `npx firebase-tools deploy --only firestore:rules --project <프로젝트ID>`
   - 또는 콘솔 → Firestore → Rules 에 파일 내용을 붙여넣고 게시.
3. **코드 배포** (Vercel) 후 사이트 로고 5회 클릭 → **Sign in with Google** 로 관리자 계정 로그인.
   이 시점엔 아직 미등록이라 "관리자로 등록되지 않은 계정입니다"가 나오는 게 정상이다. (Authentication → Users 에 해당 Google 계정 행이 생긴다.)
4. **관리자 등록** — Authentication → Users 에서 방금 로그인한 Google 계정 행의 **사용자 UID** 복사 → Firestore 에 컬렉션 `admins` 생성, 문서 ID = 그 UID, 필드는 아무거나(예: `role: "owner"`).
5. 다시 로그인하면 관리자 화면 진입.

> 익명(`(익명)`) 계정은 방문자용이라 관리자 등록 대상이 아니다. 반드시 Google 제공업체 행의 UID 를 쓸 것.

## 규칙 요약

| 경로 | 읽기 | 쓰기 |
|---|---|---|
| `artifacts/{appId}/public/data/projects, insights` | 공개 | 관리자 |
| `artifacts/{appId}/public/data/inquiries` | 관리자 | 누구나 create(필드/길이 검증), 수정·삭제는 관리자 |
| `devlog_projects`, `devlog_logs` | 공개 | 관리자 |
| `devlog_ideas` | 관리자 | 관리자 |
| `devlog_revenue/{projectId}` | 관리자 | 관리자 |
| `admins/{uid}` | 본인 문서만 get | 클라이언트 쓰기 불가 (콘솔/Admin SDK) |
| 그 외 | 차단 | 차단 |

`api/publish-insights.js` 는 Admin SDK(서비스 계정)라 규칙 영향 없음.

## 참고 / 후속 점검

- `seedDevlog.js`(로그인 없이 클라이언트 SDK 로 샘플 데이터를 쓰던 스크립트)는 새 규칙에서 동작하지 않고 운영 DB 에 샘플을 쓰는 위험이 있어 삭제했다. 필요하면 git 히스토리에서 복구.
- **수익 데이터 분리**: `revenue`, `targetMRR`, `revenueHistory` 는 공개 문서(`devlog_projects`)가 아니라 관리자 전용 `devlog_revenue/{projectId}` 에 저장된다. 기존 문서에 남은 값은 관리자가 Devlog 페이지를 처음 열 때 자동으로 이전되고 공개 문서에서 삭제된다(멱등). 배포 순서: **규칙 게시 → 코드 배포 → 관리자로 Devlog 1회 열기 → 콘솔에서 `devlog_projects` 문서에 수익 필드가 없는지 확인**.
- **Storage 규칙**: `storage.rules` 를 Firebase 콘솔 → Storage → Rules 에 붙여넣어 게시(읽기 공개, 쓰기 관리자 + 이미지 10MB 이하). CLI: `npx firebase-tools deploy --only storage --project <프로젝트ID>`.
- 기존 하드코딩 비밀번호는 노출된 것으로 간주 — 다른 곳에서 재사용 중이면 변경.
