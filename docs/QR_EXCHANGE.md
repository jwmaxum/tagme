# TagMe 연락처 보호와 QR 명함 교환

## 현재 정책

[스캔 가입, 기기 번호 일치 표시, 종이 명함과 인쇄용 QR](SCAN_AND_CONTACTS.md)

신규 화면에서 발급하는 공유용 QR과 인쇄용 QR은 받는 회원이 확인하는 즉시 본인의 1촌에 상대 명함을 추가한다. 반대 방향의 열람 권한은 별도 스캔으로 부여한다. 아래 이전 버전의 양방향 조건은 기존 `exchange/v1` 발급 건에만 적용한다.

## 2026-12-19 이전 버전 검증 기록

- 스테이징 `tagme-fe380`에 서버 함수와 Firestore 규칙을 배포했다. 실제 SDK 회원 3명으로 암호화 저장, 원본 복원, 평문 필드 부재, 직접 읽기·쓰기 거부를 확인하고 해당 시험 데이터를 정리했다. 기존 연락처 1건은 이전하지 않았다.
- 에뮬레이터에서 3명이 참여하는 상호 교환, 대기 중 비공개, 제3자 재사용 거부, 차단, 최근 추가순 및 재스캔 순서 유지를 확인했다.
- 승인된 `issueCardQrToken`, `registerMutualCardTag` 두 서비스의 Cloud Run 호출 정책에만 `allUsers`의 `roles/run.invoker`를 추가했다. Firestore 규칙과 서버 실행 계정 권한은 변경하지 않았다. 두 QR 함수와 `accountCard`, `listExchangedCards`에 인증 없이 호출하면 모두 Firebase에서 HTTP 401과 `UNAUTHENTICATED`를 반환했다. [Cloud Run 최종 사용자 인증](https://cloud.google.com/run/docs/authenticating/end-users) · [Firebase 호출 프로토콜](https://firebase.google.com/docs/functions/callable-reference)
- 스테이징에서 앱의 Firebase SDK로 회원 3명을 만들어 A와 B, 이어서 A와 C가 서로의 QR을 등록했다. 자신의 QR과 제3자의 재사용은 거부됐고, 한 방향만 등록했을 때는 양쪽 모두 받은 명함이 없었다. 상호 교환 뒤 두 쪽에서 연락처를 복원했고 A에게 C, B 순으로 표시되는지 검증했다. 같은 QR을 다시 등록해도 B의 최초 교환 시각과 순서가 유지됐다. 이 실행의 시험 회원 3명과 문서 30건을 삭제한 뒤 확인했다.
- Android 휴대폰 두 대의 Expo Go에서 각각 별도 회원 A, B로 접속했다. 두 기기 모두 스테이징에서 QR을 발급받아 기기 안에서 이미지를 만들고 [Expo Camera의 이미지 판독](https://docs.expo.dev/versions/latest/sdk/camera/#camerascanfromurlasyncurl-barcodetypes)으로 원본과 일치하는지 확인했다. 자신의 QR 등록은 두 기기 모두 거부됐다. 판독 후 임시 이미지를 지웠다.
- A 기기에서 추가 회원 C와 D를 각각 별도 메모리 세션으로 생성하고 A ↔ C, A ↔ D 순으로 양방향 QR 이미지 교환을 실행했다. 서버의 최초 교환 시각은 한국 시각 15시 13분 34초와 38초였다. A의 받은 명함 화면에서 D, C 순으로 표시됐다. 네 사람의 암호화 문서와 두 연결의 양방향 QR 사용 기록을 대조했다.
- 두 휴대폰 회원 A와 B의 QR 사용 기록은 각각 1건이고 모두 상대 회원이 만료 전에 사용했다. 두 방향 표시와 명함 ID가 일치했고 연결은 한국 시각 2026년 12월 19일 15시 26분 29초에 `MUTUAL`이 됐다. 양쪽 Expo Go 로그인 세션에서 서버 목록을 다시 읽고 앱의 기본 정렬과 연락처 복원 결과를 확인했다. A는 **B → D → C**, B는 **A** 순서다. 서버에는 QR 사용 이력이 남으며 카메라 사진은 저장하지 않는다.
- 두 기기가 처음 같은 시험 이메일로 동시에 가입했을 때 70밀리초 차이로 서로 다른 UID 두 개가 생겼다. 미사용 중복 시험 계정과 그 시험 문서만 정리했다. [가입 처리 수정과 다국어 명함](SIGNUP_LOCALES.md) 적용 후 독립 클라이언트 두 개가 같은 이메일로 동시에 시도했을 때 Auth UID 한 개와 대표 명함 한 개만 생성됐다.

## 휴대폰 두 대에서 교환하는 방법

1. 같은 Wi-Fi의 두 기기에서 서로 다른 계정으로 로그인한다.
2. A에서 **내 QR 보기**, B에서 **QR 스캔 → 1촌에 저장**을 선택한다. B의 목록에만 A가 보인다.
3. B의 QR을 A도 스캔해 저장한다. **나의 1촌**에서 상대 명함과 최초 추가순을 확인한다.
4. **내 명함 이미지**로 만든 인쇄용 QR은 재발급·철회 전까지 다시 사용할 수 있다. 이미 저장된 명함의 최초 시각은 유지된다.

기기의 기존 스테이징 로그인과 시험 로그인을 분리하려면 `mobile`에서 `$env:TAGME_QR_TEST_SESSION = 'qr-check'`을 설정한 뒤 `npm.cmd run start:staging`을 실행한다. 같은 이름으로 다시 열면 각 기기가 해당 실행 이름으로 저장한 자기 세션을 복원한다. 실행 이름은 앱에 포함되므로 개인정보나 비밀값을 넣지 않는다. 이 선택은 개발용 Firebase 앱의 이름만 구분하며 프로젝트, 로그인 권한과 DB는 같다. 일반 스테이징으로 돌아가려면 서버를 종료하고 `Remove-Item Env:TAGME_QR_TEST_SESSION -ErrorAction SilentlyContinue` 후 다시 시작한다.

화면용 일회성 QR은 10분간 한 상대에게만 유효하다. 본인 QR, 만료된 코드, 다른 회원이 사용한 QR은 거부한다. 같은 사람이 네트워크 문제로 다시 요청해도 교환이 중복되지 않는다. 촬영 권한을 거절한 경우 앱 설정에서 Expo Go의 카메라 권한을 확인한다.

## 저장 및 접근 경계

| 위치 | 저장 내용 | 접근 |
|---|---|---|
| Firebase Authentication | 로그인 이메일과 계정 | Firebase 인증 |
| `users/{uid}` 및 `consents` | 표시 이름, 대표 명함 ID, 동의 상태와 버전 | 본인 읽기, 계정 함수로 변경 |
| `publicCards/{id}` | 이름·선택한 추가 이름·소속·직책·부서 및 동의한 위치 태그 | 직접 읽기는 본인만 |
| `privateContacts/{id}` | 소유 UID, 버전, 암호문, 생성 및 변경 시각 | 클라이언트의 직접 읽기·쓰기 금지 |
| `qrSessions/{tokenId}` | 발급자, 대표 명함, 만료 및 사용 기록 | 발급자 읽기, 서버에서만 처리 |
| `connections/{pairId}` | 두 참여자와 카드 참조, 양방향 스캔 상태, 최초 교환 시각 | 당사자만 읽기, 서버에서만 처리 |

- `accountCard`가 인증 토큰에서 소유자를 확인하고 명함·연락처·동의를 트랜잭션으로 저장한다. 새 명함의 전화번호, 명함 이메일, 웹사이트, 주소는 서버에서 AES-256-GCM으로 암호화한다. 매 저장 시 새 IV를 쓰고 소유 UID와 명함 ID를 인증 데이터에 포함한다. 로그인 이메일은 신규 Firestore 사용자 문서에 중복 저장하지 않는다.
- 서버가 권한을 확인한 뒤 복호화하므로 종단 간 암호화는 아니다. 휴대폰은 자기 명함과 저장이 허용된 명함의 표시용 평문을 받는다. 복호화된 명함을 연결 문서나 교환 요청 문서에 따로 저장하지 않는다.
- 기존 평문 문서는 일괄 변환하지 않는다. 해당 회원은 본인 명함을 조회할 수 있다. **명함 수정 → 명함 저장**을 직접 실행하면 해당 연락처가 암호화되고 QR 교환을 사용할 수 있다. 기존 명함을 그대로 보존할 때는 별도의 새 계정으로 테스트한다.
- `issueCardQrToken`은 서명한 세션 ID와 버전, 일회용인 경우 발급·만료 시각을 QR에 담는다. `registerMutualCardTag`는 양쪽 소유권·필수 동의·차단·세션을 검증한다. `listExchangedCards`는 저장한 방향과 현재 권한을 다시 확인한 뒤 허용된 카드만 돌려준다.
- 로그인 정보와 QR 토큰, 연락처, 키 원문을 로그나 문서에 남기지 않는다. 서버 키는 [Firebase Secret Manager 연동](https://firebase.google.com/docs/functions/config-env)으로 관리한다. `encryptionVersion`은 문서 형식 버전이다. 기존 암호문을 다른 키로 이관하고 복구를 시험하기 전에는 키 값을 덮어쓰지 않는다.

## 서버 실행 계정

스테이징의 기본 DB만 대상으로 `tagme-cards` 서비스 계정을 사용한다. 사용자 관리 키 파일은 만들지 않는다. 대상 함수는 `accountCard`, `listExchangedCards`, `issueCardQrToken`, `registerMutualCardTag` 네 개다. 첫 두 함수에는 연락처 키를, 나머지 두 함수에는 QR 서명 키를 연결한다. 실행 계정은 두 키에 대한 개별 접근 권한이 필요하다.

- [기본 DB에 한정한 IAM 조건](https://cloud.google.com/firestore/docs/manage-databases#manage-access)으로 `roles/datastore.user`를 연결한다. 스테이징 조건식은 `resource.name=="projects/tagme-fe380/databases/(default)"`이다. 이 권한은 DB 안의 모든 컬렉션에 적용되므로 서버 코드에서 소유권, 동의, 차단, 상호 교환을 검사한다.
- 클라이언트 규칙과 서버 실행 계정의 권한을 구분한다. 서버 로그에 Firestore 권한 거부가 확인되면 함수의 [서비스 계정 설정](https://firebase.google.com/docs/functions/manage-functions#set_service_account)과 조건식을 점검한다. 앱의 직접 쓰기 권한을 열지 않는다.
- 프로젝트가 다른 환경에서는 해당 프로젝트의 전용 실행 계정과 비밀값을 먼저 준비한다. 배포 전 로컬 검사를 실행하고, 배포 후 네 함수의 실행 계정 전체 주소와 연결된 비밀 이름, 적용된 규칙을 확인한다.

## 로컬 회귀 검사

Node와 Java, Firebase CLI를 준비한다. 루트의 첫 번째 PowerShell에서 Functions를 빌드하고 에뮬레이터를 실행한다. 로컬 키는 파일이 없을 때만 생성하며 배포하지 않는다.

```powershell
npm.cmd --prefix functions test
if (!(Test-Path functions/.secret.local)) {
  node -e "const c=require('node:crypto');require('node:fs').writeFileSync('functions/.secret.local',['TAGME_QR_HMAC_SECRET','TAGME_CONTACT_ENCRYPTION_KEY'].map(k=>k+'='+c.randomBytes(32).toString('hex')).join('\n')+'\n',{flag:'wx'})"
}
npx.cmd firebase-tools@16.0.0 emulators:start --project demo-tagme --only auth,firestore,functions
```

두 번째 PowerShell에서 에뮬레이터가 준비된 뒤 실행한다.

```powershell
Set-Location mobile
$env:EXPO_PUBLIC_USE_FIREBASE_EMULATORS = '1'
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:account
```

실계정 연동은 [스테이징 실행 안내](AUTH_FIRESTORE.md)를 따른다.
