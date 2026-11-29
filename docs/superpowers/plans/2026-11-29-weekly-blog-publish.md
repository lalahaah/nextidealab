# 주간 블로그 자동 게시 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 노션 Dev Log에서 주간 블로그 초안을 만들고, 노션에서 `승인`한 글을 nextidealab.app `insights`에 자동 게시한다.

**Architecture:** 예약 작업(클라우드 세션)은 노션 "블로그 초안" DB에 초안만 쓴다. 게시는 사이트의 Vercel Function이 하루 1회 노션의 `승인` 글을 읽어 Firebase Admin SDK로 `insights`에 쓰고 노션 상태를 `게시됨`으로 바꾼다. 순수 함수(정제·변환)와 I/O(노션·Firestore)를 분리해 순수 부분은 `node --test`로 검증한다.

**Tech Stack:** Vercel Functions (Node, ESM), `firebase-admin`, Notion REST API, `node:test` (새 테스트 프레임워크 추가 없음), Vercel Schedules.

**Spec:** `docs/superpowers/specs/2026-11-29-weekly-blog-publish-design.md`

## Global Constraints

- 저장 경로: `artifacts/{APP_ID}/public/data/insights`. `APP_ID` = `process.env.VITE_FIREBASE_PROJECT_ID || process.env.VITE_APP_ID || 'nextidealab-2f319'`
- 저장 필드: `title`, `summary`, `content`(마크다운), `contentFormat: 'markdown'`, `category`(배열), `status: 'Live'`, `readTime`, `date`, `createdAt`(`Date`로 넘기면 Firestore Timestamp로 저장됨)
- 카테고리 허용값: `AI, Web, Android, iOS, Blockchain, Robotics, Engineering, Design, Data Science, etc`
- 노션 상태값: `초안` / `승인` / `게시됨` / `보류`
- 시크릿 이름: `NOTION_TOKEN`, `FIREBASE_SERVICE_ACCOUNT`(JSON 문자열), `CRON_SECRET`. 저장소·채팅·로그에 값을 쓰지 않는다.
- 새 의존성은 `firebase-admin`(필요 시 노션 변환용 1개)만 허용. 기존 `src/`, `/devlog`는 수정하지 않는다.
- 글은 `Public` 체크된 프로젝트의 로그에서만 만든다. 원시 HTML 금지.
- 저장소 변경은 브랜치 `feat/weekly-blog-publish`에서만 하고 main에 직접 푸시하지 않는다.

## Review Focus

- 노션 본문에 `<script>`, `<img onerror=...>`, `javascript:` 링크가 있으면 저장 전에 제거된다 (Task 3)
- 코드 블록 안의 `<div>` 같은 태그는 정제 때 훼손되지 않는다 (Task 3)
- 카테고리가 비었거나 허용값이 아니면 `etc`로 대체된다 (Task 3)
- Firestore 쓰기 후 노션 갱신이 실패해도 다음 실행에서 같은 글이 중복되지 않는다 (Task 5)
- 글 하나가 실패(빈 본문 등)해도 나머지 글은 게시되고 실패 글에는 오류 메모가 남는다 (Task 5)
- `CRON_SECRET`이 없거나 틀린 요청은 401이고 노션을 읽지 않는다 (Task 5)

---

### Task 1: 노션 "블로그 초안" DB 만들기

**Files:** 없음 (노션 작업). 결과로 얻는 DB의 data source id를 Task 4에서 쓴다.

**Interfaces:**
- Produces: 노션 DB id와 data source id. 속성 이름은 정확히 `제목`(title), `상태`(select), `요약`(text), `카테고리`(multi-select), `읽는 시간`(text), `대상 주간`(date), `근거 Dev Log`(relation → Dev Log [NIL]), `게시 문서 ID`(text), `게시일`(date), `오류 메모`(text).

- [ ] **Step 1:** `notion-create-database`로 부모 페이지 `Databases`(`26f0b9d4-3fbf-83ab-b43f-81bf88ed4e98`) 아래에 "Blog Drafts [NIL]"을 만든다. `상태` 옵션은 `초안, 승인, 게시됨, 보류`, `카테고리` 옵션은 Global Constraints의 10개, `근거 Dev Log`는 `collection://c400b9d4-3fbf-8301-85f7-07c7d39c430d`에 연결한다.
- [ ] **Step 2:** `notion-fetch`로 스키마를 읽어 위 속성 이름·옵션이 모두 있는지 확인한다. 하나라도 다르면 고친다.
- [ ] **Step 3:** 점검용 페이지 `[TEST] 게시 파이프라인 점검`을 `상태 = 보류`, 카테고리 `Engineering`, 본문 마크다운(제목·목록·링크·코드 블록 포함, `<script>alert(1)</script>` 한 줄 포함)으로 만든다. Task 6에서 쓴다.
- [ ] **Step 4:** DB id와 data source id를 기록한다 (이후 `api/_lib/config.js`의 상수로 들어간다).

### Task 2: 기존 예약 작업을 노션 기반으로 수정

**Files:** 없음 (예약 작업 `trig_01GAYYv2uinpzYZLq6iBXidn` 수정)

**Interfaces:**
- Consumes: Task 1의 DB id.
- Produces: 월 09:12 KST마다 초안 1건과 알림 메일.

- [ ] **Step 1:** `update_trigger`로 이름을 `주간 블로그 초안 (노션 → 블로그 초안 DB)`로, 프롬프트를 다음 내용으로 교체한다. 일정(`CRON_TZ=Asia/Seoul 12 9 * * 1`), 모델, 권한 모드는 그대로 둔다.
  - 무인 실행이므로 질문하지 않는다. 글을 게시하지 않고 사이트·Vercel을 변경하지 않는다.
  - Dev Log [NIL](`collection://c400b9d4-3fbf-8301-85f7-07c7d39c430d`)에서 지난 7일 항목 중 연결된 Projects [NIL]의 `Public`이 체크된 것만 읽는다 (`Done`, `Decision`, `Problem & Fix`, `Next`, `Commit / PR` 사용).
  - 0건이면 글을 만들지 않고 "이번 주 공개 로그 없음" 메일만 postaiji9@gmail.com 으로 발송하고 끝낸다.
  - 아니면 700~1,200자 한국어 마크다운 글 1편을 Blog Drafts [NIL]에 `상태 = 초안`으로 만든다. 속성은 `제목`, `요약`(1~2문장), `카테고리`(허용 10개 중 1~2개), `읽는 시간`(`N min`), `대상 주간`, `근거 Dev Log`를 채운다. 구성은 이번 주 하이라이트 → 프로젝트별 진척 → 막힌 점과 해결 → 다음 주 예고(근거가 있을 때만).
  - 근거에 없는 기능·수치를 쓰지 않는다. 사업자 정보, 수익·비용, 고객사·문의 내용, 키·토큰은 `Public` 프로젝트의 로그에서도 제외하고, 애매하면 뺀다. 원시 HTML을 쓰지 않는다.
  - 발송: postaiji9@gmail.com, 제목 `[블로그 초안] YYYY-MM-DD — {글 제목}`, 본문에 노션 초안 링크와 한 줄 요약, 마지막 줄 "노션에서 읽고 상태를 `승인`으로 바꾸면 다음 게시 때 사이트에 올라갑니다". 실패하면 한 번 재시도하고 최종 응답에 사유를 남긴다.
- [ ] **Step 2:** `list_triggers`로 이름·프롬프트·일정이 반영됐는지 확인한다.
- [ ] **Step 3:** `fire_trigger`로 한 번 수동 실행한다. 기대 결과: Blog Drafts에 `초안` 1건(또는 공개 로그 0건 메일)과 메일 1통. 초안의 본문에 비공개 내용이 없는지 직접 읽어 확인한다.

### Task 3: 정제·변환 순수 함수

**Files:**
- Create: `api/_lib/sanitizeMarkdown.js`, `api/_lib/toInsight.js`
- Test: `api/_lib/__tests__/sanitizeMarkdown.test.js`, `api/_lib/__tests__/toInsight.test.js`
- Modify: `package.json` (`"test": "node --test api/"` 스크립트 추가)

**Interfaces:**
- Produces:
  - `sanitizeMarkdown(md: string): string`
  - `insightDocId(pageId: string): string` → `'notion-' + pageId에서 '-' 제거`
  - `toInsight(draft: Draft, now: Date): InsightDoc`
  - `type Draft = { pageId: string, title: string, summary: string, categories: string[], readTime: string, markdown: string }`
  - `type InsightDoc = { title, summary, content, contentFormat: 'markdown', category: string[], status: 'Live', readTime, date: string, createdAt: Date }` (`createdAt`은 `Date`로 만들고 Task 5에서 Timestamp로 저장된다)

- [ ] **Step 1: 실패하는 테스트 작성.** `sanitizeMarkdown.test.js`:
  - `<script>alert(1)</script>` 포함 입력 → 결과에 `<script`와 `alert(1)` 없음
  - `<img src=x onerror=alert(1)>` → 결과에 `<img`와 `onerror` 없음
  - `[x](javascript:alert(1))` → 결과에 `javascript:` 없음 (링크 텍스트 `x`는 남음)
  - ```` ```html\n<div>hi</div>\n``` ```` 코드 펜스와 `` `<b>` `` 인라인 코드는 그대로 유지
  - `## 제목\n\n- 항목 **굵게** [링크](https://example.com)` 는 그대로 유지
  `toInsight.test.js`: `pageId 'a1b2-c3'`, `title 'T'`, `summary 'S'`, `categories ['AI','Web']`, `readTime '4 min'`, `markdown '본문'`, `now = new Date('2026-11-30T01:00:00Z')` 일 때 정확히 `{ title:'T', summary:'S', content:'본문', contentFormat:'markdown', category:['AI','Web'], status:'Live', readTime:'4 min', date:'2026. 11. 30.', createdAt: now }`; `insightDocId('a1b2-c3') === 'notion-a1b2c3'`; 허용값 밖 카테고리는 제거; 빈 배열이면 `['etc']`; `readTime`이 비면 `Math.max(1, Math.ceil(markdown.length / 500)) + ' min'`; 제목이 빈 문자열이면 메시지에 `title`이 든 `Error`; 본문이 공백뿐이면 메시지에 `content`가 든 `Error`.
- [ ] **Step 2:** `npm test` 실행. 기대: 모듈이 없어 FAIL.
- [ ] **Step 3: 구현.** `sanitizeMarkdown`은 코드 펜스·인라인 코드 구간을 보호한 채 나머지에서 `<script>`/`<style>`은 내용째, 그 외 HTML 태그는 태그만 제거하고, 마크다운 링크·이미지의 `javascript:`·`data:` 스킴은 링크 텍스트만 남긴다. `toInsight`는 `sanitizeMarkdown`을 거친 본문을 `content`로 쓰고, `date`는 `now.toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })`로 만든다 (기존 글의 날짜 문자열이 ko-KR 형식인지는 Task 6에서 `/insights`로 대조).
- [ ] **Step 4:** `npm test` 실행. 기대: 전부 PASS.
- [ ] **Step 5:** 브랜치 `feat/weekly-blog-publish`에서 커밋. 이 저장소는 현재 읽기 전용이므로 먼저 `add_repo`로 `access: "push"` 권한을 붙이고 새 경로(`/home/claude/nextidealab`)에 다시 클론해 이 작업을 옮긴다.

### Task 4: 노션 어댑터

**Files:**
- Create: `api/_lib/config.js`(`BLOG_DRAFTS_DATA_SOURCE_ID` 상수, Task 1의 값), `api/_lib/notion.js`
- Test: `api/_lib/__tests__/notion.test.js`

**Interfaces:**
- Consumes: `Draft` 타입 (Task 3).
- Produces: `createNotionClient({ token: string, fetchImpl?: typeof fetch }): { listApproved(): Promise<Draft[]>, markPublished(pageId: string, docId: string, publishedAt: Date): Promise<void>, markFailed(pageId: string, message: string): Promise<void> }`

- [ ] **Step 1: 실패하는 테스트 작성.** 스텁 `fetchImpl`로 검증한다.
  - `listApproved`가 보내는 쿼리의 필터가 `상태 = 승인`이고, 응답 페이지를 `Draft`로 매핑한다 (`categories`는 multi-select 이름 배열, 본문은 `markdown`).
  - `markPublished('p1', 'notion-p1', date)`가 `상태 = 게시됨`, `게시 문서 ID = 'notion-p1'`, `게시일 = date`를 담은 PATCH를 보내고 `오류 메모`를 비운다.
  - `markFailed('p1', 'boom')`이 `오류 메모 = 'boom'`만 PATCH하고 `상태`는 바꾸지 않는다.
  - 모든 요청에 `Authorization: Bearer <token>`과 `Notion-Version` 헤더가 있다.
- [ ] **Step 2:** `npm test -- api/_lib/__tests__/notion.test.js` 실행. 기대: FAIL.
- [ ] **Step 3: 구현.** 쿼리·페이지 갱신은 REST `fetch`로 호출한다 (SDK 추가 없음). 본문 → 마크다운 변환은 구현 전에 Context7로 Notion API 문서를 확인해 페이지 마크다운 조회가 있으면 그것을, 없으면 블록 조회 후 변환 함수를 이 파일 안에 둔다. 변환기가 외부 패키지를 요구하면 1개까지만 추가한다.
- [ ] **Step 4:** 같은 명령 실행. 기대: PASS.
- [ ] **Step 5:** 커밋.

### Task 5: 게시기와 핸들러, 스케줄

**Files:**
- Create: `api/_lib/publisher.js`, `api/publish-insights.js`
- Test: `api/_lib/__tests__/publisher.test.js`, `api/__tests__/publish-insights.test.js`
- Modify: `package.json`(`firebase-admin` 추가), `vercel.json`(스케줄 추가, 기존 `rewrites` 유지)

**Interfaces:**
- Consumes: `createNotionClient`(Task 4), `toInsight`, `insightDocId`(Task 3).
- Produces:
  - `publishApproved({ notion, db, appId, now }): Promise<{ published: string[], failed: { pageId: string, error: string }[] }>` — `db`는 `collection(path).doc(id).set(data)`를 가진 Firestore 호환 객체. 문서 ID는 항상 `insightDocId(pageId)`이고 `set`으로 쓴다 (재실행해도 같은 문서를 덮어쓴다).
  - `api/publish-insights.js`의 `default async function handler(req, res)` — `Authorization: Bearer ${process.env.CRON_SECRET}`이 아니면 `401` JSON, 맞으면 `publishApproved` 결과를 `200` JSON으로 반환.

- [ ] **Step 1: 실패하는 테스트 작성.** 인메모리 가짜 `db`(ID별 저장)와 가짜 `notion`으로:
  - 승인 글 2건 → `db`에 `notion-<id>` 2문서, 각각 `contentFormat:'markdown'`·`status:'Live'`, `markPublished` 2회, 결과 `published` 길이 2
  - 같은 글에 대해 `markPublished`가 처음엔 throw, 두 번째 `publishApproved` 호출에서 성공 → `db` 문서 수는 계속 1 (중복 없음)
  - 본문이 빈 글 1건 + 정상 글 1건 → 정상 글은 게시, 빈 글은 `markFailed(pageId, 메시지에 'content' 포함)` 호출, 결과 `failed` 길이 1
  - 핸들러: 헤더 없음/틀린 시크릿 → `res.status` 401, `notion.listApproved` 호출 0회; 맞는 시크릿 → 200
- [ ] **Step 2:** `npm test` 실행. 기대: FAIL.
- [ ] **Step 3: 구현.** 글별로 `try/catch`해서 하나가 실패해도 계속한다. 핸들러는 `firebase-admin`을 모듈 스코프에서 한 번만 초기화(`FIREBASE_SERVICE_ACCOUNT`를 `JSON.parse`)한다. `createdAt`은 `Date`로 넘기면 Admin SDK가 Timestamp로 저장한다. 요청 본문·시크릿 값은 로그에 남기지 않는다.
- [ ] **Step 4:** `npm test`와 `npm run lint` 실행. 기대: PASS, 린트 오류 없음.
- [ ] **Step 5: 스케줄.** `vercel-schedules` 스킬을 로드해 `vercel.json`에 `/api/publish-insights`를 매일 `0 1 * * *`(UTC, 10:00 KST)로 등록한다. 플랜 제한으로 안 되면 레거시 `crons`로 대체하고 그 사실을 PR 설명에 쓴다. `rewrites`는 그대로 둔다.
- [ ] **Step 6:** 커밋 후 브랜치 푸시, PR 생성 (main에 병합하지 않는다).

### Task 6: 시크릿 설정과 끝단 검증

**Files:** 없음 (설정·검증)

**Interfaces:** Consumes: Task 1~5 전부.

- [ ] **Step 1 (라하):** 노션 내부 통합을 만들어 `Blog Drafts [NIL]`에만 공유하고 토큰을 Vercel `nextidealab` 프로젝트의 `NOTION_TOKEN`에 넣는다. Firebase 콘솔의 서비스 계정 JSON을 `FIREBASE_SERVICE_ACCOUNT`에, 임의의 긴 문자열을 `CRON_SECRET`에 넣는다. 값은 채팅에 붙여 넣지 않는다.
- [ ] **Step 2:** PR의 프리뷰 배포가 READY인지 Vercel로 확인한다 (`list_deployments`).
- [ ] **Step 3 (라하):** 점검 페이지 `[TEST] 게시 파이프라인 점검`의 상태를 `승인`으로 바꾸고, 프리뷰 또는 프로덕션 주소의 `/api/publish-insights`를 `Authorization: Bearer <CRON_SECRET>` 헤더로 한 번 호출한다 (Vercel 대시보드의 스케줄 수동 실행도 가능). 기대: `published` 1건, 노션 상태 `게시됨`, `게시 문서 ID = notion-…`.
- [ ] **Step 4:** `/insights`에서 점검 글을 확인한다. 제목·요약·마크다운 서식(목록·링크·코드 블록)이 깨지지 않고, `<script>` 줄이 화면과 소스에 없고, 날짜 문자열이 기존 글과 같은 형식인지 본다. 형식이 다르면 Task 3의 `date` 로캘을 맞춘다.
- [ ] **Step 5:** 같은 호출을 한 번 더 한다. 기대: `published` 0건, `/insights`에 중복 글 없음. 잘못된 시크릿으로 호출하면 401.
- [ ] **Step 6:** Admin에서 점검 글을 삭제하고 노션 점검 페이지를 보관 처리한다. PR을 병합할지 라하에게 확인받는다. 병합 후 다음 월요일 09:12 이후 실제 초안이 생기는지 확인한다.
