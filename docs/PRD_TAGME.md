# TagMe — 위치 태그 기반 QR 명함 & 1촌/2촌 인맥 네트워크 서비스 기획서 (PRD)

> **프로젝트 코드명**: TagMe (`tagme-fe380` / Android Package: `tagme.bazier.stage`)  
> **문서 버전**: v1.0 (MVP 1차 설계 및 구축 기준)  
> **플랫폼**: React Native (Expo + TypeScript, Android/iOS) + Firebase (Auth, SQL Connect, Firestore, Storage, Cloud Functions v2)

---

## 1. 서비스 개요 및 핵심 가치 제안

**TagMe**는 종이 명함 촬영(온디바이스 OCR)으로 디지털 명함과 **위치 태그(Location Tag)가 결합된 QR 명함**을 즉시 생성하고, 상호 QR 태그를 통해 형성된 **신뢰 기반 1촌/2촌 인맥 네트워크 맵**을 시각화하는 소셜 비즈니스 네트워킹 앱입니다.

### 핵심 차별화 포인트
1. **원스톱 명함 OCR → QR 명함 생성**: ML Kit Text Recognition v2로 명함 텍스트를 온디바이스 실시간 추출하고, 고유 서명 QR 코드가 포함된 디지털 명함을 자동 생성합니다.
2. **만남의 맥락(Location Tag)**: 명함 교환 시점의 장소(예: `서울 코엑스 · AI Expo`, `강남역`)를 함께 태깅하여 "어디서 만난 누구인지" 기억을 보존합니다.
3. **겹치는 연결 한정 프라이버시 모델 (Mutual Overlap Only)**: 불특정 다수에게 공개되는 오픈 디렉터리가 아닙니다. **상호 명함을 교환한 1촌**과, **공통 1촌(다리)이 겹치는 2촌**에서만 제한된 프로필이 노출됩니다.
4. **신뢰 기반 2촌 연락처 잠금 해제 (크레딧 결제)**: 2촌의 전화번호·이메일 등 민감 연락처는 서버 측에서 암호화·잠금 보관되며, 사용자가 인앱 결제(IAP)로 충전한 크레딧을 차감하고 서버 검증을 통과한 경우에만 안전하게 복호화되어 열람됩니다.
5. **명시적 동의 & 양방향 차단(Block)**: 서비스 진입 시 인맥 연결·2촌 노출에 대한 명시적 동의를 받으며, 언제든 특정 사용자를 **차단(Block)**하여 1촌/2촌 그래프 및 검색·열람 대상에서 즉시 완전히 배제할 수 있습니다.

---

## 2. 관계망(1촌/2촌) 및 정보 공개 정책

| 구분 | 정의 | 공개 정보 (기본) | 민감 연락처 (전화/이메일) | 비고 |
| --- | --- | --- | --- | --- |
| **본인 (0촌)** | 로그인 사용자 본인 | 전체 명함, QR, 위치 태그, 크레딧 잔액 | 전체 열람/수정 | 복수 명함 지원 가능(대표 명함 1개 지정) |
| **1촌 (Direct Mutual)** | 양측 모두 상대방의 QR을 등록하여 상호 연결된 상태 (`MUTUAL`) | 이름, 회사, 직책, 부서, 만난 위치 태그, 명함 이미지 | **즉시 공개** | 일방 등록(`PENDING`) 상태에서는 1촌 승격 전까지 비공개 |
| **2촌 (Mutual Overlap)** | 내 1촌 중 1명 이상과 1촌으로 연결된 사용자 (차단 미해당 + 2촌 노출 동의자) | 이름(또는 성+이니셜 옵션), 회사, 직책, **공통 1촌 목록(다리)**, 겹치는 연결 수 | **잠금 (`LOCKED`)** → 크레딧 결제 해제 시 서버 복호화 후 공개 | 공통 1촌이 0명이거나 차단 시 노출 불가 |
| **3촌 이상 / 미연결** | 공통 1촌이 없는 타인 | **노출 안 됨** | **접근 불가** | 임의 UID 조회 차단 |
| **차단 관계 (Blocked)** | A→B 또는 B→A 중 어느 한쪽이라도 차단 설정 | **완전 숨김** | **접근/해제 불가** | 기존 2촌 해제 이력이 있어도 차단 시 즉시 열람 차단 |

---

## 3. 사용자 동의 및 개인정보 보호 정책 (Consent & Compliance)

가입 및 최초 로그인 시 `ConsentGate`를 통과해야 핵심 기능을 사용할 수 있으며, 모든 동의 이력은 버전·타임스탬프와 함께 서버(`user_consent`)에 감사 기록으로 남습니다.

1. **[필수] 서비스 이용약관 동의** (`TERMS_OF_SERVICE`)
2. **[필수] 개인정보 수집·이용 동의** (`PRIVACY_POLICY`) — 명함 이미지, OCR 추출 연락처, 위치 태그(선택적 GPS/사용자 입력 장소명)
3. **[필수] 인맥 네트워크(1촌/2촌) 상호 연결 및 겹치는 연결 정보 공유 동의** (`NETWORK_SHARING`) — 공통 1촌이 있는 2촌에게 기본 프로필(이름/회사/직책)이 노출될 수 있음에 동의
4. **[선택] 2촌 유료 연락처 열람 허용 동의** (`SECOND_DEGREE_CONTACT_UNLOCK`, 기본 ON 권장 / 설정에서 언제든 OFF 가능) — OFF 시 2촌 그래프에서 잠금 해제 버튼이 비활성화됨
5. **[선택] 위치 정보 활용 동의** (`LOCATION_TAGGING`) — 거부 시 수동 장소명 입력만 사용

---

## 4. 핵심 사용자 여정 (User Flows)

```mermaid
flowchart LR
    A["1. 로그인 (Email / Google)"] --> B["2. 약관·네트워크 동의"]
    B --> C["3. 명함 촬영 (ML Kit OCR)"]
    C --> D["4. 정보 확인 & 위치 태그"]
    D --> E["5. QR 내장 디지털 명함 생성"]
    E --> F["6. 상대 QR 스캔 → 1촌 상호 Tag"]
    F --> G["7. 1촌/2촌 인맥 네트워크 맵"]
    G --> H{"2촌 연락 요청?"}
    H -- "크레딧 부족" --> I["IAP 크레딧 충전 (영수증 검증)"]
    I --> J["Cloud Function 2촌 잠금 해제"]
    H -- "크레딧 충분" --> J
    J --> K["암호화 연락처 복호화 & 열람"]
```

---

## 5. 시스템 아키텍처 및 Firebase 역할 분담

| 계층 | 기술 스택 | 담당 역할 |
| --- | --- | --- |
| **Client App** | React Native (Expo + TypeScript, `tagme.bazier.stage`) | 카메라 명함 인식(ML Kit v2 어댑터), QR 명함 렌더링/스캔, 위치 태그 입력, 인맥 네트워크 맵 UI, IAP 결제 트리거 |
| **Auth** | Firebase Authentication | Email/Password + Google Sign-In, ID Token 기반 모든 백엔드 인증 |
| **Relational DB** | **Firebase SQL Connect (PostgreSQL)** | `user_profile`, `user_consent`, `user_card`, `card_exchange`(1촌), `user_block`(차단), `credit_wallet`, `credit_ledger`, `second_degree_unlock` 및 **공통 1촌 기반 2촌 그래프 쿼리** |
| **Realtime NoSQL** | **Cloud Firestore** | 내 명함 프로필 실시간 동기화(`publicCards`), QR 스캔 세션(`qrSessions`), 실시간 크레딧 잔액 스냅샷(`wallets`), 앱 알림(`notifications`) |
| **File Storage** | **Cloud Storage for Firebase** | 원본 촬영 명함 이미지(`cards/{uid}/{cardId}/original.jpg`), 생성된 QR 명함 공유 이미지(`cards/{uid}/{cardId}/qr-card.png`) |
| **Serverless API** | **Cloud Functions for Firebase (v2)** | ① QR 토큰 서명·검증 & 상호 1촌 Tag 처리 ② Google Play / Apple IAP 영수증 검증 & 원장 크레딧 적립 ③ 2촌 잠금 해제(관계·동의·차단 검증 + 원자적 크레딧 차감 + AES-256-GCM 연락처 복호화 반환) |

---

## 6. 수익화 모델 — 인앱 크레딧(포인트) 경제 & Request→Approval 교환 설계

### 환산 기준 및 관리자 가격 정책
- **기준 단가**: **1 cent (USD \$0.01) = 1 Credit**
- **요청당 크레딧 비용 (`requestCreditCost`)**: 관리자가 **`0` ~ `1000` Credits (\$0.00 ~ \$10.00)** 범위에서 동적으로 설정 가능 (`appConfig/pricing` 및 SQL Connect `AppPricingConfig`).
  - `0` 설정 시: 프로모션/무료 요청 모드
  - 기본값 예시: `100 Credits` (\$1.00)

### 크레딧 상품 (Google Play Billing / Apple IAP Consumable — 1 cent = 1 Credit)
| 상품 ID (`productId`) | 상품명 | 지급 크레딧 | 가격 (USD) |
| --- | --- | ---: | ---: |
| `tagme_credits_100` | 스타터 100 크레딧 | 100 Credits | \$1.00 |
| `tagme_credits_500` | 네트워킹 500 크레딧 | 500 Credits | \$5.00 |
| `tagme_credits_1000` | 비즈니스 프로 1,000 크레딧 | 1,000 Credits | \$10.00 |

### 2촌 연락처 Request → Approval 상호 교환 정책
1. **주변 방향별 레이더 (North / South / East / West)**:
   - 사용자의 현재 위치 좌표를 기준으로 1촌 및 2촌 지인을 **북(N) · 남(S) · 동(E) · 서(W)** 4방향의 작은 아이콘(인원 수 배지)으로 표시합니다.
   - 특정 방향 아이콘을 탭하면 해당 방향의 1촌/2촌 목록이 **가장 가까운 거리순**으로 정렬되어 나타납니다.
2. **Request (연락처 교환 요청)**:
   - 2촌(공통 1촌이 겹치는 지인)의 연락처를 얻기 위해 요청자가 `requestSecondDegreeContact`를 호출합니다.
   - 요청 시점의 관리자 설정 비용(`0 ~ 1000 Credits`)이 원장에서 원자적으로 차감(에스크로)되며 요청 상태는 `PENDING`으로 기록됩니다.
3. **Approval / Reject (상대방 승인 · 거절)**:
   - **승인 (`APPROVED`)**: 상대방이 승인하는 즉시 **양측의 연락처가 상호 교환(Mutual Contact Exchange)** 되며 1촌 수준의 상호 연결이 성립합니다.
   - **거절 (`REJECTED`)**: 상대방이 거절하면 예치된 크레딧이 요청자 지갑으로 자동 전액 환불(`REFUND`)됩니다.
- **차단/동의 철회 우선권**: 상대방이 나를 차단하거나 `SECOND_DEGREE_CONTACT_UNLOCK` 동의를 철회한 경우 요청 및 승인은 즉시 차단됩니다.
- **서버 원장 무결성**: 클라이언트에서 잔액이나 관리자 단가를 직접 수정할 수 없으며(`firestore.rules` 쓰기 금지, SQL Connect `NO_ACCESS` / Admin Claim 검증), 모든 적립·차감·환불은 Cloud Functions 트랜잭션으로만 처리됩니다.

---

## 7. 화면 구성 (IA & 4개 메인 탭)

1. **내 명함 (`MyCardScreen`)**: 내 디지털 명함 + 내장 QR 코드, 위치 태그 설정, 명함 수정/공유, QR 토큰 새로고침
2. **명함 스캔 (`ScanCardScreen`)**:
   - 모드 A: **종이 명함 OCR 인식** (ML Kit Text Recognition v2 → 이름/회사/직책/전화/이메일/주소 자동 파싱 → 연락처 저장 + 내 명함 등록)
   - 모드 B: **상대 QR 태그 등록** (서명된 QR 스캔 → 위치 태그 첨부 → 상호 1촌 연결)
3. **인맥 맵 (`NetworkMapScreen`)**:
   - 0촌(나) — 1촌(녹색 실선) — 2촌(겹치는 공통 1촌 점선 브리지) 인터랙티브 네트워크 그래프
   - 1촌 상세(연락처 즉시 확인 / 차단) 및 2촌 상세(공통 1촌 확인 / 크레딧으로 연락처 잠금 해제 / 차단)
4. **크레딧 & 설정 (`CreditsSettingsScreen`)**:
   - 보유 크레딧 잔액, IAP 티켓 충전 패키지, 잠금 해제 내역, 동의 토글 관리, 차단 사용자 목록 및 차단 해제

---

## 8. 보안 및 검증 기준

- **민감 연락처 분리 저장**: 2촌 열람 전까지 전화번호/이메일 원문은 클라이언트에 절대 내려보내지 않습니다. Firestore `publicCards`에는 마스킹/공개 정보만 저장하고, 암호화된 연락처(`encryptedContact`)는 서버 전용 컬렉션(`privateContacts`) 및 SQL Connect에 보관합니다.
- **QR 위변조 방지**: QR 코드에는 `cardId`, `ownerUid`, `locationTag`, `exp`를 담은 HMAC-SHA256 서명 토큰을 사용하여 임의 변조를 차단합니다.
- **최소 권한 규칙**: Firestore Rules 및 Storage Rules는 모든 경로를 기본 거부(Default Deny)하고, 본인 소유 리소스만 명시적으로 허용합니다.
