# TagMe 로그인과 Firestore 연동

[명함 스캔 가입, 기기 번호 일치와 개인 이메일 변경](SCAN_AND_CONTACTS.md)

[연락처 암호화와 QR 교환, 최근 추가순 정렬](QR_EXCHANGE.md)

[동시 가입 제어, 언어 선택과 추가 이름 처리](SIGNUP_LOCALES.md)

[모바일 로그인](auth/tagme-login-375.png) · [회원가입](auth/tagme-signup-375.png) · [동의 단계](auth/tagme-consent.png) · [데스크톱](auth/tagme-signup-desktop.png)

캡처는 Expo 웹 빌드 기준이다. 2026년 12월 19일에 스테이징에서 이메일 가입, 명함 수정, 새로고침 후 복원, 로그아웃과 재로그인을 브라우저로 확인했다.

## 스테이징에서 회원가입과 명함 저장 테스트

**대상은 `tagme-fe380`이다.** 이 저장소의 Firebase 별칭 `staging`과 `default`는 같은 프로젝트다. Authentication의 이메일·비밀번호 가입이 활성화되어 있고 Firestore 기본 DB는 서울(`asia-northeast3`)에 있다. 실제 서버에 저장되므로 테스트용 계정과 가상 명함 정보를 쓴다. 비밀번호를 재사용하지 않는다.

1. PC와 휴대폰을 같은 Wi-Fi에 연결한다. PC에서 아래 명령을 실행한다. 이미 실행 중이면 해당 서버를 사용한다.

   ```powershell
   Set-Location mobile
   npm.cmd run start:staging
   ```

2. Expo SDK 58을 지원하는 Expo Go에서 이번에 표시된 QR을 연다. 상단에 **스테이징 · 테스트 정보만 입력해 주세요**가 보이는지 확인한다. 앱 실행용 QR과 가입 후 발급하는 명함 QR은 용도가 다르다.
3. **회원가입 → 직접 입력**에서 이름과 사용하지 않은 테스트 이메일을 입력하고 8자 이상 비밀번호를 두 번 입력한다. 소속은 선택 사항이다. **다음**을 눌러 필수 세 항목만 동의하고 **동의하고 가입하기**를 누른다. 선택 항목인 장소 저장과 2촌 연락처 요청은 꺼 둔다.
4. **내 명함 → 명함 수정**에서 직책을 바꾸고 **명함 저장**을 누른다. 저장 완료 안내를 확인하고 로그아웃 후 같은 이메일로 다시 로그인한다. 직책과 소속이 유지되면 성공이다. **가입 없이 둘러보기**는 이 검증에 사용할 수 없다.
5. 네트워크 단절로 가입이 중단됐는데 이미 가입한 이메일이라고 표시되면 로그인해서 설정을 마친다. 직접 만든 계정과 명함은 테스트 종료 후에도 남는다. 서버는 실행한 터미널에서 Ctrl+C로 종료한다.

**접속 대기 시** 휴대폰 브라우저에서 이번 QR과 동일한 PC 주소의 `http://<PC IPv4>:8081/status`를 연다. `packager-status:running`이 보이지 않으면 현재 IP, 게스트 Wi-Fi의 기기 간 접속 제한, VPN, Expo Go의 로컬 네트워크 접근 권한을 확인한다. PC의 Wi-Fi 주소가 바뀌면 서버를 다시 시작하고 새 QR을 사용한다. 스테이징 실행 명령은 LAN 전용이다.

**다른 PC에서 준비할 때** Node 24와 프로젝트 잠금 파일 기준으로 `mobile`에서 `npm.cmd ci`를 실행한다. [Firebase 프로젝트 설정](https://console.firebase.google.com/project/tagme-fe380/settings/general)에서 등록된 웹 앱 **TagMe App**의 SDK 구성 6개를 아래 변수명에 맞춰 `mobile/.env.staging.local`에 넣는다. 이 파일은 Git에서 제외한다. 기존 `.env`와 `.env.local`은 보존한다. 실행기는 스테이징 전용 파일과 프로젝트 ID를 검사하고 에뮬레이터를 끈다. 스테이징 인증 세션은 별도 이름으로 저장한다.

### QR 기능 도입 전 배포 및 검증 기록

- 2026-12-19 13:38 KST에 `firestore.rules`만 배포하고 원격 릴리스의 소스를 로컬과 대조했다. 이전 규칙은 배포 PC의 `.firebase/rule-backups/tagme-fe380/98ae9eb8-1d3a-455a-9788-a5a178575b0f/firestore.rules`에 보관했다. 이전 버전은 대표 명함 필드를 지원하지 않아 복구 시 클라이언트 호환성을 함께 확인해야 한다.
- SDK 테스트에서 다른 계정의 사용자·동의·명함·연락처 문서 직접 읽기가 모두 거부됐다. 웹 UI 테스트와 SDK 테스트에서 만든 임시 계정 3개와 문서 16건을 정리했다. Android와 iOS용 Expo Go 번들을 LAN으로 확인했다.
- Storage 규칙은 기존 원격 버전과 같았다. 이때는 Functions, Storage, Hosting과 인덱스를 변경하지 않았다. 이후의 명함 저장 방식은 아래 저장 구조를 따른다.

### Expo Go 실기기 검증 기록 · 2026-12-19

실제 휴대폰 한 대에서 Expo Go와 `tagme-fe380`을 연결했다. 기기에서 임시 검증 버튼을 눌러 가상 정보를 제공했고, 앱의 기존 회원가입 처리와 명함 생성·수정·조회 함수를 사용했다. 실제 입력 폼의 키보드 조작과 약관 터치 동작은 기기에서 별도로 확인해야 한다.

| 확인 단계 | 관찰 결과 (한국 시각) |
|---|---|
| 가입 | 13시 52분 31초에 Firebase Auth의 신규 계정과 연결된 Firestore 문서 8건이 생성됐다. 필수 동의 3개가 켜지고 선택 동의 2개가 꺼져 있었다. |
| 저장 | 13시 52분 32초에 대표 명함 직책과 비공개 연락처의 가상 전화번호가 서버에 반영됐다. 명함 문서에는 이메일과 전화번호가 없었다. |
| 재실행 | 사용자가 휴대폰에서 Expo Go를 닫고 다시 연 뒤 완료 문구와 명함을 확인했다. PC에서도 개발 서버를 통해 앱을 한 번 더 불러왔다. 13시 55분 44초에 같은 명함에서 새 세션 검증 결과가 확인됐다. |

재실행 검사에서는 [Expo 실행 세션](https://docs.expo.dev/versions/latest/sdk/constants/#sessionid)이 달라지고 Firebase가 복원한 UID와 대표 명함 ID가 모두 같아야 했다. 비밀번호는 검증 코드에 저장하지 않았고 재로그인 함수도 호출하지 않았다. 서버에서 다시 읽은 직책과 전화번호가 기존 값과 일치한 경우에만 가상 명함의 부서 필드에 완료 상태를 기록했다. [React Native 인증 유지](https://firebase.google.com/docs/reference/js/auth#getreactnativepersistence)에는 AsyncStorage를 사용한다.

테스트 후 일회용 계정을 로그아웃하고 기기 내 검사 기록, Firebase Auth 계정 1개와 관련 문서 8건을 정리했다. 임시 버튼과 검사 코드는 제거했다. 일반 화면에서 반복하려면 위 1~4단계를 진행하되 **명함 저장 직후 로그아웃하지 않고** Expo Go를 최근 앱 목록에서 완전히 닫고 다시 연다. 이메일이나 비밀번호를 다시 입력하지 않아도 저장된 명함이 열려야 한다.

## 실행 환경 선택

**실계정 모드**는 인증 후 명함 조회와 변경에 `accountCard` 함수를 사용한다. 인증 계정과 명함은 별도 서비스에서 생성된다. 저장이 실패하면 재가입하지 말고 같은 계정에서 다시 시도한다. 클라이언트에 직접 쓰기 권한을 부여하지 않는다.

**둘러보기**는 계정이 필요 없다. 샘플 명함·인맥·요청·가격·잔액을 메모리에서만 변경하며 나가면 초기화한다. 실계정 화면에서는 내 명함 및 개인정보 설정을 사용할 수 있다. 인맥과 결제 시뮬레이션은 이 화면으로 가져오지 않는다.

## 일반 개발 환경에서 Expo Go 접속

프로젝트 루트의 PowerShell에서 실행한다. 새로 설치할 때만 `mobile`에서 `npm.cmd ci`를 실행한다.

```powershell
Set-Location mobile
npm.cmd run start:go
```

PC와 휴대폰을 같은 Wi-Fi에 연결한다. 터미널의 새 QR이 가리키는 주소가 `exp://호스트:8081`이면 휴대폰에서 `http://호스트:8081/status`가 열리는지 확인한다. PC의 주소는 네트워크마다 달라질 수 있다. `packager-status:running`이 보이면 새 QR을 스캔하고 Android 또는 iOS 번들이 완료될 때까지 기다린다. Expo Go의 SDK 58 지원 여부도 확인한다.

휴대폰에서 상태 페이지조차 열리지 않으면 게스트 네트워크·기기 간 통신 제한·VPN을 확인한다. 필요할 때만 기존 LAN 서버를 종료하고 `npm.cmd run start:tunnel`로 새 QR을 만든다. 터널은 인터넷에서 접근 가능한 개발 주소를 만들 수 있다. 링크를 공개하지 말고 테스트를 마치면 Ctrl+C로 종료한다. Expo 계정 권한이 필요한 환경도 있다. [Expo 접속 안내](https://docs.expo.dev/get-started/start-developing/)

## 운영 데이터에 접근하지 않는 로컬 검증

[로컬 회귀 검사](QR_EXCHANGE.md#로컬-회귀-검사)에 따라 Auth(9099), Firestore(8080), Functions(5001)를 함께 실행한다. `demo-tagme` 전용 키를 사용한다. 테스트가 끝나면 에뮬레이터와 해당 PowerShell을 종료한다.

## 저장 구조

| 문서 경로 | 저장 내용 | 접근 원칙 |
|---|---|---|
| `users/{uid}` | 이름, 대표 명함 ID, 필수 동의 상태, 2촌 요청 설정, 생성·수정 시간 | 본인 읽기, 서버에서 변경 |
| `users/{uid}/consents/{type}` | 정책 버전 `2026.1`, 항목, 승인 여부, 변경 시간 | 본인 읽기, 서버에서 변경. 다섯 유형별 현재 상태 |
| `publicCards/{primaryCardId}` | 소유 UID, 이름, 소속, 직책, 부서, 선택한 장소 | 이름에 public이 들어가지만 클라이언트 읽기는 본인으로 제한 |
| `privateContacts/{primaryCardId}` | 명함 이메일·전화번호·주소·웹사이트의 AES-256-GCM 암호문 | 직접 읽기·쓰기 금지. 기존 문서는 본인이 저장할 때 전환 |

1. 계정 입력값과 필수 동의를 확인하고 이메일·비밀번호로 인증 계정을 만든다. 비밀번호는 Firestore에 기록하지 않는다.
2. Firebase UID와 무작위 대표 명함 ID를 연결한다. 사용자 1건, 동의 5건, 명함과 연락처 각 1건을 한 Firestore 트랜잭션으로 저장한다. 실패하면 일부 문서만 남기지 않는다.
3. 앱 재시작 시 인증 세션을 복원하고 해당 UID의 문서만 읽는다. 서버 오류를 빈 계정으로 해석하지 않는다. 가입 중 저장 실패 시 다시 시도하거나 같은 계정으로 로그인해 설정을 마친다.
4. 명함 이메일 변경은 로그인 이메일에 영향을 주지 않는다. 장소 저장을 끄면 위치 태그와 좌표를 삭제한다. 로그아웃하면 명함과 편집 상태를 화면에서 제거한다.

[계정 서버 함수](../functions/src/accountCard.ts) · [모바일 호출](../mobile/src/services/accountStore.ts) · [보안 규칙](../firestore.rules) · [에뮬레이터 통합 테스트](../mobile/integration/account.emulator.test.ts)

## 실서비스 연결 순서

1. **환경을 분리한다.** Firebase 콘솔의 대상 프로젝트와 `.firebaserc` 기본 프로젝트를 대조한다. Authentication의 이메일/비밀번호 제공자와 Firestore 기본 데이터베이스를 준비한다. 운영 전에 별도 스테이징에서 먼저 확인한다.
2. **웹 앱 설정을 연결한다.** `mobile/.env.local`에 아래 설정 이름을 사용한다. 기존 설정값을 덮어쓰지 않는다. `EXPO_PUBLIC_` 값은 클라이언트에 포함되므로 서비스 계정, DB 암호, 서명 키를 넣지 않는다. [Expo Firebase 설정](https://docs.expo.dev/guides/using-firebase/)
3. **기존 데이터를 점검한다.** 백업 후 기존 사용자와 명함 소유자, 대표 명함, 동의 유형별 최종 의사를 대조한다. 이전 암호화 연락처는 서버 이전이 필요하다. 누락된 동의를 동의한 상태로 변환하지 않는다. 명함 읽기가 소유자 전용으로 좁아지므로 기존 앱의 타인 조회 경로도 확인한다.
4. **서버 정책과 규칙을 먼저 반영한다.** 스테이징에서 현재 동의만 인정하는 Functions와 대표 명함이 있는 사용자의 즉시 해제를 차단하는 Functions를 먼저 검증한다. QR 발급은 서버 시크릿과 배포된 함수가 필요하다. 새 규칙을 적용한 뒤 실제 앱의 계정 등록과 권한을 확인한다. Admin SDK는 클라이언트 규칙을 우회하므로 서버 검사도 유지한다. [Firestore 보안 규칙](https://firebase.google.com/docs/firestore/security/rules-conditions)
5. **출시를 준비한다.** 약관 전문과 개인정보 처리방침, 보유·파기 및 탈퇴 절차를 확정한다. 현재 약관 설명은 기능 안내용이다. 암호화·접근 기록, 2촌 요청 승인 및 환불, 스토어 결제 검증이 완료되기 전에는 해당 유료 기능을 열지 않는다.

```dotenv
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

아래는 이후 Firestore 규칙을 수정할 때 사용하는 [Firebase CLI 배포 절차](https://firebase.google.com/docs/rules/manage-deploy)다. 대상 프로젝트와 데이터 이전 상태를 확인하고 원격 규칙을 백업한 뒤 에뮬레이터 검증을 통과한 규칙만 배포한다. Functions와 운영 환경 배포는 별도 절차로 진행한다.

```powershell
# 프로젝트 루트
$project = 'tagme-fe380'
npx.cmd firebase-tools@16.0.0 deploy --project $project --only firestore:rules
```

**완료 기준**은 두 계정이 서로의 문서를 직접 읽을 수 없고, 같은 소유자의 명함만 수정·복원되며, 가입 중단 후 재시도해도 기존 명함이 유지되는 것이다. 운영 가입 전에는 실제 기기에서 재설정 메일 수신, 인증 세션 복원, 계정 전환과 QR 발급까지 추가 검증한다.
