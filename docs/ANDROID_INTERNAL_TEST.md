# Android 내부 테스트와 2촌 연락처 교환

현재 내부 테스트 절차는 [빌드 3 안내](BUILD_3.md)를 따른다. 아래 빌드 1·2와 종전 테스트는 변경 이력으로 보관한다.

대상은 Firebase 스테이징 `tagme-fe380`의 Android 앱 `tagme.bazier.stage`다. Expo Go에서는 QR과 연락처 저장을 시험할 수 있다. 기기 회선과 명함 번호의 일치 여부는 Google Play 내부 테스트에서 설치한 Android 앱으로 확인한다. [가입·OCR·1촌 저장 안내](SCAN_AND_CONTACTS.md)

## 1. Android 내부 테스트 준비

스테이징 빌드 2는 [기본 카메라용 연락처 QR과 회원 간 명함 등록](CONTACT_QR.md)을 분리한 버전이다. 로컬 빌드 결과는 `mobile/build/internal/TagMe-stage-2.apk`와 `mobile/build/internal/TagMe-stage-2.aab`다. APK 직접 설치로 연락처 QR과 명함 편집을 시험할 수 있다. Google Play를 통한 기기 검증은 별도로 진행한다.

### 이 Windows PC에서 다시 빌드

스테이징 도구와 키는 프로젝트의 Git 제외 폴더 `.android-build`에 있다. 서명키는 최초 생성한 Windows 계정에서만 열 수 있게 설정했다. 키와 암호 파일은 배포하지 않는다. 업로드 키를 잃으면 새 키를 등록하는 별도 절차가 필요하다. [Google Play 앱 서명 안내](https://developer.android.com/studio/publish/app-signing)

앱 설정 또는 네이티브 모듈이 바뀌면 먼저 `npm.cmd --prefix mobile run build:android:staging -- prebuild`로 Android 폴더를 다시 생성한다. 생성된 폴더 안의 수동 변경 사항은 보존되지 않는다. PowerShell에서 프로젝트 루트를 열고 Play에 업로드한 마지막 버전 코드보다 큰 값을 지정한다.

```powershell
./mobile/scripts/build-android-windows.ps1 -VersionCode 3
```

이 명령은 로컬 서명만 수행한다. `mobile/build/internal`에서 APK와 AAB를 구분한다. Play에는 AAB를 업로드한다. 업로드 인증서와 Play 앱 서명 인증서가 다르면 직접 설치한 APK를 제거한 다음 Play 설치본으로 바꿔야 한다. 제거 전에 동기화 여부와 로그인 수단을 확인한다.

### 새 개발 환경 준비

1. Windows에서 JDK 21과 Android SDK를 준비한다. React Native와 Expo의 Kotlin 도구가 JDK 17도 찾을 수 있도록 Gradle 도구 체인에 등록한다. [Android SDK 약관](https://developer.android.com/studio/terms)을 검토한 뒤 [SDK Manager](https://developer.android.com/tools/sdkmanager)로 Android 37 플랫폼, Build Tools 37.0.0, Platform Tools, NDK 27.1.12297006, CMake 3.22.1을 설치한다. `JAVA_HOME`과 `ANDROID_HOME`을 해당 설치 폴더로 지정한다.
2. [스테이징 설정](AUTH_FIRESTORE.md)에 따라 `mobile/.env.staging.local`을 준비하고 루트의 `google-services.json`이 스테이징 앱과 일치하는지 확인한다. `mobile`에서 `npm.cmd ci` 다음에 `npm.cmd run build:android:staging -- prebuild`를 실행한다. Expo 네이티브 프로젝트에 변경이 있을 때 다시 실행한다.
3. 기존 Play 앱의 경우 등록된 업로드 인증서와 일치하는 키를 사용한다. 서명용 프로세스에만 `TAGME_ANDROID_STORE`(키 파일 절대 경로), `TAGME_ANDROID_ALIAS`, `TAGME_ANDROID_PASSWORD`(저장소와 키의 공통 암호)를 제공한다. 키 파일은 소스 밖에 보관하고 암호는 비밀 저장소에서 주입한다. 채팅, 명령행 인수, Expo 공개 설정이나 Git에 넣지 않는다. `TAGME_BUILD_NUMBER`는 Play에 올린 마지막 버전 코드보다 큰 정수로 정한다.
4. `npm.cmd run build:android:staging`은 ARM64 릴리스 빌드를 실행하고 APK와 AAB를 개별 서명·검증한다. 출력 경로는 `mobile/build/internal/TagMe-stage-<버전 코드>.apk`와 같은 이름의 `.aab`이다. 스토어로 자동 업로드하지 않는다. `-- bundle-js` 옵션은 Hermes 번들만 검사한다.
5. [Play Integrity 설정](https://developer.android.com/google/play/integrity/setup)에서 앱을 스테이징 Cloud 프로젝트와 연결한다. 서명된 AAB를 Play Console의 [내부 테스트](https://support.google.com/googleplay/android-developer/answer/9845334?hl=ko)에 등록하고, 테스터로 참여한 계정의 Play 스토어에서 설치한다. 개발 APK를 직접 설치한 결과로 Play 판정 성공을 추정하지 않는다.

## 2. SMS 없이 Verified 확인

번호를 제공하는 Android 기본 회선이 필요하다. 듀얼 SIM은 기본 회선을 먼저 확인한다. 스캔한 명함의 번호와 자동으로 읽은 번호는 국가 코드를 포함해 정규화한다. [Android 회선 정보](https://developer.android.com/reference/android/telephony/SubscriptionManager#getPhoneNumber(int))는 통신사나 기기에 따라 비어 있거나 정확하지 않을 수 있다. 배지는 명함과 기기에서 읽은 번호의 일치만 나타낸다.

| 시나리오 | 기대 결과 |
| --- | --- |
| 본인 명함 스캔, 기본 회선 번호 일치, 번호 권한 허용, 정상 Play 판정 | 저장 후 내 명함 및 재로그인 화면에서 Verified 표시 |
| 서로 다른 회선의 두 번째 기기에서 번호가 다른 명함을 새 테스트 계정으로 스캔 | 저장 가능, 배지 없음 |
| 권한 거부, 회선 번호 없음, 무결성 판정 실패, 직접 입력 가입 | 배지 없음 |
| 확인된 명함의 번호 변경 후 재조회 | 기존 배지 해제, 다시 스캔해야 확인 가능 |

서버는 30분 내의 OCR 증명과 명함 이메일·번호, 해당 요청에 묶인 [Play Integrity 판정](https://developer.android.com/google/play/integrity/verdicts)의 패키지·시각·앱·기기 상태를 확인한다. Google의 앱·기기 판정 자체는 전화번호 증명이 아니다. 시험 기록에는 회선 번호, 토큰, 명함 원본을 남기지 않는다.

## 3. 휴대폰 두 대에서 이미지와 주소록 확인

빌드 2부터 [연락처 QR과 회원 연결을 별도로 검증](CONTACT_QR.md)한다. 먼저 저장한 명함 이미지를 상대 기기의 기본 카메라로 스캔하고 주소록 저장을 확인한다. 그 다음 앱의 **회원 QR 보기 → 회원 QR 스캔 → 1촌에 저장**으로 등록한다. 일반 연락처 QR은 서버에 발급 이력이나 스캔 기록이 생기지 않는다.

### 빌드 1의 이전 인쇄용 QR 호환성 검사

1. A와 B는 서로 다른 회원으로 로그인한다. 각자 **내 명함 이미지 → 인쇄용 QR 발급 → 이전 QR 중지 후 발급 → 사진에 명함 저장**을 누른다. 이미 사용 중인 인쇄용 QR은 재발급 시 무효가 되므로 테스트 계정으로 진행한다.
2. A가 사진 앱에서 저장한 명함을 열고 B가 **QR 스캔 → 1촌에 저장**을 누른다. B의 사진을 A가 같은 방법으로 스캔해 저장한다.
3. 두 기기에서 **나의 1촌 → 최근 추가순**을 확인한다. 새 관계는 상단에 한 번만 보여야 한다. 이미 저장한 상대라면 재스캔해도 처음 저장한 날짜와 순서를 유지한다.
4. 각각 **상대 이름 → 기기 연락처에도 저장**을 누른다. 먼저 취소하고 기기 연락처 앱의 변화가 없는지 확인한다. 다시 열어 OS에서 저장하고, 연락처 앱 검색으로 이름과 번호를 확인한다.
5. 서버에서 `connections`의 `aPrintScannedAt`, `bPrintScannedAt`과 `MUTUAL`을 확인한다. 서버에 남은 양방향 등록 기록만으로 카메라 사용이나 사진·주소록 저장 성공을 판정할 수 없다.

## 4. 공통 1촌을 통한 2촌 요청

[후보](auth/tagme-network-candidate-375.png) · [동의와 요청](auth/tagme-network-send-375.png) · [받은 요청](auth/tagme-network-inbox-375.png) · [수락 결과](auth/tagme-network-accept-375.png) · [최근 추가순](auth/tagme-network-book-375.png)

- A와 B, B와 C가 각각 상호 1촌인 상태에서 A와 C는 직접 연결되지 않은 회원이어야 한다. 제삼자 명함을 개인 주소록에 넣는 것만으로는 2촌 조회 권한이 생기지 않는다.
- C가 **개인정보 설정 → 2촌의 연락처 교환 요청 받기**를 허용한다. A가 **2촌 연락처 교환 → 2촌 찾기**에서 C를 선택하고 연락처 공유와 비용을 확인한 후 보낸다. 요청 화면에는 이름과 소속 등 요약만 표시한다.
- C가 **받은 요청**을 열고 **승인하고 연락처 교환**을 선택해 동의하면 두 사람 모두 1촌이 된다. A는 새로고침하여 확인한다. 빌드 3의 요청 비용 500P는 요청 시 차감되며 거절과 미응답에도 반환하지 않는다.
- 서버는 공통 1촌과 동의, 차단 상태, 대표 명함을 재검사한다. `contactRequestPairs`로 회원 쌍당 진행 중인 요청을 하나로 제한한다. 요청·지갑·원장 갱신 또는 승인·관계 갱신은 각각 Firestore 트랜잭션에서 처리한다.

## 이전 빌드 검증 이력

- Firebase 스테이징에 임시 계정 세 개를 만들어 인쇄용 QR PNG를 메모리에서 생성·판독했다. A와 B, B와 C 양방향 저장, 최근 추가순, A와 C 사이의 요청 전 연락처 비공개, 잔액 부족, 동시 중복 요청, 거절 환불, 재요청 수락과 양측 연락처 열람을 확인했다. 테스트 지갑의 기존 설정 비용은 100C였다. 임시 계정 세 개와 문서 42개를 정리했다.
- 로컬 Firebase 에뮬레이터와 모바일 너비의 브라우저 두 세션에서 요청과 수락, 양쪽 1촌 화면을 확인했다. 서버의 번호 판정 단위 테스트는 Google 응답을 모의 처리했다.

## 2026-12-20 스테이징 빌드 2

| 확인 항목 | 결과 |
| --- | --- |
| 패키지 및 대상 | `tagme.bazier.stage`, 1.0.0 (2), ARM64, 최소 API 24, 대상 API 36 |
| 설치용 APK | [TagMe-stage-2.apk](../mobile/build/internal/TagMe-stage-2.apk) · 40,932,838바이트 |
| Google Play 업로드용 AAB | [TagMe-stage-2.aab](../mobile/build/internal/TagMe-stage-2.aab) · 27,134,734바이트 |
| 무결성 | [SHA-256 목록](../mobile/build/internal/SHA256SUMS-2.txt) · APK v2·v3 서명과 AAB 서명 검증, 기존 스테이징 업로드 인증서 일치 |
| 패키지 검사 | bundletool 검증, 16KB 정렬, ARM64 라이브러리 21개 일치, 두 번들의 vCard 3.0과 스테이징 프로젝트, SMS 권한 제외 확인 |
| 앱 검증 | 타입 검사, 모바일 테스트 49건, Firebase 에뮬레이터 회원 연결 통합 테스트, 웹 명함 사진 인식 및 QR 합성 검증 통과 |

[가상 명함 예시](auth/tagme-vcard-final.png)는 실기기 2대의 기본 카메라에서 연락처 추가 화면이 열렸다. 빌드 2를 설치한 후의 사진 저장, 실제 주소록 저장, 두 계정의 양방향 회원 등록은 추후 확인한다.

## 2026-12-19 스테이징 빌드 1

| 확인 항목 | 결과 |
| --- | --- |
| 패키지 및 대상 | `tagme.bazier.stage`, 1.0.0 (1), ARM64, 최소 API 24, 대상 API 36 |
| 설치용 APK | [TagMe-stage-1.apk](../mobile/build/internal/TagMe-stage-1.apk) · 40,887,782바이트 |
| Google Play 업로드용 AAB | [TagMe-stage-1.aab](../mobile/build/internal/TagMe-stage-1.aab) · 27,112,221바이트 |
| 무결성 | [SHA-256 목록](../mobile/build/internal/SHA256SUMS.txt) · APK v2·v3, AAB JAR 서명, 두 파일과 로컬 업로드 인증서 일치 |
| 파일 형식 | Google bundletool 1.18.3 검증 통과. APK ZIP 정렬과 AAB 16KB 설정, 양쪽의 ARM64 라이브러리 21개 일치 및 ELF LOAD 구간 63개 정렬 확인 |
| 실제 패키지 검사 | 기기 회선·Play Integrity·카메라·미디어·주소록 모듈을 두 파일의 DEX에서 확인. `READ_PHONE_NUMBERS` 포함, SMS·오버레이 권한 제외, 앱 백업 비활성화 |
| 테스트 | 앱과 서버 타입 검사 통과. 모바일 37건, 서버 30건 통과. 양쪽 Hermes 번들의 스테이징 프로젝트 확인 |

출력 파일 링크는 이 PC의 로컬 빌드용이다. APK 파일의 SHA-256은 `ECD523E90EC3FC9C06DA27939F5E0F27B56DCA2717AFD6D8FB03C9FE65A1CCAD`이다. 설치 전 확인하고, 키 및 암호 파일은 배포하지 않는다. 이 빌드는 로컬 스테이징 인증서로 서명했다. Android SDK 설치 시 [SDK 라이선스](https://developer.android.com/studio/terms)를 적용했다. CMake가 자동 생성한 경로가 Windows Ninja 제한을 넘어, 스테이징 Gradle 설정에서 객체 파일 경로를 240자로 제한했다.

Google Play 개발자 계정 등록과 신원 확인, 내부 테스트 앱 등록과 Play Integrity 프로젝트 연결을 완료한 뒤 최신 빌드의 AAB로 테스트한다. 직접 설치한 APK로 기기 회선 일치와 정식 Play 판정이 함께 성공했다고 결론 내리지 않는다. [Play Console 계정 준비](https://support.google.com/googleplay/android-developer/answer/6112435?hl=ko)
