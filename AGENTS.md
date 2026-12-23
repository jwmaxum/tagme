# 🛠️ [필수] 4단계 코드 구현 표준 워크플로 (Code Implementation Standard)

모든 프로젝트에서 코드를 작성, 수정, 리팩토링, 버그 픽스할 때는 반드시 아래의 **4단계 파이프라인 (search-first → 구현 → security-review → verification-loop)**을 순차적으로 엄격히 준수해야 합니다.

---

## 1단계: `search-first` (선검색 / 사전 조사)
* **원칙**: 코드를 한 줄이라도 작성하거나 수정하기 전에, 반드시 기존 코드베이스와 관련 문서를 먼저 검색하고 구조를 파악합니다.
* **실행 지침**:
  1. **코드베이스 정밀 탐색**: `read_file`, 파일 검색, 함수/타입/인터페이스 선언부를 직접 읽고 동작 방식을 파악합니다.
  2. **의존성 및 환경 파악**: `package.json`, 환경설정 파일, 기존 유틸리티, 공통 컴포넌트 유무를 사전에 확인합니다.
  3. **추측 코딩(Hallucination) 절대 금지**: 존재하지 않는 API, 임의의 함수명/경로/파라미터를 상상해서 작성하지 않고, 실제 확인된 코드와 문서만 기반으로 설계합니다.

---

## 2단계: `구현` (Implementation)
* **원칙**: `search-first`로 확보한 명확한 컨텍스트와 아키텍처에 맞춰 최소 침습적(Surgical Edit)으로 구현합니다.
* **실행 지침**:
  1. **외과적 변경(Surgical Change)**: 요청된 작업과 직결된 코드만 정밀 수정하며, 기존 정상 동작 코드를 임의로 재작성하거나 불필요하게 리팩토링하지 않습니다.
  2. **컨벤션 & 가독성 유지**: 기존 프로젝트의 코드 스타일, 명명 규칙, 예외 처리 패턴, 기존 주석 및 docstring을 온전히 보존합니다.
  3. **로컬 데이터 보호 방어벽**: 백엔드 동기화 시 백엔드의 빈 데이터(`null`, `[]`)로 유효한 기존 로컬 상태(로컬스토리지 등)를 덮어쓰지 않고 SSOT를 보존합니다.
  4. **DB 스키마 일치**: INSERT/UPDATE 등 페이로드의 모든 필드가 실제 DB 테이블 컬럼 및 데이터 타입과 정확히 일치하는지 점검합니다.

---

## 3단계: `security-review` (보안 검토)
* **원칙**: 구현 완료 직후, 코드를 확정하거나 사용자에게 보고하기 전에 자체 보안 취약점 점검을 필수로 수행합니다.
* **실행 지침**:
  1. **인증 & 인가(Auth / RLS / RBAC)**:
     - Supabase/Firebase RLS(Row Level Security) 정책 누락이나 권한 우회 가능성이 없는지 확인합니다.
     - 멀티테넌트 환경인 경우 테넌트 식별자(`companyId` 등) 필터링 누락 여부를 철저히 점검합니다.
  2. **입력 유효성 검증 & 인젝션 방어**:
     - 사용자 입력값의 타입 검사, 유효성 검증, Sanitization을 적용하여 SQL Injection, XSS, CSRF, Path Traversal을 방지합니다.
  3. **민감 정보(Secrets) 보호**:
     - API Key, 비밀 토큰, DB 접속 비밀번호, 서비스 계정 키 등이 코드에 하드코딩되거나 로그에 출력되지 않도록 차단합니다.
  4. **안전한 에러 노출**:
     - 클라이언트에 내부 시스템 에러 스택트레이스나 민감한 서버 정보가 노출되지 않도록 처리합니다.

---

## 4단계: `verification-loop` (검증 루프)
* **원칙**: 변경된 코드가 오류 없이 정상 작동하는지 자동화된 검증을 실행하고, 문제가 발생하면 루프(분석 → 수정 → 보안검토 → 재검증)를 반복하여 무결성을 확보합니다.
* **실행 지침**:
  1. **정적 검증**: TypeScript 컴파일 검사(`npx tsc --noEmit`), 구문 검사(`node -c`), Lint 등을 즉시 실행합니다.
  2. **빌드 & 테스트**: 프로젝트 빌드(`npm run build` 등) 또는 관련 단위/통합 테스트를 실행하여 회귀 결함(Regression)을 방지합니다.
  3. **검증 루프(Loop) 완료**:
     - 검증 중 에러나 실패가 발생하면 즉시 원인을 분석하고,
     - [2단계: 구현 수정] → [3단계: 보안 재검토] → [4단계: 재검증] 과정을 **모든 오류가 완전히 해결될 때까지 반복**합니다.

---

## 📊 [필수] 슬라이드 / PPT / 프레젠테이션 제작 표준 (`ppt-master`)
모든 프로젝트에서 슬라이드, 발표 자료, 프레젠테이션, PPT, PPTX 제작, 템플릿 채우기, 리디자인 요청을 받을 때는 반드시 아래의 원칙을 준수합니다:
1. **`ppt-master` 스킬 최우선 적용**: 단순 텍스트 나열이나 통이미지(캡처 화면) 생성이 아닌, PowerPoint에서 텍스트·도형·표·차트를 자유롭게 수정할 수 있는 네이티브 DrawingML 객체 기반의 `.pptx`를 생성하는 `ppt-master` 워크플로를 사용합니다.
2. **구조적 제작 프로세스 (Plan → Do · Check · Act)**:
   - **Plan**: 소스 자료(문서, PDF, URL, 마크다운 등)를 분석하여 슬라이드 위계, 메시지, 디자인 스펙(`design_spec.md`)을 수립합니다.
   - **Do**: 표준 SVG 기반의 정밀한 슬라이드 개체와 레이아웃을 작성합니다.
   - **Check**: 시각적 계층 구조, 텍스트 가독성, 색상 대비, 레이아웃 정합성을 검증합니다.
   - **Act / Export**: 파워포인트 네이티브 DrawingML 규격의 편집 가능한 `.pptx` 파일로 변환합니다.
3. **완전한 편집 가능성 보장**: 발표 직전 숫자나 오탈자를 사용자가 파워포인트에서 직접 수정할 수 있도록 모든 텍스트와 도형 요소를 분리된 개체로 보존합니다.

---

## 🎨 [필수] 프론트엔드 UI/UX 개발 표준 (`ui-ux-pro-max`)
모든 프로젝트에서 Front-end, 웹/모바일 UI 컴포넌트, 페이지 레이아웃, 스타일링, 디자인 시스템, 반응형 웹, UX 개선 작업을 수행할 때는 반드시 아래의 원칙을 준수합니다:
1. **`ui-ux-pro-max` 스킬 자동 적용**: 신규 화면 설계, 컴포넌트 개발, 스타일/색상/폰트 결정, 사용성/접근성(a11y) 검토 시 `ui-ux-pro-max` 디자인 인텔리전스 스킬 및 가이드라인을 최우선으로 불러와 적용합니다.
2. **디자인 시스템 및 스타일링 원칙 준수**:
   - **스타일 & 테마**: 제품 도메인에 부합하는 일관된 시각 스타일(Clean, Bento Grid, Modern SaaS, Luxury 등)을 채택하고 임의의 산만한 스타일 혼용을 금지합니다.
   - **색상 & 명암비**: 60-30-10 규칙(배경 60%, 표면/보조 30%, 액센트 10%)을 준수하며, 텍스트와 배경의 명암비(WCAG AA 기준 최소 4.5:1, 대형 텍스트 3:1)를 엄격히 확보합니다.
   - **타이포그래피**: 2개 이하의 서체 페어링(헤딩 + 본문)을 유지하고, 본문 폰트 크기 최소 14~16px, 줄간격(Line-height) 1.5를 기본 적용합니다.
   - **인터랙션 & 터치 타깃**: 모든 클릭/터치 가능 요소에 `cursor: pointer` 및 모바일 최소 터치 타깃 44×44px, 8px 이상의 간격을 확보하고 포커스 링(`focus-visible`)을 절대 임의 제거하지 않습니다.
   - **SVG 아이콘 사용**: UI 기능 아이콘에 이모지(Emoji)를 남용하지 않고 Lucide, Heroicons 등 검증된 시맨틱 SVG 아이콘 세트를 일관되게 사용합니다.
3. **전달 전 검증 체크리스트 (Pre-Delivery Checklist)**:
   - 반응형 레이아웃(375px 모바일, 768px 태블릿, 1024px+ 데스크톱) 깨짐 여부 확인
   - 긴 텍스트/뱃지 잘림 방지(`truncate` 시 `title` 툴팁 제공 또는 안전한 줄바꿈)
   - 모션 감소(`prefers-reduced-motion`) 환경설정 존중 및 자연스러운 트랜지션 타이밍 적용

---

## 🧠 [필수] 지능형 스킬 자동 판단 및 선택적 로딩 원칙 (Dynamic Skill Routing)
모든 기존·신규 프로젝트에서 작업을 수행할 때, Antigravity는 **사용자의 요청 의도와 도메인을 스스로 판단하여 설치된 스킬(기존 전역/워크스페이스 스킬 및 ECC 플러그인 스킬·서브에이전트) 중 필요한 것만 선별적으로 불러와 작업에 반영**합니다:
1. **필요시 선택적 로딩 (On-Demand)**: 무관한 작업에 스킬을 억지로 강제하지 않으며, 작업 품질을 높일 수 있는 관련 스킬이 존재할 때 해당 `SKILL.md`를 먼저 읽고 핵심 절차·기준을 적용합니다.
2. **전문 서브에이전트 협업**: 기획(`ecc-planner`), 아키텍처(`ecc-architect`), 코드·보안·DB 리뷰(`ecc-code-reviewer`, `ecc-security-reviewer`, `ecc-database-reviewer`), TDD/빌드 수정/E2E(`ecc-tdd-guide`, `ecc-build-error-resolver`, `ecc-e2e-runner`), 리팩토링·문서화(`ecc-refactor-cleaner`, `ecc-doc-updater`), 마케팅·SEO(`ecc-marketing-agent`, `ecc-seo-specialist`) 등 전문 역할이 유리한 복합 작업은 필요에 따라 위임합니다.
3. **도메인별 자동 매핑**:
   - **코드 탐색/기획**: `codebase-memory`, `codebase-onboarding`, `search-first`, `ecc-plan`, `architecture-decision-records`
   - **개발/품질/디버깅**: `dev-workflow`, `tdd-workflow`, `coding-standards`, `error-handling`, `systematic-debugging`, `verification-loop`, `eval-harness`
   - **프론트엔드/UI·UX**: `ui-ux-pro-max`, `modern-web-guidance`, `frontend-patterns`, `vercel-react-best-practices`, `ui-styling`, `web-design-guidelines`, `better-*`, `i18n-sync`
   - **백엔드/DB/인프라**: `backend-patterns`, `api-design`, `postgres-patterns`, `prisma-patterns`, `database-migrations`, `python-patterns`, `fastapi-patterns`, `docker-patterns`, `deployment-patterns`, `production-audit`
   - **보안/테스트**: `security-review`, `web-perimeter-owasp-2025-audit`, `e2e-testing`, `playwright-cli`, `chrome-devtools`
   - **PPT/디자인/영상**: `ppt-master`, `slides`, `design`, `design-system`, `banner-design`, `brand`, `remotion-*`, `gemini-omni-flash-api`
   - **마케팅/콘텐츠/리서치/IR**: `market-research`, `competitive-platform-analysis`, `content-engine`, `article-writing`, `seo`, `marketing-campaign`, `investor-materials`, `deep-research`
   - **Git/메모리/프롬프트**: `git-workflow`, `ai-memory-*`, `strategic-compact`, `prompt-optimizer`



