# TagMe — 연락처 QR 명함과 1촌 인맥

**[빌드 3 내부 테스트 안내](docs/BUILD_3.md)** · 종이 명함 회원 매칭, 주소록 동시 저장, 15분 위치 공유, Google Play 테스트 충전과 요청당 500P 즉시 차감 정책을 설명합니다.

**[휴대폰 연락처 QR과 명함 이미지 만들기](docs/CONTACT_QR.md)** · 기본 카메라에서 연락처 추가용 vCard 3.0을 읽습니다. 회원가입 없이도 QR 이미지와 연락처 파일을 만들고 원본 명함 사진에 QR을 배치할 수 있습니다.

> **Expo Go 스테이징 테스트** · `mobile`에서 `npm.cmd run start:staging`을 실행하고 같은 Wi-Fi에서 새 QR을 스캔하세요. [준비와 테스트 순서](docs/AUTH_FIRESTORE.md)
> 로그인과 가입, 내 명함 저장, 동의 변경은 Firebase 계정별로 처리합니다. ‘가입 없이 둘러보기’의 인맥·크레딧은 체험용입니다.
> [명함 스캔 가입과 일반 가입, 개인 이메일 변경, 1촌 저장](docs/SCAN_AND_CONTACTS.md) · 회원 QR 또는 종이 명함을 확인 후 저장하면 내 1촌에 최근 추가순으로 표시됩니다.
> [Android 내부 테스트와 2촌 연락처 교환](docs/ANDROID_INTERNAL_TEST.md) · 공통 1촌이 있는 회원이 교환 요청을 수락하면 양쪽의 1촌에 등록됩니다.
> [동시 가입 방지와 다국어 명함](docs/SIGNUP_LOCALES.md) · 기기 언어 자동 감지와 수동 선택을 지원합니다. 영문 이름이나 다른 이름을 함께 표시하고 검색할 수 있습니다.

**TagMe 인맥**에서 상대의 종이 명함을 인식해 개인 1촌 목록에 저장할 수 있습니다. 가입자끼리는 회원 QR로 명함을 등록합니다. [연락처 보호와 회원 QR 검증 기록](docs/QR_EXCHANGE.md)

---

## 디렉터리 구조

- `docs/PRD_TAGME.md` — 서비스 기획서 (1촌/2촌 공개 정책, 동의·차단 정책, IAP 크레딧 경제, 시스템 아키텍처)
- `dataconnect/` — Firebase SQL Connect (PostgreSQL) 스키마(`schema.gql`), 권한 쿼리(`queries.gql` — 공통 1촌 기반 2촌 Native SQL 포함), 뮤테이션(`mutations.gql`), 로컬 시드(`seed_data.gql`)
- `firestore.rules`, `firestore.indexes.json`, `storage.rules` — 최소 권한 보안 규칙 (기본 거부, `publicCards` PII 원천 차단, 양방향 차단 검증, 서버 전용 원장/연결 쓰기)
- `functions/` — Cloud Functions for Firebase v2 (TypeScript)
  - `issueCardQrToken` / `registerMutualCardTag`: HMAC-SHA256 서명 QR 토큰 발급 및 상호 1촌 연결
  - Google Play 구매 검증은 `listExchangedCards`의 `playCredit`과 `verifyIapAndGrantCredits`가 공유합니다. 스테이징에서는 라이선스 테스트만 적립하며 동일 구매를 한 번만 처리합니다.
  - `listExchangedCards`의 2촌 조회·요청·응답과 `requestSecondDegreeContact`, `respondToContactRequest`는 동일한 교환 정책을 적용합니다. 기존 `unlockSecondDegreeContact`는 대표 명함을 등록한 대상의 연락처를 제공하지 않습니다.
- `mobile/` — React Native (Expo + TypeScript, Android Package: `tagme.bazier.stage`)
  - 명함 OCR 파싱 & ML Kit v2 어댑터 (`src/services/cardOcrParser.ts`, `mlKitOcrService.ts`)
  - QR 명함 생성·파싱·vCard 3.0 (`src/services/qrPayloadService.ts`, `components/BusinessCardPreview.tsx`)
  - 1촌/2촌 겹치는 연결 네트워크 맵 (`src/services/networkGraphService.ts`, `components/NetworkMapCanvas.tsx`)
  - 가입·동의 게이트, 내 명함, 명함 인식·QR 스캔, 인맥 맵, 크레딧·차단 설정 화면 (`src/screens/`)

---

## 빠른 실행 및 배포 가이드

### 1. Firebase 프로젝트 연결 (`tagme-fe380` / `tagme-40259`)
`.firebaserc`의 `staging`과 `default`는 모두 `tagme-fe380`을 가리키며 `legacy`는 `tagme-40259`입니다.
스테이징 가입과 명함 저장 테스트에 필요한 Firestore 규칙은 배포되어 있습니다. 아래 명령은 해당 서비스를 별도로 초기화하거나 변경할 때만 사용하세요.

```bash
# 1) Firebase 계정 확인 / 추가 로그인 및 활성 계정 전환
npx firebase-tools login:add
npx firebase-tools login:use <tagme-fe380-소유-계정-이메일>
npx firebase-tools use tagme-fe380

# 2) Auth 설정(Email/Password, Google Sign-In) & 보안 규칙 배포
npx firebase-tools deploy --only auth,firestore:rules,firestore:indexes,storage

# 3) Cloud Functions 시크릿 등록 및 배포
npx firebase-tools functions:secrets:set TAGME_CONTACT_ENCRYPTION_KEY
npx firebase-tools functions:secrets:set TAGME_QR_HMAC_SECRET
npx firebase-tools deploy --only functions

# 4) Firebase SQL Connect 스키마 배포
npx firebase-tools deploy --only dataconnect
```

### 2. Cloud Functions 빌드 & 테스트
```bash
cd functions
npm install
npm run build
node --test lib/__tests__/crypto.test.js
```

### 3. React Native (Expo) 클라이언트 실행 & 테스트
```bash
cd mobile
# 새 환경에서는 docs/AUTH_FIRESTORE.md에 따라 .env.staging.local을 준비합니다.
npm ci
npm run typecheck
npm test
npm run start:staging
```

> **네이티브 ML Kit Text Recognition v2 사용 시**:
> Expo Go 대신 Expo Dev Client(`npx expo prebuild` / `eas build`) 환경에서 `@react-native-ml-kit/text-recognition`을 설치하면 `mlKitOcrService.ts`가 자동으로 온디바이스 ML Kit v2 엔진으로 전환됩니다.
