# 관리자 인증 / Firestore 규칙 배포 가이드

관리자 = **Firebase Auth 로그인(비익명) + Firestore `admins/{uid}` 문서 존재**.
화면 게이트(`AdminAuthView`)는 UX 용이고, 실제 보호는 `firestore.rules` 가 서버에서 강제한다.

## 1회 설정 (순서 중요)

1. **관리자 계정 확인** — Firebase 콘솔 → Authentication → Users 에서 관리자 이메일/비밀번호 계정이 있는지 확인(Devlog 로그인에 쓰던 계정). 없으면 추가. 해당 계정의 **UID** 복사.
2. **관리자 등록** — Firestore → 컬렉션 `admins` 생성 → 문서 ID = 위 UID, 필드는 아무거나(예: `role: "owner"`).
3. **규칙 배포** — 레포의 `firestore.rules` 를 배포한다.
   - CLI: `npx firebase-tools deploy --only firestore:rules --project <프로젝트ID>`
   - 또는 콘솔 → Firestore → Rules 에 파일 내용을 붙여넣고 게시.
4. **코드 배포** (Vercel) 후 사이트 로고 5회 클릭 → 관리자 로그인 확인.

> 규칙을 먼저 배포해도 기존 사이트는 정상 동작한다(공개 읽기 허용). 단, **2번(admins 등록)을 먼저** 하지 않으면 관리자 쓰기가 막힌다.

## 규칙 요약

| 경로 | 읽기 | 쓰기 |
|---|---|---|
| `artifacts/{appId}/public/data/projects, insights` | 공개 | 관리자 |
| `artifacts/{appId}/public/data/inquiries` | 관리자 | 누구나 create(필드/길이 검증), 수정·삭제는 관리자 |
| `devlog_projects`, `devlog_logs` | 공개 | 관리자 |
| `devlog_ideas` | 관리자 | 관리자 |
| `admins/{uid}` | 본인 문서만 get | 클라이언트 쓰기 불가 (콘솔/Admin SDK) |
| 그 외 | 차단 | 차단 |

`api/publish-insights.js` 는 Admin SDK(서비스 계정)라 규칙 영향 없음.

## 참고 / 후속 점검

- `seedDevlog.js` 는 로그인 없이 클라이언트 SDK 로 쓰기 때문에 새 규칙에서는 실패한다. 다시 쓸 일이 있으면 Admin SDK 로 바꿀 것.
- `devlog_projects` 의 수익 필드(`revenue`, `revenueHistory`, `targetMRR`)는 UI 에서만 숨겨질 뿐 문서 자체는 공개 읽기다. 완전히 비공개로 하려면 수익 데이터를 별도 컬렉션(관리자 전용)으로 분리해야 한다.
- Storage 버킷 규칙은 이 레포에서 관리하지 않는다. 현재 코드는 업로드를 사용하지 않지만, 콘솔에서 쓰기 규칙이 열려 있지 않은지 확인할 것.
- 기존 하드코딩 비밀번호는 노출된 것으로 간주 — 다른 곳에서 재사용 중이면 변경.
