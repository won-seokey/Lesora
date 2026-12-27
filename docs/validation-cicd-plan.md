# 검증·CI/CD 도입 계획

작성일: 2026-11-08. 기준: [Lesora_plan.md](../Lesora_plan.md), [브랜치 전략](branching.md), [로드맵](roadmap.md). 상태: **계획 수립 완료. V-01/V-02 구현, V-03 진행 중([검증 기록](testing.md)), V-04 이후 구현 전**. 2절은 2026-11-08 기준선이다. 이 문서에서 ‘도입’은 후속 구현 작업을 뜻한다. 현재 Actions·브랜치 보호·외부 서비스 설정을 변경하지 않았다.

## 1. 목표와 적용 원칙

PR에서 빠르게 결함을 찾고, main에 합쳐진 결과와 배포할 이미지의 동작을 검증한다. 같은 이미지 digest를 staging에서 검증한 뒤 production으로 승격한다. 자동 검사가 성공해도 실제 수업 품질·녹화 완전성까지 입증한 것으로 취급하지 않는다.

- 현재 규모는 1인 개발, 공개 저장소, Next.js/Express/TypeScript/PostgreSQL, Docker Compose다. 무료 표준 GitHub-hosted Ubuntu 러너를 우선 사용하고 Kubernetes·상시 테스트 서버를 추가하지 않는다.
- 필수 검사는 단계적으로 늘린다. 미완성 DB/인증/워크스페이스를 검증했다고 표시하지 않으며 해당 기능을 구현하는 PR에 필요한 회귀 테스트를 포함한다.
- 실제 RTC/녹화, 모델 API, 외부 유료 인프라는 승인·예산이 있는 시험으로 분리한다. 일반 PR에서 운영 비밀키나 실제 학생 데이터를 사용하지 않는다.
- main 병합은 코드 리뷰와 사용자 명시적 승인 후 squash merge한다. production 승인은 main 병합 승인과 별개다. force push·브랜치 삭제의 별도 승인 정책을 유지한다.

## 2. 현재 검사와 공백 — 직접 확인한 기준선

2026-11-08 현재 PR #1은 Draft/OPEN이고 head는 `619d2d9`다. 해당 커밋의 push/PR `check`와 AI review dry-run은 GitHub에서 성공을 확인했다. main에는 초기 빈 커밋만 있어 앱·워크플로 반영이 선행되어야 한다. 아래는 소스/실행 기록 조사이며 신규 도구 실행 결과가 아니다.

| 검사/구성 | 현재 범위 | 공백 및 의미 |
|---|---|---|
| `npm test` | Node 내장 테스트로 입력·권한·Zoom 서명·녹화 상태 계약·사용량 산술 검증 | 외부 통화/실제 녹화와 무관 |
| `npm run test:api` | 실제 Express HTTP 서버에 요청; 가짜 Zoom credential로 토큰/Origin/입력/속도 제한 등 확인 | DB·실제 인증 계정·공급자 API는 사용 안 함 |
| typecheck / ESLint | TS workspace 및 소스 정적 검사 | SAST·secret 탐지·의존성 취약점 검사와 별개 |
| build | Next 프로덕션 빌드 + API tsc 검사 | API JS 번들 생성이나 컨테이너 실행 아님 |
| Compose config | 변수/구성 해석 | DB 실행/앱 readiness/volume 복원 미검증 |
| `Checks / check` | push와 PR 모두 install → 전체 check → Compose config | 중복 실행, npm install fallback, Action 태그 참조, job별 결과 분리 필요 |
| AI PR Review | dry-run 설정/대상 검증, 모델 호출 단계 skipped | 실제 API/리뷰 댓글 미검증, 품질/병합 보증 아님 |
| main 보호 | `check` 필수, strict 최신화, PR 경유, 관리자 포함, 대화 해결 | 신규 필수 검사 추가는 구현·안정화 후 진행 |
| DB/브라우저/배포 | 정의·설계 일부 있음 | DB 연결·migration, E2E, DAST, 이미지 실행, CD 미구현 |
| 재현성 | 버전 제약·이미지 태그 있음 | package-lock.json 없음; 실제 dependency graph 고정·검토 필요 |

현재 테스트 파일 제목이나 목표 설명이 아니라 assertion·실제 호출 범위를 기준으로 분류했다. 테스트 수나 CI 녹색만으로 미구현 기능을 검증했다고 보지 않는다. 초기 로컬 실패 기록은 [testing.md](testing.md)에 역사적으로 보존한다.

## 3. 이벤트별 목표 검증표

`필수`는 아래 도입 단계의 완료 조건을 충족한 뒤의 목표다. 현재 필수 검사는 `check` 하나다. 시간은 실제 측정 전의 목표이며 보장값이 아니다.

| 시점 | 정적/공급망 검사 | 동적 검사 | 결과·게이트 |
|---|---|---|---|
| 로컬 작업 | typecheck, lint, 변경 설정 검사 | 관련 unit/API 테스트 | commit 전 관련 검사; 전체 CI 대체 아님 |
| PR opened/reopened/synchronize (Draft 포함) | 타입·린트·Action/Compose·secret, 의존성 변경 검사, CodeQL | unit/API, 구현된 DB 통합, Chromium 핵심 E2E | 가벼운 검사 5분 목표, 전체 10분 목표; 필수 검사 실패 시 병합 차단 |
| PR ready_for_review | 같은 head 검사 결과 재사용, 미실행 검사 보충 | 같은 정책의 필수 동적 검사 | Draft 상태만 바뀐 경우 불필요한 전체 중복 실행 방지 |
| main push (승인 병합 후) | 전체 SAST/의존성 현황, 이미지 취약점/설정·SBOM | 전체 회귀, 이미지 기동·health·브라우저 smoke | 합쳐진 커밋을 재검증; 실패 시 이미지 승격·배포 차단 |
| 주 1회 + 수동 | 새 CVE 기준 전체 의존성/이미지 재검사 | Chromium/Firefox/WebKit 회귀, 제한 부하·복원 시험 | main에 결과 기록, 새 결함은 이슈/수정 PR; 기존 이미지도 재평가 |
| staging 배포 | 배포 대상 digest·설정·migration 사전 점검 | readiness, 핵심 E2E, ZAP baseline, migration/되돌림 호환 확인 | 모든 release 게이트 통과 후 production 후보 |
| production 배포 | 승인된 동일 digest 및 환경별 secret 확인 | 비파괴 health·승인된 시험 계정 smoke | 실패 시 이전 호환 이미지로 rollback, 경보 |
| RTC/녹화 수동 시험 | 공급자 credential·동의·예산 확인 | 실제 양방향 미디어·복구·녹화→웹훅→비공개 저장→재생 | 별도 출시 게이트; 일반 PR CI와 독립 |

계획 이벤트는 `pull_request`(main 대상), `push`(main만), `workflow_dispatch`, `schedule`이다. PR 없는 feature push 전체 검사를 없애 중복을 줄인다. main/PR은 서로 다른 통합 결과이므로 모두 검증한다. merge queue를 도입할 때만 `merge_group`을 추가한다. 일정 실행/수동 실행은 default branch에 workflow가 있어야 작동하는 조건을 구현 때 확인한다.

Docs-only 최적화는 뒤로 미룬다. 필수 workflow 전체를 paths 필터로 건너뛰어 check가 영원히 pending이 되지 않게 한다. 추후 변경 경로별 job skip을 도입하면 항상 실행하는 집계 gate가 필요한 모든 job 결과와 명시적 skip 사유를 판정한다.

## 4. 도구 선정안과 대안

| 영역 | 선택안 | 대안/보류 이유 |
|---|---|---|
| 타입·스타일 | 기존 TypeScript/ESLint 유지 | 포매터·새 언어 도구를 검사 명목으로 중복 추가하지 않음 |
| SAST | GitHub CodeQL `javascript-typescript` | 공개 저장소 적용 가능. Semgrep은 필요한 커스텀 규칙이 생길 때 비교; 유료 서비스·규칙 약관을 무료로 가정하지 않음 |
| 의존성 | GitHub dependency review(PR diff) + main/주간 전체 lockfile 점검 | dependency review만으로 기존 취약점을 모두 검사하지 않음. npm audit를 초기 전체 검사에 사용, Trivy 이미지와 결과 중복 정리 |
| secret·설정·이미지 | Trivy CLI: secret, config, image 및 SBOM | 한 도구로 범위 통합. Git 이력 secret 스캔이 필요하면 Gitleaks CLI를 별도 평가; GitHub Action 상품과 CLI 라이선스를 혼동하지 않음 |
| 워크플로 | actionlint | 정적 식·구문 검사; 실제 GitHub 권한/런타임까지 증명하지 않음 |
| unit/API/DB | Node test + 현재 HTTP 방식, PostgreSQL service container | 테스트를 위해 Jest/Vitest를 추가하지 않음. DB 도입 시 실제 Postgres 트랜잭션·제약 검증 |
| 브라우저 | Playwright | 기존 Next UI를 대상으로 사용자 흐름 검증. 별도 Cypress 추가 안 함 |
| DAST | ZAP baseline → 필요 시 인증/API active scan | baseline은 spider+수동적 분석으로, 권한/업무 로직 보증 아님. active scan은 허가된 격리 staging에만 적용 |
| 부하 | k6 CLI 후보 | 수업 기능/트래픽 기준이 생긴 뒤 도입. 외부 RTC 비용 발생 부하는 별도 승인. SaaS 클라우드 부하 서비스 미사용 |
| AI 리뷰 | 기존 PR-Agent 보조 의견 | deterministic 검사나 인간 승인으로 취급하지 않음 |

CodeQL/Dependency Review는 공개 GitHub 저장소의 지원 범위를 전제로 한다. 비공개 전환 시 요금/사용 조건을 재검토한다. CodeQL은 자체 약관이 적용되므로 모든 선택 도구가 MIT 오픈소스라고 설명하지 않는다. Trivy·actionlint·Playwright·ZAP·k6는 공식 소스 라이선스와 배포 Action/이미지의 버전·취약점·사용 조건을 구현 PR에서 다시 확인한다. 무료 러너라도 artifact/캐시/registry/외부 API 비용은 별도다.

## 5. 동적 시험 범위와 환경

### 즉시 가능한 PoC 경계

- unit/API: PoC disabled, 잘못된 키·방·역할·본문·Origin, no-store·오류 secret 비노출, 발급 claim·TTL·속도 제한과 종료 후 서버 자원 해제. 제목에만 있고 assertion이 없는 경계는 테스트 추가 작업으로 남긴다.
- Chromium E2E: 초기 화면, 공급자 선택, 장치 권한 거절 UI, API 거절 메시지, 중복 클릭/입장 실패 정리, JSON export의 credential 비포함. 가짜 SDK/네트워크는 테스트 전용 경계에서 주입하고 배포 앱에 임의 토큰을 허용하는 우회 경로를 넣지 않는다.
- 이미지 smoke: 깨끗한 러너에서 web/api 이미지 빌드 및 Compose 기동, web 페이지→동일 출처 API→health 응답, PoC 기본 비활성 확인, 종료·컨테이너 정리. 현재 `.env` 복사만으로 외부 credential을 넣지 않는다.

### 기능 구현과 함께 확대

- Phase 1: 실제 Postgres service container로 migration 적용, unique/FK·동시 수강/수업 상태 전이·메시지 멱등 저장·재연결 출석 검증. 강사 A/학생 B/무관 사용자 C fixture로 교차 수업·녹화 IDOR 거부를 확인한다.
- Phase 2: 웹훅 서명/raw body·중복/역순/누락·녹화 이관 실패 재처리. 공급자 stub/로컬 저장소 대체는 계약 시험이며 실제 클라우드 E2E와 별도다. 객체 저장소 호환 시험은 테스트 버킷만 사용한다.
- Phase 3: 최소 2개 브라우저 컨텍스트의 공동 편집·한글 IME·읽기 권한·끊김/복구 상태 수렴·저장 복원. Monaco worker/미디어 트랙/소켓 해제를 확인한다.
- 브라우저: PR Chromium 핵심 흐름, main/주간 Firefox·WebKit 확대. Chromium 성공을 실제 Edge/Chrome·WebKit 성공을 Safari 검증으로 대체하지 않는다. 실제 OS/기기 RTC 매트릭스는 [rtc-poc.md](rtc-poc.md)를 따른다.

각 job은 고유 DB·임시 포트/프로젝트 이름·합성 계정을 사용하고 종료 시 `always()`로 정리한다. DB 초기 데이터는 버전 관리하고 실제 운영 덤프를 CI에 업로드하지 않는다. 의존 서비스는 고정 sleep 대신 health/readiness 조건과 timeout을 사용한다. 현재 `/health`는 DB를 검사하지 않으므로 DB 도입 시 별도 `/ready` 계약을 추가한다.

초기 부하 목표는 응답시간·오류율·event-loop·DB pool·메모리의 기준선을 측정하는 것이다. 실제 동시 수업 모델과 허용 지연을 정한 뒤 부하 상한을 합의한다. CPU 제한·네트워크 장애·녹화 실패를 함께 무제한으로 주입하지 않고 한 조건씩 재현한다. RTC 입장 p95 15초 등 제품 목표와 API 응답 목표는 별도 기록한다.

## 6. 통과·실패·예외 정책

| 항목 | 목표 차단 기준 | 실패 대응 |
|---|---|---|
| 타입·린트·빌드·unit/API/E2E·migration | 오류 0, 필수 시나리오 성공 | PR 수정; main 실패 시 release 중단 및 수정 PR |
| secret | 검증된 실제 credential 노출 0 | 폐기/교체부터 수행; 로그/이력 처리는 별도 검토. 감지되지 않았다고 비밀정보 없음을 보장하지 않음 |
| SAST | 새 high/critical 보안 finding 미해결 0 | 확인·수정 또는 기한 있는 예외. low/medium은 우선 기록·분류 |
| 의존성/이미지 취약점 | 새 high/critical 유입 차단 목표; 기존 항목 별도 baseline | 도달 가능성·노출·수정 버전·대안과 근거 평가. ‘수정 버전 없음’으로 일괄 무시하지 않음 |
| 라이선스 | 미확인·정책 위반 신규 의존성 | 배포 방식·약관 검토. GPL/AGPL 같은 이름만으로 자동 승인/거절하지 않음 |
| ZAP/성능 | 초기 관찰 후 재현 가능한 규칙/회귀 한계부터 차단 | baseline false positive와 실제 실패를 구분, staging에서 조정 |
| AI/실제 외부 SDK 시험 | AI는 권고, 출시 필수 RTC/녹화 시험은 별도 승인 게이트 | 키 누락·429·skip을 ‘문제 없음’으로 표시하지 않음 |

예외 기록 필드: finding ID·영향 경로·사유·대체 통제·담당자·이슈·사용자 승인·만료일(기본 최대 14일 제안). 만료 시 재평가하며 무기한 ignore 목록을 만들지 않는다. 실제 exploit 가능하거나 credential 노출이 있으면 일반 예외로 우회하지 않는다. 기존 high/critical 부채가 있으면 등록·위험 수용 없이 배포하지 않는다.

도구 장애·취약점 DB 다운로드 실패·분석 누락은 검사 미완료다. 필수 gate를 성공으로 바꾸지 않고 이전 결과와 구분하여 재실행한다. 외부 인프라 오류는 최대 1회 재시도, 테스트 실패를 통과할 때까지 반복하지 않는다. flaky로 판정한 시나리오는 이슈·담당·최대 7일 기한으로 격리하고, 핵심 수업/권한 시나리오는 대체 검증 없이는 배포 게이트에서 제거하지 않는다.

CodeQL의 분석 job 성공과 보안 finding 없음은 다르다. high/critical finding을 실제로 병합 차단하려면 GitHub code scanning 보호 규칙의 alert 임계값 또는 신뢰하는 결과 집계 gate를 구성하고, 의도적으로 넣은 탐지 fixture로 차단까지 확인한다. 분석 업로드 성공만을 보안 게이트로 지정하지 않는다. 다른 scanner도 보고서 생성뿐 아니라 판정 exit code/결과가 gate에 반영되는지 검증한다.

필수 승격은 제어된 실패 fixture를 잡는지 확인하고 서로 다른 PR에서 최소 5회 연속 정상 실행 후 진행한다. 현재 `check`를 제거하지 않고 새 검사 이름(예: `quality-gate`, `security-gate`)을 병행 관찰해 존재·권한·skip 처리를 검증한 뒤 보호 설정을 전환한다. required job 이름은 중복하지 않게 고정한다. PR 검사 자체를 편집한 변경은 workflow diff를 별도 리뷰한다.

## 7. Workflow·증거·권한 설계

목표 파일 분리: `check.yml`(빠른 quality gate), `security.yml`(SAST·공급망), `integration.yml`(브라우저/이미지/DB), `release.yml`(main 이미지), `deploy.yml`(승인된 배포). 파일별 이름·job 경계는 구현 PR에서 actionlint로 검증한다.

- `contents: read` 기본. CodeQL SARIF 업로드 job만 필요한 `security-events: write`, 이미지 게시 job만 `packages: write`, 배포 job만 Environment secret을 받는다.
- PR job에 production/RTC/모델 API key를 공급하지 않는다. 외부 fork는 read-only·무비밀 CI로 처리한다. `pull_request_target`에서 PR head를 checkout/실행하거나, 신뢰하지 않는 artifact를 특권 `workflow_run`에서 실행하지 않는다.
- Action SHA, 컨테이너 digest, lockfile을 고정하고 업데이트 PR로 갱신한다. tag나 최신 취약점 DB의 변경은 실행 메타데이터에 남긴다. 무조건 `latest` 추적은 피한다.
- 같은 PR 오래된 검사는 취소 가능, main release/deploy는 환경별 직렬화한다. 운영 DB migration·배포 도중 새 commit이 왔다고 job을 임의 취소하지 않는다. 더 오래된 이미지가 최신 배포를 덮지 않도록 후보 SHA/digest를 확인한다.
- 합격/실패/skip·검사 commit SHA·도구/브라우저 버전·DB/image digest·소요시간을 Summary에 남긴다. HTML/JUnit 형식 여부는 기존 도구의 기본 reporter를 우선 사용한다.
- 일반 실패 보고서 7일, 브라우저 trace/스크린샷 3일 보관 제안. 성공 실행은 불필요한 artifact 업로드를 생략한다. 토큰·서명 URL·쿠키·개인정보를 제거하고 정제할 수 없는 raw trace는 업로드하지 않는다. 공개 저장소 artifact를 민감정보 저장소로 사용하지 않는다.
- 커버리지는 위험한 모듈의 누락 경로를 찾는 지표다. 기존 기준선이 없으므로 임의의 전체 80% 목표를 즉시 강제하지 않는다. 핵심 인가·녹화 상태·멱등 경계의 시나리오 완성도를 먼저 정한다.

## 8. CD와 데이터 복구

```mermaid
flowchart LR
  P[PR 검사와 리뷰] --> A[사용자 병합 승인]
  A --> M[main 통합 검사]
  M --> I[web/API 이미지 빌드·스캔·SBOM]
  I --> S[staging에 digest 배포]
  S --> T[readiness·E2E·DAST·migration 검증]
  T --> U[production 배포 승인]
  U --> D[동일 digest 승격]
  D --> H[health·비파괴 smoke]
  H --> R[관찰 또는 호환 이미지 rollback]
```

초기 배포는 staging/production 각각 Compose 프로젝트·DB/버킷/계정/secret을 분리한다. 미니PC 16GB에서 환경별 자원 한도와 빌드 peak를 먼저 측정하고, 같은 물리 장비의 두 환경을 고가용성으로 간주하지 않는다. 테스트/빌드는 GitHub 러너에서 수행하고 운영 PC에서 공개 PR 코드를 실행하지 않는다. 공개 PR을 받는 self-hosted runner를 운영 미니PC에 설치하지 않는다.

main 검사 후 커밋 SHA 태그와 immutable digest로 web/API 이미지를 한 번 빌드한다. registry는 GHCR을 우선 검토하되 이미지 공개 범위·요금·권한을 확정한다. 게시 전에 `.env`/개발 credential이 이미지에 포함되지 않았는지 확인하고 base image와 production dependency만 포함하는 Dockerfile 개선을 선행한다. 태그만 재지정해 배포하지 않는다.

현재 Next rewrite의 내부 API URL은 build-time 설정이다. 동일 이미지 승격을 위해 두 환경에서 `api:4000` 같은 내부 서비스 계약을 통일하고 브라우저 API는 상대 경로를 유지한다. public origin/RTC 주소가 build에 박히는 경우 runtime 설정 계약을 먼저 설계한다. 환경별 재빌드한 파일을 ‘staging에서 검증한 동일 이미지’라고 표시하지 않는다.

deployment Environment: staging은 main 검증 성공 후 자동화 후보, production은 지정 사용자 수동 승인·허용 브랜치 main·비밀키 분리. 1인 운영에서 자기 실행 승인 제한을 강제하면 배포가 불가능할 수 있어 GitHub 지원 조건과 승인 주체를 명시한다. 관리자 우회로를 정상 배포 절차로 사용하지 않는다. 배포 인증은 지원되면 OIDC, 미니PC 직접 배포가 필요하면 네트워크 경로·제한 계정·키 관리·감사를 별도 결정한다. 이 계획에서 SSH/클라우드 계정/환경을 생성하지 않았다.

migration은 전용 단일 job/lock으로 실행하고 앱별로 중복 실행하지 않는다. expand→호환 코드 배포→데이터 전환→후속 release의 contract 순서로 이전 이미지와의 호환 기간을 둔다. destructive migration은 별도 점검·승인 대상이다. production 변경 전 백업과 실제 복원 검증이 필요하다. rollback은 우선 **이전 호환 앱 이미지**로 수행하며 DB down migration을 자동 실행하지 않는다. 데이터 복원은 서비스 중단·손실 범위를 확인한 별도 절차다.

합성 소규모 DB의 복원과 이미지 rollback을 staging에서 시험한다. 임시 운영 목표 제안은 RPO 24시간/RTO 2시간이며 사용자 확정 전 상용 SLA로 약속하지 않는다. 기능이 생기면 데이터 중요도·예산에 맞춰 조정한다. 예약 백업 성공만으로 이 목표를 달성했다고 하지 않는다. 운영 중 수업의 RTC/녹화 연속성 및 재접속은 별도 제품 검증이 필요하다.

## 9. 구현 작업 단위와 완료 조건

각 행은 후속 기능 브랜치/PR 단위다. 초기 PR #1 병합 전에는 해당 PR 문서를 보강하고, 병합 후 최신 main에서 새 브랜치를 만든다. 예상 검증 시간을 측정한 후 너무 큰 항목은 분리한다.

| 순서 / ID | 작업·의존성 | 완료 조건 |
|---|---|---|
| 1 / V-01 | PR #1 코드 리뷰·사용자 승인 병합, lockfile 생성/검토, npm ci 통일 | 깨끗한 러너 설치·check 통과; 기존 npm install fallback 제거; 원격 필수 검사 확인 |
| 2 / V-02 | 이벤트/concurrency/timeout·Action SHA·actionlint, V-01 | feature push 중복 제거, PR/main 각각 동작; 실패·skip 시나리오와 필수 job pending 방지 검증 |
| 3 / V-03 | dependency review·전체 lockfile 취약점/라이선스 조사, V-01 | 알려진 취약 fixture 탐지, 기존 부채/예외 목록·비용 조건 검토; 라이선스 정책 리뷰 |
| 4 / V-04 | CodeQL JS/TS, Trivy secret/config, V-02 | 알려진 문제 fixture로 탐지 확인 후 제거, SARIF/권한 확인; 오탐·초기 baseline 분류 |
| 5 / V-05 | Playwright Chromium 초기 E2E, V-01 | 실제 빌드 앱에 UI/API 오류·정리·export 시나리오 통과; 외부 SDK/계정 사용 없음 |
| 6 / V-06 | 이미지 경량화·기동 smoke·스캔·SBOM, V-03/04/05 | web/API/DB 기동 경로·비밀정보 제외·이미지 digest·실패 정리 검증 |
| 7 / V-07 | 필수 gate 승격·보호 설정 반영, V-02~06 | 제어된 실패 차단 + 5회 정상 관찰, 담당/예외/만료 기록; 기존 check에서 안전한 전환 |
| 8 / V-08 | DB 통합/migration·인가 회귀, Phase 1 DB/인증 구현 | 실제 Postgres의 제약/멱등/권한·version upgrade 테스트와 임시 DB 정리 통과 |
| 9 / V-09 | Firefox/WebKit·ZAP baseline·제한 부하, V-05/06 및 대상 앱 | 격리 환경 결과·분석 누락·재현 기준선 확보; 실제 브라우저/망 시험과 구분 |
| 10 / V-10 | staging registry/승인·설정·runtime 주소·배포 경로, V-06 및 환경/예산 결정 | 같은 digest 배포·readiness·smoke, secret 격리와 병렬 배포 방지; 유료 생성 전 승인 |
| 11 / V-11 | production 승격·관측·rollback·DB 복원, V-08/10 | staging migration/이미지 rollback·실제 백업 복원 성공, 배포 승인·RPO/RTO 합의 |
| 12 / V-12 | 실제 RTC/녹화 release 시험, Phase 0 이후 관련 기능·계정·동의·예산 | [RTC](rtc-poc.md)/[녹화](recording.md) E2E 증거와 접근권한·실패 복구 확인; 상용 출시 전 필수 |

V-01~07은 개발 검증 기반, V-08/09는 기능과 함께 확대, V-10/11은 운영 준비 후 CD, V-12는 수업 기능 출시 게이트다. AI 키 등록은 V-01~07의 선행 조건이 아니다. 각 구현 PR이 통과하고 검토된 범위만 완료 처리한다.

## 10. 계획 검토와 미결정 사항

이번 계획의 완료 범위: 기존 코드/CI/보호 설정 조사, 이벤트별 검사표, 도구 비교, 동적 시험·실패/예외·권한/비용·배포/복구 정책과 구현 티켓 작성, 문서 정합성 자체 검토. 실제 보안 스캔·E2E·배포·부하 시험을 수행하지 않았다. 새 도구/필수 검사/유료 서비스를 활성화하지 않았다.

사용자/구현 전 결정 필요: 운영 환경과 도메인, staging/production 장비 분리 범위, registry 공개 정책, 배포 접근 경로, RPO/RTO, 라이선스 허용 정책, 예외 승인 담당자, 외부 RTC 시험 예산/인원. 설계 초안 값은 운영 보장이나 외부 비용 지출 승인이 아니다. 코드 리뷰·main 병합은 별도 후속 작업이다.

## 11. 공식 근거 (2026-11-08 확인)

- [GitHub CodeQL default setup](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/configure-code-scanning/configure-code-scanning): 공개 저장소 지원·초기 설정 조건. 구현 시 advanced workflow로 이벤트·언어·권한을 명시하며 default/advanced를 중복 활성화하지 않는다.
- [Dependency Review](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review): PR의 신규/변경 의존성과 공개 저장소 지원. 전체 과거 취약점 검사와 구분.
- [Trivy](https://github.com/aquasecurity/trivy): repository/image vulnerability, secret, misconfiguration, SBOM 지원 범위.
- [actionlint](https://github.com/rhysd/actionlint): workflow 정적 검사.
- [Playwright CI](https://playwright.dev/docs/ci-intro): GitHub Actions에서 브라우저 테스트·보고서/trace 실행 흐름.
- [ZAP baseline](https://www.zaproxy.org/docs/docker/baseline-scan/): 제한된 spider와 passive scan, WARN/FAIL 정책 설정. 업무 인가 검증의 대체가 아님.
- [k6](https://github.com/grafana/k6): 코드 기반 부하 시험 후보; cloud 서비스 가입은 별개.
- [GitHub Environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments): 공개 저장소 environment 보호·secret 접근 조건.
- [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions): 공개 저장소 표준 러너 무료와 artifact/캐시 비용 분리.
