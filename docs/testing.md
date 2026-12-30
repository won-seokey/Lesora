# 테스트 전략과 검증 결과

기록일 2026-10-31 (Asia/Seoul). **Phase 0 전체 완료 또는 실통화 성공으로 해석하지 않는다.**

## 현재 기준선 보충 — 2026-11-08

아래 초기 로컬 결과는 2026-10-31 당시 기록이다. 이후 GitHub에서 최신 조사 커밋 `619d2d9`의 push/PR `check`가 모두 성공했음을 확인했다. 따라서 ‘실제 CI 실행 없음’이나 HTTP 통합/빌드 도구 미설치 설명은 초기 로컬 환경에 대한 역사적 기록이다. 원격 CI 성공은 로컬 SDK 실통화·DB·컨테이너 기동·녹화 검증을 의미하지 않는다. AI `review` 성공도 dry-run이며 모델 실행 단계는 skipped였다.

[검증·CI/CD 계획](validation-cicd-plan.md)은 기존 검사·공백 조사와 후속 구현 티켓이다. 이번 작업에서는 문서 링크/장절/작업 식별자/계획과 현행 workflow의 정합성을 검사한다. 앱 코드나 workflow를 변경하지 않아 앱 검사를 새로 작성하지 않는다. 신규 SAST/DAST/E2E/배포 결과는 없다.

## 이번 실행 결과

환경: macOS, Node v24.11.0, npm 11.6.1, Docker CLI 29.1.2, Compose v2.40.3. 외부 서비스 credential을 설정하거나 사용량을 발생시키지 않았다.

| 검사 | 실제 결과 | 의미 |
|---|---|---|
| `npm test` | **9/9 통과** | Node 내장 TS 실행, 접근 제한·역할·방 검증·Zoom HMAC/TTL·녹화 상태 계약·비용 사용량 계산 |
| `node --check` API/core/tests/RTC `.ts` | 통과 | 타입 제거 가능한 TS 문법 확인. 타입 검사나 SDK 호환성 검증이 아님; TSX 제외 |
| package/tsconfig JSON 파싱 | 통과 | JSON 구문 확인 |
| 문서 상대 링크 / CSV 열 수 | 최종 확인 통과 | 문서 탐색과 결과 템플릿 구조 확인 |
| `docker compose --profile app config --quiet` | **통과** (`.env.example`를 `.env`로 복사 후) | Compose 구조/변수 해석만 확인; 컨테이너 실행 아님 |
| `npm install --cache .npm-cache --fetch-retries=0 --fetch-timeout=10000` | **실패: ENOTFOUND registry.npmjs.org** | DNS/네트워크 제한으로 의존성 설치 및 lockfile 생성 불가 |
| `npm run typecheck` | **실행 불가: tsc not found** | TypeScript 컴파일러 미설치; 타입 안전성 검증 미완료 |
| `npm run lint` | **실행 불가: eslint not found** | 린트 미완료 |
| `npm run build` | **실행 불가: tsc / next not found** | API 빌드 검사·Next 프로덕션 빌드 미완료 |
| `npm run test:api` | **실패: ERR_MODULE_NOT_FOUND express** | HTTP 통합 테스트 본문 시작 전 dependency 로드 실패; 통과한 테스트로 집계하지 않음 |
| `docker info` | **실행 불가: docker.sock permission denied** | 데몬 접근 제한. DB 시작·이미지 빌드·컨테이너 통합 실행 미검증 |
| 실제 브라우저 UI / SDK 통화 | **미실행** | 웹 의존성·시험 계정·승인된 사용량 필요 |
| 녹화/웹훅/스토리지/재생 E2E | **미구현·미실행** | 실제 서비스 핵심 게이트로 남음 |

초기 Compose 검사는 `.env` 부재로 실패했다. 예제 설정 복사 후 같은 검사는 통과했다. npm 오류는 curl의 레지스트리 호스트 조회 실패로도 확인했다. 캐시에 RTC SDK/TypeScript 실행 도구가 없어 오프라인 설치로 전체 검증을 대체하지 않았다. 의존성 실패를 코드 오류 해결이나 테스트 통과로 보고하지 않는다.

## 자동화 검사 범위

`tests/core.test.ts`:

- 외부 연결 기본 차단, 없는/잘못된/약한/중복 운영자 키 거부.
- 서버 역할 결정 및 참가 UUID 분리.
- 허용되지 않은 방/공급자/추가 role 필드/빈 이름 거부.
- Zoom topic/role/identity/iat/exp/version 서명 및 키 누락 거부.
- 요청 성공만으로 녹화 READY 처리 불가, 검증된 객체가 있어야 READY 가능.
- 중복 상태 멱등, 완료 상태 역행 방지, FAILED 재시도 이력 유지.
- 계획서 사용량 8,880 참가자 분 / 2,280 녹화 분 계산.

`tests/integration/api.test.ts`는 dependency 설치 후 HTTP health, 접근·Origin·방·역할 검사, student JWT/no-store, provider 미설정, body limit, rate limit을 확인한다. 외부 RTC 연결은 하지 않는다. 현재 이 suite는 실행되지 못했다.

CI 정의는 unit → HTTP integration → typecheck → lint → build → Compose config 순서다. 워크플로 파일만 작성했고 Git 저장소/원격 push/실제 CI 실행은 없다. API는 Node가 TS를 직접 실행하므로 `build`는 tsc 검사이며 별도 JS 번들을 만들지 않는다.

## 다음 검증 절차

네트워크와 Docker 권한이 제공된 일반 개발 환경에서:

```sh
npm install
npm run check
docker compose --profile app config --quiet
docker compose --profile app up --build
```

최초 install 후 lockfile을 검토/관리하고 CI·Docker에서 `npm ci`만 사용하도록 고정한다. 설치된 SDK의 타입 선언과 현재 공식 예제를 대조하여 차이를 수정한다. 특히 Zoom Stream reference 페이지는 구버전 표기를 포함하므로 attach/render/share API를 반드시 확인한다.

웹 smoke: 공급자 선택·disabled 입장, 잘못된 키 오류, 비밀키가 HTML/로그/JSON export에 없는지 확인. 실제 미디어 시험은 승인된 계정으로 마이크/카메라·오디오 재생 허용·공유·음성 우선·퇴장 장치 해제·연결 복구를 양쪽에서 검증한다. 브라우저 자동 재생 정책 때문에 입장 성공과 오디오 실제 재생을 별도로 확인한다.

교차 브라우저/저사양/네트워크 시험은 [RTC 시험표](rtc-poc.md), 녹화·파일·재생/권한은 [녹화 설계](recording.md)를 따른다. 손실·음성 품질·CPU/RAM 결과를 연결 이벤트만 보고 추정하지 않는다.

## 변경 파일 묶음

- 문서: README 및 docs의 아키텍처/로드맵/API/녹화/환경/RTC/근거/검증 자료.
- 앱: apps/web Next UI와 공급자 어댑터, apps/api Express 토큰 경계.
- 공통/검사: packages/core, tests 단위·HTTP 통합 테스트.
- 환경: package manifests, TS/ESLint/PostCSS 설정, .env.example, compose.yaml, infra, .github/workflows.
- 원본 `Lesora_plan.md` 수정 없음. commit/push/PR 생성 없음.

## 2026-11-02 기능 브랜치 최초 업로드 검증

Git 자동 commit/push 정책을 AGENTS.md에 기록하고 초기 구현을 `feat/phase0-bootstrap`에 보관한다. 이번 변경에서 `npm test` 9/9 및 Compose 구성 검사를 다시 통과했다. 스테이징 파일의 비밀정보 패턴·환경파일 제외·문서 링크·diff 공백 검사를 수행한다. 전체 의존성 설치/타입 검사/린트/빌드 및 실통화 검증은 이번 Git 정책 작업에서 재실행하지 않았으며, 앞서 기록한 미완료 상태를 유지한다. 기능 브랜치 업로드는 Phase 0 완료나 운영 배포 승인을 의미하지 않는다.

최초 스테이징 검사에서 원본 계획서의 Markdown 줄바꿈용 후행 공백은 원본 보존을 위해 유지했다. 작성 코드의 후행 공백과 CSV 줄끝은 정리했고, 원본 계획서를 제외한 `git diff --cached --check`를 통과했다.

## 2026-12-16 PR #1 전체 코드 리뷰

범위: `origin/main...75e981b`의 앱·테스트·인프라·워크플로 코드. 설치된 LiveKit JS 2.23.0 소스와 Zoom Video SDK 2.6.0 타입 선언을 대조했다. 작성자와 독립된 사람의 승인 리뷰나 실제 SDK 통화 검증은 아니다.

### 수정한 지적

| 위치 | 재현 조건과 영향 | 조치 / 확인 |
|---|---|---|
| `apps/web/src/rtc/livekit.ts` | 카메라를 끈 참가자의 트랙도 게시 상태로 남아 2개 제한을 차지하므로, 먼저 들어온 두 명이 카메라를 끄면 다른 참가자의 켜진 카메라가 보이지 않음 | 켜진 카메라만 선택하고 음소거 변경 시 재계산. 선택 함수 단위 테스트; 실통화 미검증 |
| `apps/web/package.json` | Next 16.4.3이 `npm audit` moderate 권고 범위(16.0.0~16.4.4)에 포함. 로컬 `next build`도 이 버전에서 보안 오류로 종료 | 패치 버전 16.4.6으로 고정. 재감사 0건, 빌드 통과 |
| `apps/web/src/rtc/zoom.ts` | `destroyClient()`가 Promise인데 기다리지 않고 이벤트도 해제하지 않아 퇴장 직후 재입장이 이전 정리 작업과 겹칠 수 있음 | 이벤트 해제 후 정리 완료를 대기. 타입 검사만 통과; 실제 재입장 미검증 |
| `apps/web/src/lab.tsx` | 토큰 요청이나 SDK 로드가 네트워크 오류로 실패하면 상태가 ‘연결 중’에 머묾. SDK 로드 중 화면을 떠나도 세션 생성 | 실패 상태 표시, 생성 직전 이탈 재확인. 타입·빌드만 통과; 브라우저 미검증 |
| `apps/api/src/app.ts` | 지원하지 않는 Content-Encoding/charset이 500으로 응답 | 415로 구분, HTTP 회귀 테스트 |
| `tests/integration/api.test.ts` | LiveKit 토큰 성공 경로 테스트 부재 | 서명·방·10분 만료·관리자/녹화 권한 없음·참가자 ID 분리 테스트 추가 |

### 남은 지적

- **RV-01 프록시 뒤 요청 제한 공유** (`apps/api/src/app.ts`): Next를 거치면 모든 사용자가 같은 소켓 IP로 집계된다. 로컬 개발 서버(Next → API)에서 잘못된 키 30회 후 올바른 키도 429가 되는 것을 재현했다. 비공개 로컬 PoC에서는 허용하되 외부 PC 시험 또는 공개 노출 전에 신뢰 프록시 범위와 인증 실패/성공 집계를 분리해 설계한다. 임의의 X-Forwarded-For를 신뢰하지 않는다.
- **RV-02 Zoom 장치 상태** (`apps/web/src/rtc/zoom.ts`): 장치 분리나 호스트 음소거로 바뀐 카메라·마이크 상태를 반영하지 않아 버튼 표시가 실제와 다를 수 있다. `video-capturing-change`/`current-audio-change`의 실제 순서를 P0-07에서 확인한 뒤 반영한다.
- **RV-03 실패 원인 기록** (`apps/web/src/lab.tsx`): 모든 실패가 `operation-failed`로만 남아 장치 권한 거부와 연결 실패를 구분하지 못한다. P0-07 전에 민감정보 없는 오류 종류를 기록한다.
- **RV-04 화면공유 수신 이벤트 순서** (`apps/web/src/rtc/zoom.ts`): 시작/중지가 직렬화되지 않아 빠른 전환 시 겹칠 수 있다. 실통화로 확인하지 않은 가능성이다.

### 검사 결과

Node 24.11.0 로컬에서 `npm install --no-package-lock` 후 `npm run check` 통과: 단위 10건, HTTP 통합(하위 포함) 12건, 타입, ESLint, 빌드. API `/health`와 비활성 `/poc/status` 기대값, 웹 페이지 200과 `/api` 프록시를 확인했다. 검토된 lockfile은 아직 없으며 V-01에서 만든다.

미검증: 실제 브라우저 조작, RTC 통화·재입장·장치 해제, 컨테이너 기동, 녹화, 저사양·불량망, 실제 AI 모델 리뷰.

## 2026-12-20 V-01 / P0-06 의존성 재현성

`package-lock.json`(v3)을 추가하고 CI·Docker의 `npm install` 대체 경로를 제거했다. 환경: macOS arm64, Node 24.11.0, npm 11.6.1.

- 출처: 306개 패키지의 레지스트리 서명 검증 통과. `@tailwindcss/oxide-wasm32-wasi`에 번들된 하위 패키지 6개는 별도 URL/해시가 없고 상위 패키지 해시에 포함된다. 설치 스크립트가 있는 패키지 없음.
- 취약점: `npm audit` 0건(실행 시점 기준).
- 라이선스: 대부분 MIT/ISC/Apache/BSD 계열. 배포 전 확인 대상은 Next의 선택 의존성 sharp/libvips(LGPL-3.0-or-later), 개발용 lightningcss(MPL-2.0), caniuse-lite(CC-BY-4.0), Zoom Video SDK(자체 약관)다. 법적 검토가 아니며 정책 결정은 V-03에서 다룬다.
- 유지보수: `eslint@9.39.5`에 지원 종료 경고가 있다. 상위 메이저 전환은 별도 작업이다.
- 재현: 별도 빈 폴더의 복제본에서 `npm ci` → `npm run check`(단위 10, HTTP 12, 타입, 린트, 빌드)와 Compose 구성 검사 통과. 설치 후 lockfile 변경 없음.
- 컨테이너: 새 복제본에서 api/web 이미지 빌드(`npm ci`) 성공. Docker 29.1.2 linux/arm64에서 db·api healthy, 웹 페이지 200, 웹 → API 프록시, 기본 비활성 토큰 요청 403, api의 비루트 실행과 `.env` 미포함을 확인했다.
- 미검증: amd64(목표 미니PC)에서의 이미지 빌드·기동, 이미지 취약점 스캔, 실제 브라우저 조작과 RTC.

## 2026-12-23 V-02 CI 이벤트·Action 고정·actionlint

- `Checks`는 main 대상 PR, main push, 수동 실행에서만 동작한다. 같은 PR의 이전 실행은 취소하고 main 커밋은 각각 검사한다. 시간 제한은 `check` 10분, `workflow-lint` 5분이다. 필수 검사가 결과 없이 대기하지 않도록 paths 필터를 두지 않았다.
- Action을 커밋 SHA로 고정했다: checkout v7.0.1, setup-node v7.2.0, github-script v9.0.0. 이전 checkout/setup-node v4와 github-script v7은 지원 종료된 Node 20 대상이라 Node 24 버전으로 올렸다. checkout 토큰은 작업 폴더에 남기지 않는다.
- actionlint 1.7.12는 SHA-256을 확인한 공식 바이너리로 실행한다. 별도 `workflow-lint` job이며 아직 필수 검사가 아니다(승격은 V-07).

| 시나리오 (PR #3) | 실제 결과 |
|---|---|
| PR 없는 기능 브랜치 push | 실행 0건 |
| 검사 중 같은 PR에 새 push | 이전 `Checks` 실행 cancelled, 새 실행 진행 |
| 의도적으로 실패하는 테스트 | `check` 실패, 병합 상태 BLOCKED |
| 정의되지 않은 step을 참조하는 workflow | `workflow-lint` 실패로 탐지 |

시험용 실패 파일은 확인 후 제거했다. 병합 후 main push(`a590929`)와 수동 실행 성공을 확인했다. PR-Agent의 실제 모델 호출은 실행하지 않았다. Action SHA 자동 업데이트는 도입하지 않았다.

## 2026-12-27 V-03 의존성 취약점·라이선스

`Security` workflow를 추가했다. main 대상 PR, main push, 매주 월요일 03:17 KST, 수동 실행에서 동작한다. 아직 필수 검사가 아니다(승격은 V-07).

- `dependency-audit`: lockfile 전체의 라이선스 정책, high/critical 취약점(`npm audit`), 레지스트리 서명을 검사한다.
- `dependency-review`: PR이 추가·변경한 의존성의 high/critical 취약점을 검사한다. 저장소의 Dependency graph가 켜져 있어야 하며 2026-12-27 사용자가 활성화했다. 꺼져 있으면 통과가 아니라 실패로 표시된다.

### 라이선스 정책 초안

기준은 `scripts/license-policy.ts`이며 로컬에서는 `npm run check:licenses`로 확인한다. 기술적 점검이고 법적 검토가 아니다. 정책은 사용자 검토·병합 승인으로 확정한다.

- 허용: MIT, ISC, 0BSD, BSD-2/3-Clause, Apache-2.0, BlueOak-1.0.0, Python-2.0.
- 그 외와 라이선스 미표기는 실패한다. 예외는 패키지와 라이선스 문자열이 모두 일치할 때만 인정한다.

| 예외 | 라이선스 | 근거와 남은 조건 |
|---|---|---|
| `@zoom/videosdk` | 자체 약관 | RTC 후보. 채택 시 약관·요금 검토 |
| `@img/sharp-*` (libvips 포함) | LGPL-3.0-or-later 포함 | Next.js 선택 의존성, 수정 없이 사용. 이미지 외부 배포(V-06/V-10) 전 고지·의무 검토 |
| `lightningcss*` | MPL-2.0 | Tailwind 빌드 도구, 수정 없음. 개발 의존성일 때만 허용 |
| `caniuse-lite` | CC-BY-4.0 | Next.js가 쓰는 브라우저 데이터. 배포 시 출처 표시 |

### 검사 결과 (macOS arm64, Node 24.11.0)

- 패키지 306개: 정책 위반 0건, 예외 28건. `npm audit` 0건이므로 기존 취약점 부채와 예외는 없다.
- 이 환경에 설치된 255개 패키지의 서명 검증 통과.
- 취약 fixture `lodash@4.17.20`(저장소 밖 임시 폴더): `npm audit --audit-level=high`가 종료 코드 1로 탐지.
- 같은 fixture를 PR #4에 임시 커밋(`8269a76`): CI의 `dependency-audit`과 `dependency-review`가 각각 실패로 탐지. 확인 후 제거했다. 필수 검사가 아니므로 이 실패만으로 병합이 차단되지는 않는다.
- 허용하지 않은 라이선스(AGPL)를 넣은 임시 lockfile: `check:licenses`가 종료 코드 1로 탐지.
- `npm run check`(단위 13, HTTP 12, 타입, 린트, 빌드)와 actionlint 통과.
- 비용: 공개 저장소의 표준 러너와 Dependency graph/Review는 무료 범위로 계획했다. 비공개 전환 시 재검토한다.
- 병합 후 main push(`da850f9`)와 수동 실행 성공을 확인했다. 미검증: 주간 실행, 컨테이너 이미지의 OS 패키지 취약점(V-06).

## 2026-12-27 V-04 코드·비밀정보·설정 검사

`Security` workflow에 두 job을 추가했다. 아직 필수 검사가 아니다(승격은 V-07).

- `codeql`: JavaScript/TypeScript와 GitHub Actions workflow를 기본 쿼리로 분석한다. 이 job에만 `security-events: write`를 준다. **job 성공은 분석 완료만 뜻한다.** 새 high/critical 지적은 별도 `CodeQL` 검사의 실패로 표시되므로 V-07에서는 `CodeQL` 결과를 기준으로 삼는다.
- `trivy`: SHA-256을 확인한 공식 바이너리 0.77.0으로 커밋된 파일을 검사한다. 비밀정보는 모든 등급, 설정은 HIGH/CRITICAL에서 실패한다. 고정한 버전에 내장된 설정 규칙만 사용한다.
- `trivy-secret.yaml`: Trivy가 기본으로 건너뛰는 테스트·예제·Markdown도 검사하고, LiveKit·Zoom·PoC 키 이름에 실제 길이의 값이 들어간 경우를 찾는다.
- 과거 Trivy 공급망 침해(GHSA-69fq-xp46-6x23)를 고려해 Action 대신 CLI를 쓰고, 배포 파일의 GitHub attestation을 로컬에서 확인했다.

| 시나리오 (PR #5 임시 커밋) | 실제 결과 |
|---|---|
| 요청 값을 셸 명령에 넣는 API 코드 | `codeql` job은 성공, `CodeQL` 검사는 실패(critical 1, high 1) |
| 무작위 가짜 LiveKit secret | `trivy` 실패, 로그에서 값 가림 |
| root로 실행하는 Dockerfile | `trivy` 실패(HIGH) |

시험용 파일은 확인 후 제거했다. 로컬에서는 테스트·문서·예제 폴더의 가짜 GitHub 토큰이 기본 설정에서 누락되고 현재 설정에서 탐지됨을 확인했다.

PR의 CodeQL은 변경된 범위의 지적만 표시한다. 기존 코드의 기준선은 브랜치에서 수동 실행한 전체 분석으로 확인했다.

- `js/missing-rate-limiting`(high) 1건, `apps/api/src/app.ts`의 토큰 발급 경로: **오탐으로 판단했다.** 바로 앞의 자체 요청 제한(1분 30회)을 CodeQL이 인식하지 못한다. 31번째 요청의 429는 HTTP 통합 테스트로 확인한다. 이 제한의 별도 결함은 RV-01에 있다. GitHub 경고를 숨기거나 규칙을 끄지 않았으며, 병합 후 main에 열린 경고로 보인다. 닫기는 사용자 결정으로 남긴다.

그 외 기준선: 비밀정보 0건, HIGH/CRITICAL 설정 문제 0건. LOW 1건(`infra/Dockerfile`의 HEALTHCHECK 없음)은 V-06에서 다룬다.

한계: Trivy는 Compose 파일을 설정 검사 대상으로 인식하지 않았다. Git 이력은 Trivy가 아닌 GitHub secret scanning 범위다. 탐지 0건이 비밀정보나 취약점이 없음을 보장하지 않는다. CodeQL은 자체 약관이 적용되며 비공개 전환 시 사용 조건을 재검토한다. 병합 후 main push 실행 성공을 확인했다(`2d60bbe`). 미검증: 주간 실행.

## 2026-12-31 V-05 Chromium E2E

`npm run test:e2e`는 프로덕션 빌드한 web(127.0.0.1:3100)과 실제 API(127.0.0.1:4100)를 띄우고 Playwright 1.66.1 Chromium으로 화면을 조작한다. 처음 한 번 `npx playwright install --no-shell chromium`이 필요하다. CI에서는 `Checks`의 `e2e` job이며 아직 필수 검사가 아니다(승격은 V-07).

- 합성 키만 사용한다. LiveKit 주소는 닫힌 로컬 포트이고 외부 이름 해석을 막으며, 모든 시험에서 외부 요청 0건과 처리되지 않은 페이지 오류 0건을 확인한다.
- 확인 범위(10건): 입장 전 버튼 상태, 공급자·입력값 전달, 401/403/503 거절, API 연결 끊김, 중복 클릭 시 요청 1건, LiveKit SDK 연결 실패 후 정리·재시도, 내보내기 내용과 접근키·토큰 미포함, 장치 권한 거부, 장치 점검 후 트랙 종료.
- 앱에는 시험용 우회 경로를 넣지 않았다. 장치 점검은 페이지에서 만든 합성 트랙을 쓴다. macOS에서 Chromium의 가짜 마이크가 응답하지 않았기 때문이며, 실제 카메라·마이크 동작의 검증이 아니다.
- 실패 시에만 보고서를 3일 보관한다. 토큰이 남을 수 있는 trace는 만들지 않는다.

발견해 수정한 결함: LiveKit 연결 실패 후 화면에 "참가자 1명"이 남았다(`apps/web/src/lab.tsx`). 수정을 빼면 E2E가 실패하는 것을 확인했다.

의존성: 새로 공개된 `minimatch` moderate 취약점(GHSA-p9q2-3w37-w9wr, 개발용 하위 의존성)을 11.0.31로 올려 해소했다. 서명과 배포 출처(provenance)를 확인했다.

미검증: 입장 성공 이후의 화면(가짜로 흉내 내지 않음), Zoom SDK 연결, 실제 장치·통화, Firefox/WebKit(V-09).
