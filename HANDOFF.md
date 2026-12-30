# Lesora 인수인계서

2026-12-16 기준 · 문서 추가 직전 코드 기준점 `1c9d873` · **Phase 0 진행 중, 실수업 및 출시 불가**

## 1. 다음 AI가 가장 먼저 할 일

**다음 작업은 [Draft PR #1](https://github.com/won-seokey/Lesora/pull/1) 전체 코드 리뷰와 병합 준비다.** 확인 당시 원격 `main`은 빈 기준 커밋 `fed9da2`이고 구현은 `feat/phase0-bootstrap`에만 있다. 새로 clone한 뒤 main이 비어 있어도 프로젝트를 다시 생성하지 않는다. 이 문서는 시점 기록이므로 먼저 실제 상태를 갱신한다.

```sh
git status -sb
git remote get-url origin
git fetch origin
gh pr view 1 --json state,isDraft,baseRefName,headRefName,headRefOid,mergeStateStatus,reviews
gh pr checks 1
git log -8 --oneline --decorate origin/feat/phase0-bootstrap
git diff --stat origin/main...origin/feat/phase0-bootstrap
```

- 원격은 `https://github.com/won-seokey/Lesora.git`. 사용자 변경이 있으면 보존한다. PR이 열려 있고 작업 트리가 깨끗하면 `git switch feat/phase0-bootstrap` 후 `git pull --ff-only origin feat/phase0-bootstrap`. 분기됐으면 원인부터 확인한다. 이미 squash 병합됐으면 이전 브랜치 diff 대신 최신 main과 PR의 병합 기록을 본다.
- [작업 정책](AGENTS.md) → [요구사항 원본](Lesora_plan.md) → [로드맵](docs/roadmap.md) 순으로 읽는다. 정책은 작업 방식, 계획서는 제품 범위, 코드와 시험 기록은 실제 구현 상태의 기준이다. 계획서와 구현의 차이를 임의로 없애지 않는다.
- PR이 열려 있으면 `git diff origin/main...HEAD` 전체를 검토한다. 특히 역할키·토큰 권한과 만료, 프록시 뒤 요청 제한, SDK 입장 실패·중복 클릭·퇴장 시 장치와 이벤트 정리, 화면공유 종료·재접속·영상 구독, 로그 노출, Actions 권한과 테스트 공백을 확인한다. 이는 검토 항목이며 발견된 결함 목록은 아니다.
- 지적 사항은 파일·행·재현 조건·영향·검증 결과와 함께 남긴다. 수정 후 관련 테스트와 최신 필수 `check`, 미해결 대화를 확인한다. 리뷰와 사용자 승인이 끝나기 전에는 병합하지 않는다. PR이 닫혔지만 병합되지 않았다면 폐기 사유를 먼저 확인한다.
- 병합 후 첫 별도 작업은 V-01/P0-06이다. 예를 들어 `git fetch origin && git switch -c chore/reproducible-install origin/main`으로 시작한다. AI 키 등록이나 유료 RTC 계정 없이 진행할 수 있다.

**2026-12-23 갱신:** V-01은 PR #2(`8fc379a`)로 병합됐다. V-02는 PR #3(`a590929`)으로 병합됐다. V-03은 PR #4(`da850f9`)로 병합됐다. V-04는 PR #5(`2d60bbe`)로 병합됐다. V-05는 `test/chromium-e2e` 브랜치에서 구현했으며 PR과 병합 상태를 먼저 확인한다. 다음 별도 작업은 V-06(이미지 경량화·smoke·스캔·SBOM)이다. 2026-12-31부터 사용자 요청으로 wmux의 Lesora-codex와 협업한다(같은 폴더를 쓰므로 편집은 한쪽만 한다).

**2026-12-20 갱신:** PR #1은 사용자 승인 후 `3773e79`로 squash 병합됐다. V-01/P0-06은 `chore/reproducible-install`에서 구현했으며 이 PR의 병합 상태를 먼저 확인한다. 다음 별도 작업은 V-02다. 위 1절의 PR #1 절차는 이력이다.

**2026-12-16 갱신:** 위 전체 코드 리뷰와 1차 수정을 마쳤다. [리뷰 기록](docs/testing.md)의 남은 지적 RV-01~04를 확인한다. 다음 단계는 최신 `check` 확인 → 사용자 병합 승인 → V-01/P0-06이다. RV-03은 P0-07 전에, RV-01은 외부 PC 시험·공개 노출 전에 처리한다.

## 2. 제품과 설계 판단

설치 없이 브라우저로 강사와 학생이 1:1 또는 1:N 수업을 진행한다. 코벤져스의 Python·C/C++·알고리즘과 한국어 회화·문법·TOPIK이 첫 사례다. 과목은 강좌 설정으로 두고 계정·일정·수업방·출석·채팅·녹화는 공통으로 제공한다. 외부 강사와 기관도 고려하되 초기 구현을 특정 연령이나 과목에 묶지 않는다.

수업 연속성이 최우선이다. 열화 시 음성과 공유 자료 가독성을 지키고 보이지 않는 카메라의 수신·디코딩을 줄인다. 복구 시 품질을 점진적으로 높이고 재입장 후 수업 상태를 복원하는 것이 목표다. 현재는 수동 조작과 일부 SDK 이벤트만 있다. 화면에 안 보인다는 이유만으로 디코딩이 멈췄다고 판단하지 않는다.

[아키텍처](docs/architecture.md)는 TypeScript npm workspaces 기반 모듈형 앱이다. Ryzen 7·16GB Linux 미니PC에는 앱과 PostgreSQL 17을 Compose로 운영할 계획이다. 미디어 중계와 녹화 인코딩은 관리형 서비스를 우선한다. Caddy는 예시이며 운영 배포는 없다. 주소는 환경변수로 분리한다. 공유 오피스의 Tunnel은 HTTP/WSS 노출 후보이고 미디어 대역폭 문제는 별도 시험한다. VPS 이전은 실제 부하·가용성·복구 요구로 판단한다. Kubernetes, Redis, 별도 DB 추가는 보류했다.

## 3. 구현 위치와 실행 흐름

| 위치 | 현재 코드와 경계 |
|---|---|
| `apps/web/app/page.tsx`, `apps/web/src/lab.tsx` | Next.js 16·React·Tailwind 4 시험 화면. 공급자·방·이름·접근키 입력, 기본 장치 권한 점검, 입퇴장·오디오 재생·마이크·카메라·공유·수동 음성 우선, 이벤트/프로파일 JSON 내보내기. 실제 수업 대시보드는 없다. |
| `apps/web/next.config.ts` | 브라우저의 `/api/*`를 `API_INTERNAL_URL` 아래로 전달한다. Zoom 격리 헤더 실험은 기본 off. 이미지 승격 전 빌드 시점 주소 고정 문제를 확인한다. |
| `apps/api/src/index.ts`, `apps/api/src/app.ts` | Express 5 시작과 앱 생성 분리. 상태 조회와 `POST /poc/join-token`만 제공한다. Origin 검사, 4KB JSON 제한, 단일 프로세스 소켓 IP별 분당 30회 제한, 응답 캐시 금지, SDK 오류 상세 숨김. |
| `packages/core/src/poc.ts` | 역할별 Bearer 접근키 검증, 허용 방·표시 이름·공급자 검사, Zoom 토큰 서명. LiveKit은 API에서 서버 SDK로 방 한정 10분 토큰을 발급하고 관리자·녹화 권한을 주지 않는다. 접근키는 임시 수단이다. |
| `apps/web/src/rtc/types.ts`, `livekit.ts`, `zoom.ts` | 공통 세션 인터페이스와 공급자별 미디어·이벤트 처리. LiveKit 구독 제어와 Zoom 영상 연결 처리를 분리했다. 카메라 최대 2개 표시, 강사/발화자 자동 고정·자동 품질 정책·새로고침 복원 미구현. |
| `packages/core/src/recording.ts` | 녹화 상태 전이와 참가자분·녹화분 계산만 구현했다. READY 전 검증 플래그가 필요하다. 객체를 직접 검사하거나 공급자 녹화를 실행하지 않는다. |
| `tests/core.test.ts`, `tests/integration/api.test.ts` | Node 내장 단위 테스트와 테스트용 자격정보를 쓰는 실제 Express HTTP 테스트. SDK 통화·DB·녹화 검증은 별도다. |
| `compose.yaml`, `infra/Dockerfile`, `infra/Caddyfile.example` | 로컬 DB와 선택적 app 프로필, 프록시 예시. API는 아직 DB를 사용하지 않는다. |

## 4. 외부 사용량 없이 재현하기

[개발 환경](docs/development.md)과 [.env.example](.env.example)을 참고한다. Node 24.11.0 이상 25 미만, npm, 의존성 설치 시 레지스트리 접근이 필요하다. 기존 .env를 덮어쓰지 말고 로컬 시험에서는 `POC_ENABLED=false`를 확인한다.

```sh
node -v
npm -v
test -f .env || cp .env.example .env
npm test
npm ci
npm run check
docker compose --profile app config --quiet
npm run dev:api
```

두 번째 터미널에서 `npm run dev:web`을 실행하고 세 번째 터미널에서 확인한다.

```sh
curl -fsS http://127.0.0.1:4000/health
curl -fsS http://localhost:3000/api/poc/status
```

기대값은 각각 `{"status":"ok","phase":0,"persistence":false}`, `{"enabled":false,"recording":"not-implemented"}`다. DB readiness를 뜻하지 않는다. 웹은 http://localhost:3000 이다. Docker로 대체하려면 호스트 dev 서버를 먼저 종료하고 `docker compose --profile app up --build`를 사용한다. DB만 필요하면 `docker compose up -d db`를 쓴다.

lockfile은 V-01에서 추가했고 CI·Docker의 install 대체 경로를 제거했다. 의존성 변경은 일반 문서 변경에 섞지 않는다. 근거는 [V-01 기록](docs/testing.md)에 있다.

## 5. 검증 근거와 공백

- 2026-11-08 `1c9d873`의 GitHub [push 검사](https://github.com/won-seokey/Lesora/actions/runs/42478890094), [PR 검사](https://github.com/won-seokey/Lesora/actions/runs/42478895183), [AI 사전 검사](https://github.com/won-seokey/Lesora/actions/runs/42478895159)가 성공했다. 이후 커밋은 각 SHA에서 다시 확인한다.
- `.github/workflows/check.yml`은 main 대상 PR과 main push에서 Ubuntu 러너로 단위 → HTTP 통합 → 타입 → ESLint → 빌드 및 Compose 구성 검사를 수행한다. 과거 로컬 npm DNS 실패는 [시험 이력](docs/testing.md)에 남아 있다. 2026-12-16 인수인계 때 로컬 `npm test` 9건 통과. 컨테이너 기동·실제 브라우저 통화·배포 성공은 이 결과로 판단할 수 없다.
- 실제 RTC, 녹화·웹훅·재생, DB 저장, 사용자 인증, 다중 브라우저·저사양·불량망, 실제 모델 리뷰는 검증되지 않았다. 품질 수치나 공급자 우열을 추정하지 않는다.

## 6. 남은 작업과 완료 순서

### Phase 0 제품 검증

P0-01~05는 설계·코드·시험 양식 작성까지 완료했다. P0-06은 V-01에서 처리했다. 이후 [비교 절차](docs/rtc-poc.md)와 [측정표](docs/results/rtc-trials.csv)를 사용한다.

1. **P0-07** 사용량 승인 후 두 공급자 각각 강사와 학생이 같은 방에서 서로 다른 이름과 역할키로 접속한다. 양방향 음성·영상·공유, 권한 거부, 재입장, 퇴장 후 장치 해제를 확인한다. 서버 설정은 서로 다른 `POC_TEACHER_KEY`와 `POC_STUDENT_KEY`, `POC_ROOM`, 공급자별 `LIVEKIT_URL`(wss)·`LIVEKIT_API_KEY`·`LIVEKIT_API_SECRET` 또는 `ZOOM_VIDEO_SDK_KEY`·`ZOOM_VIDEO_SDK_SECRET`이다. 승인된 격리 환경에서만 PoC를 켠다.
2. **P0-09/10** 양쪽 모두 동의 확인 → 수업 시작과 녹화 요청 연결 → 시작 확인·실패 감지 → 종료 → 서명 검증 웹훅 → 비공개 저장 → 파일 무결성·메타데이터 검증 → 실제 권한별 재생을 구현하고 시험한다. 계정 자동 시작과 서버 명령을 구분한다. 중복·역순·유실 이벤트, 인코딩 실패, 분할 파일, 이관 재시도와 상태 재조회를 재현한다.
3. **P0-08** Chrome·Edge 우선, Safari·Firefox 포함. 1:1/1:5/1:10, 저사양 PC, 손실·단절·복구, 백그라운드, 공유 회선 다중 방을 비교한다. 버전·장비·망 조건과 시험 ID를 고정하고 CPU·메모리·실제 수신 영상 수·음성 공백·복구 시간·글자 가독성을 기록한다. 원본 로그 대신 비식별 결과만 공유한다.
4. **P0-11/12** 동일한 세 사용량 시나리오에서 참가자분과 녹화 출력분, 저장·전송 등 총비용을 산정하고 리전·약관을 재확인한다. 통화/공유·복구·녹화 완전성/실패 감지·권한/동의·예산을 모두 통과해야 가중 평가한다. 음성/저사양 35%, 녹화 20%, 총비용 15%, 개발운영·확장성·데이터/보안 각 10%. 근거가 없으면 선정 보류, 결정 시 시험 ID와 근거를 ADR에 남긴다.

### 검증 자동화와 AI 리뷰

[CI/CD 계획](docs/validation-cicd-plan.md)의 QA-01~09는 계획 작성 완료이며 **V-01~05는 구현했고 V-06~12는 대기 중**이다.

| 작업 | 실행 순서와 목표 |
|---|---|
| V-01~04 | 설치 재현성 → PR/main 중복 실행 정리·Action SHA 고정·actionlint → 의존성 변경 및 전체 취약점·라이선스 → CodeQL·Trivy 검사 |
| V-05~07 | 외부 SDK 없는 Chromium E2E → 이미지 기동·스캔·SBOM → 실패 차단 재현과 정상 5회 관찰 후 필수 검사 승격. 기존 check 유지 |
| V-08~09 | Phase 1 실제 PostgreSQL migration·인가 회귀, Firefox/WebKit·ZAP baseline·격리 부하 시험. 실제 Safari 검증도 별도 필요 |
| V-10~12 | 환경·예산 합의 후 staging 검증 → 별도 운영 승인과 동일 이미지 digest 승격·상태 확인·롤백·DB 복원 → 출시 전 실제 RTC/녹화 증거 확인 |

[AI-01~06 설정](docs/ai-review.md)은 별도 진행한다. 확인 당시 Repository Secrets·Variables 목록은 비어 있었다. `.github/workflows/pr-agent.yml`은 기본 dry-run이다. 한 공급자부터 시작해도 된다.

| 공급자 | Repository Secret | Repository Variable 및 값 접두사 |
|---|---|---|
| Gemini | `GEMINI_API_KEY` | `PR_AGENT_MODEL_GEMINI` → `gemini/` |
| DeepSeek | `DEEPSEEK_API_KEY` | `PR_AGENT_MODEL_DEEPSEEK` → `deepseek/` |
| OpenAI | `OPENAI_API_KEY` | `PR_AGENT_MODEL_OPENAI` → `openai/` |

사용자가 키·모델과 `PR_AGENT_PROVIDER`를 설정한다. `PR_AGENT_AUTO_REVIEW=false`를 유지한다. PR #1은 30파일 제한을 넘는다. main에 워크플로가 들어간 뒤 작은 내부 PR에서 수동 dry-run을 하고, 비용 승인과 모델 접근·호환성 확인 후 실제 한국어 리뷰·잘림·사용량·실패 처리를 검증한다. 자동 실행은 결과 검토 후 결정한다. AI 의견은 병합 승인이 아니다.

### Phase 1~4와 출시 이후

- **1 공통 강의실** — [데이터·권한 계약](docs/data-api.md)에 따라 계정·세션·강좌·등록·일정·참여자를 PostgreSQL로 구현한다. 강사 소유권과 학생 등록, 관리자 권한을 요청마다 검사한다. 입퇴장·출석, 저장 후 전송하는 채팅과 중복 제거, 재접속 복원, 강사/발화자 구독·자동 음성 우선, 녹화 시작을 연결한다. 정상망 입장 p95 15초 이하, 채팅 p95 1초 이하는 목표치다.
- **2 녹화·한국어** — [녹화 설계](docs/recording.md)에 따라 동의·녹화 작업·이벤트 중복 제거·복구를 운영 수준으로 완성한다. 영상·음성·공유 파일은 비공개 R2/S3 후보에 직접 저장하거나 공급자에서 이관하고 PostgreSQL에는 메타데이터를 둔다. 재생 권한 확인 후 짧은 서명 URL을 발급한다. PDF 교재·노트·숙제를 추가한다. 자동 녹화 없이 출시하지 않는다.
- **3 코딩** — Monaco 지연 로드, Yjs·y-monaco·Hocuspocus 우선 검토. 문서별 읽기/쓰기, 동시 편집·한글 입력·재접속 수렴·종료 스냅샷을 검증한다. RTC 영상에 자체 채팅·편집기가 포함된다고 가정하지 않는다. 별도 이벤트를 저장하고 영상 포함이 필요하면 화면공유나 전용 녹화 레이아웃을 검증한다. ShareDB는 측정 후 비교할 대안이고 코드 실행은 범위 밖이다.
- **4 운영** — TLS·키 교체·비용/장애 경보·보관/삭제·백업 복원·배포 롤백·이전 리허설을 검증한다. main 병합으로 운영 배포를 자동 실행하지 않는다.
- **후속 SaaS** — [외부 제안 검토](docs/proposal-review-2026-11-04.md)를 참고한다. 선불 시간제와 가격은 가설이다. 토큰 발급·편집기 연결 횟수 대신 실제 수업 이벤트로 고객 사용량과 공급자 비용을 대사한다. 기관 격리·원장·환불·잔액 경고·유예·자료 저장 후 안전 종료를 검증한 뒤 별도 결정한다.

## 7. 결정 대기와 작업 종료 규칙

사용자와 확정할 항목은 최대 학생 수·동시 방·지역·모바일 범위, 시험 예산과 계정, 녹화 동의 거부 시 대안·보관·다운로드·국외 처리·코드 영상 포함, 도메인·조직 격리·가격, 배포 환경·레지스트리·접속 방식·복구 목표다. 가격·라이선스·SDK 지원은 [공식 출처 목록](docs/sources.md)에서 작업 시점에 다시 확인한다.

[브랜치 전략](docs/branching.md)에 따라 새 작업은 최신 origin/main에서 분리한다. 초기 구현에 종속된 이번 문서만 기존 Draft PR에 이어서 기록했다. 변경 범위와 staged diff를 검토하고 검증 후 자동 commit·일반 push·main 대상 PR 생성 또는 갱신을 한다. 미완성은 Draft로 유지한다. **main 병합(squash), force push(lease 포함), 로컬·원격 브랜치 삭제는 각각 명시적 승인 대상**이다. 직접 main push, 자동 병합·자동 삭제를 하지 않는다. 유료 리소스 생성과 사용량 발생 시험은 먼저 승인받는다.

공개 저장소에 .env, 키·토큰, 서명 URL, 개인정보, 시험 녹화, 민감 로그를 올리지 않는다. 완료 보고와 PR에 브랜치·커밋·push·검증·미검증 범위를 적는다. 다음 인계 시 이 문서의 기준점과 다음 작업, 로드맵 체크박스, 시험 증거를 함께 갱신한다.

## 8. 변경 이력 찾기

| 초기 PR 커밋 | 변경점 |
|---|---|
| `4123de8` | 초기 앱·토큰·RTC 어댑터·테스트·인프라·설계 문서 |
| `9de630e`, `6cdde81` | 빈 main 기준 이력 연결, 보호 브랜치와 PR 운영 절차 |
| `bed3a67` | 계획서 v0.3, 공동 편집 대안·SaaS·공유 회선·이전 조건 검토 |
| `9a75d7b`, `619d2d9` | 선택형 PR-Agent와 설정·검증 후속 목록 |
| `1c9d873` | 검증 및 CI/CD 단계별 계획과 문서 연결 |

세부 변경은 `git show --stat <커밋>`으로 확인한다. squash 이후에는 main에 개별 SHA가 없을 수 있으므로 PR #1의 Files changed와 커밋 목록을 참조한다.
