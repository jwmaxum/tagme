import type { ConsentState, ConsentType } from "../types/domain";

export interface ScanVerification {
  scanProof?: string;
  devicePhone?: string;
}

export interface Enrollment extends ScanVerification {
  name: string;
  alternateName?: string;
  company: string;
  title?: string;
  department?: string;
  phone?: string;
  website?: string;
  address?: string;
  consents: ConsentState;
}

export const initialConsents: ConsentState = {
  TERMS_OF_SERVICE: false,
  PRIVACY_POLICY: false,
  NETWORK_SHARING: false,
  SECOND_DEGREE_CONTACT_UNLOCK: false,
  LOCATION_TAGGING: false,
};

export const agreements: {
  key: ConsentType;
  label: string;
  required: boolean;
  description: string;
}[] = [
  {
    key: "TERMS_OF_SERVICE", label: "서비스 이용약관", required: true,
    description: "본인의 명함만 등록하고, 교환한 연락처를 상대방의 동의 없이 배포하거나 광고에 사용하지 않습니다.",
  },
  {
    key: "PRIVACY_POLICY", label: "개인정보 수집 및 이용", required: true,
    description: "계정과 명함 관리에 이름, 이메일과 직접 제공한 명함 정보를 사용합니다. 번호 확인을 허용하면 기기 번호를 명함 전화번호와 대조합니다. 비밀번호는 인증 서비스에서 관리합니다.",
  },
  {
    key: "NETWORK_SHARING", label: "인맥 정보 공유", required: true,
    description: "내 QR을 스캔하고 확인한 사람은 내 명함과 연락처를 저장합니다. 상대 명함을 받으려면 나도 스캔해야 합니다. 공통 지인에게 기본 정보가 표시될 수 있으며, 2촌에게 연락처를 공유하려면 별도 승인이 필요합니다.",
  },
  {
    key: "SECOND_DEGREE_CONTACT_UNLOCK", label: "2촌의 연락처 교환 요청 받기", required: false,
    description: "공통 지인이 있는 사람의 연락 요청을 받을 수 있습니다. 설정에서 언제든 끌 수 있습니다.",
  },
  {
    key: "LOCATION_TAGGING", label: "만난 장소 저장", required: false,
    description: "직접 입력한 장소를 명함에 저장합니다. 설정에서 끄면 저장된 장소가 삭제됩니다.",
  },
];

export function canEnroll(choices: ConsentState) {
  return agreements.every(({ key, required }) => !required || choices[key] === true);
}

export function validEmail(value: string) {
  const email = value.trim();
  return email.length <= 255 && !/[\u0000-\u001f\u007f]/.test(value)
    && !email.includes("..") && !email.startsWith(".") && !email.includes(".@")
    && /^[a-zA-Z0-9._%+\-]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/.test(email);
}

export function enrollmentError(
  fields: Omit<Enrollment, "consents">,
  email: string,
  credentials?: { password: string; confirmation: string }
) {
  if (!fields.name.trim()) return "이름을 입력해 주세요.";
  if (!validEmail(email)) return "올바른 이메일 주소를 입력해 주세요.";
  if (credentials) {
    if (!credentials.password.trim()) return "비밀번호를 입력해 주세요.";
    if (credentials.password.length < 8) return "비밀번호를 8자 이상 입력해 주세요.";
    if (credentials.password !== credentials.confirmation) return "비밀번호가 일치하지 않습니다.";
  }
  // Scanned values can bypass TextInput maxLength. Check before creating an Auth user.
  const limits = { name: 120, alternateName: 120, company: 160, title: 120, department: 120,
    phone: 64, website: 255, address: 500 };
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const value = fields[key] ?? "";
    if (value.trim().length > limits[key] || /[\u0000-\u001f\u007f]/.test(value)) {
      return "입력 길이와 줄바꿈을 확인해 주세요.";
    }
  }
  if (fields.website?.trim() && !/^https?:\/\/[^\s/@?#]+(?:[/?#][^\s]*)?$/.test(fields.website.trim())) {
    return "웹사이트 주소는 https:// 또는 http://로 시작해야 합니다.";
  }
  return "";
}

export function loginEmailError(current: string, next: string, password: string) {
  if (!validEmail(next)) return "올바른 이메일 주소를 입력해 주세요.";
  if (current.trim().toLowerCase() === next.trim().toLowerCase()) return "현재 로그인 이메일과 다른 주소를 입력해 주세요.";
  if (!password) return "비밀번호를 입력해 주세요.";
  return "";
}

export function scanFields(scan?: ScanVerification) {
  if (!scan?.scanProof) return {};
  return { scanProof: scan.scanProof, ...(scan.devicePhone && { devicePhone: scan.devicePhone }) };
}

export function scanEmailError(scanned: string, expected: string) {
  return validEmail(scanned) && scanned.trim().toLowerCase() === expected.trim().toLowerCase()
    ? "" : "스캔한 이메일과 일치하지 않습니다. 명함을 다시 스캔해 주세요.";
}

export function accountErrorMessage(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  switch (code) {
    case "auth/invalid-email": return "이메일 주소를 확인해 주세요.";
    case "auth/user-token-expired":
    case "auth/requires-recent-login":
    case "auth/user-mismatch": return "다시 로그인한 후 시도해 주세요.";
    case "functions/aborted": return "같은 이메일로 가입을 진행 중입니다. 잠시 후 로그인하거나 30초 뒤 다시 시도해 주세요.";
    case "functions/already-exists":
    case "auth/email-already-in-use": return "이미 가입한 이메일입니다. 로그인하거나 비밀번호를 재설정해 주세요.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements": return "더 안전한 비밀번호를 입력해 주세요. 영문, 숫자, 특수문자를 함께 사용해 보세요.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential": return "이메일 또는 비밀번호가 맞지 않습니다.";
    case "auth/too-many-requests": return "시도 횟수가 많습니다. 잠시 후 다시 시도해 주세요.";
    case "auth/network-request-failed":
    case "functions/unavailable":
    case "functions/deadline-exceeded":
    case "unavailable":
    case "deadline-exceeded": return "인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
    case "functions/invalid-argument": return "입력한 명함 정보를 확인해 주세요.";
    case "functions/unauthenticated": return "명함 서비스에서 로그인 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    case "functions/permission-denied":
    case "permission-denied": return "명함에 접근할 수 없습니다. 잠시 후 다시 시도하거나 관리자에게 문의해 주세요.";
    default: return "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  }
}
