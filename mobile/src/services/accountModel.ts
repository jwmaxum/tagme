import type { ConsentState, ConsentType, UserCard } from "../types/domain";

// These keys and the version are also enforced in firestore.rules and Functions.
export const POLICY_VERSION = "2026.1";
export const CONSENT_TYPES = [
  "TERMS_OF_SERVICE",
  "PRIVACY_POLICY",
  "NETWORK_SHARING",
  "SECOND_DEGREE_CONTACT_UNLOCK",
  "LOCATION_TAGGING",
] as const;

export class AccountInputError extends Error {}

export function validateConsents(consents: ConsentState): void {
  if (!consents || CONSENT_TYPES.some((key) => typeof consents[key] !== "boolean")
    || !consents.TERMS_OF_SERVICE || !consents.PRIVACY_POLICY || !consents.NETWORK_SHARING) {
    throw new AccountInputError("필수 동의 항목을 모두 확인해 주세요.");
  }
}

type Fields = Record<string, unknown>;

export function readConsents(
  records: Partial<Record<ConsentType, Fields | undefined>>
): ConsentState | null {
  const result = {} as ConsentState;
  for (const type of CONSENT_TYPES) {
    const data = records[type];
    if (data?.consentType !== type || data.policyVersion !== POLICY_VERSION
      || typeof data.accepted !== "boolean") return null;
    result[type] = data.accepted;
  }
  if (!result.TERMS_OF_SERVICE || !result.PRIVACY_POLICY || !result.NETWORK_SHARING) return null;
  return result;
}

function field(value: unknown, label: string, max: number, required = false): string {
  if (value == null && !required) return "";
  if (typeof value !== "string" || (required && !value.trim())) {
    throw new AccountInputError(`${label} 항목을 입력해 주세요.`);
  }
  if (value.trim().length > max || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new AccountInputError(`${label} 항목은 줄바꿈 없이 ${max}자 이내로 입력해 주세요.`);
  }
  return value.trim();
}

export function accountEmail(value: unknown): string {
  const email = field(value, "이메일", 255, true);
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
    throw new AccountInputError("이메일 형식을 확인해 주세요.");
  }
  return email;
}

// Allowlist each document separately. Never spread a UserCard into Firestore.
export function cardDocuments(card: UserCard, locationAllowed: boolean) {
  const website = field(card.website, "웹사이트", 255);
  if (website && !/^https?:\/\/[^\s/@?#]+(?:[/?#][^\s]*)?$/.test(website)) {
    throw new AccountInputError("웹사이트 주소는 https:// 또는 http://로 시작해야 합니다.");
  }
  return {
    metadata: {
      name: field(card.name, "이름", 120, true),
      alternateName: field(card.alternateName, "추가 이름", 120) || null,
      company: field(card.company, "회사·소속", 160),
      title: field(card.title, "직책", 120) || null,
      department: field(card.department, "부서", 120) || null,
      locationTag: locationAllowed ? field(card.locationTag, "위치 태그", 160) || null : null,
    },
    contact: {
      phone: field(card.phone, "전화번호", 64) || null,
      email: accountEmail(card.email),
      website: website || null,
      address: field(card.address, "주소", 500) || null,
    },
  };
}

export function readCard(
  uid: string,
  cardId: string,
  metadata: Fields | undefined,
  contact: Fields | undefined,
  locationAllowed: boolean,
  updatedAtIso: string
): UserCard {
  if (!metadata || metadata.ownerUid !== uid || metadata.isPrimary !== true
    || !contact || contact.ownerUid !== uid || contact.encryptedContact) {
    // Encrypted legacy records need server migration. Never replace them with a blank card.
    throw new Error("저장된 명함을 확인할 수 없습니다.");
  }
  return {
    id: cardId,
    ownerId: uid,
    name: field(metadata.name, "이름", 120, true),
    ...(metadata.alternateName ? { alternateName: field(metadata.alternateName, "추가 이름", 120) } : {}),
    company: field(metadata.company, "회사·소속", 160),
    title: field(metadata.title, "직책", 120) || undefined,
    department: field(metadata.department, "부서", 120) || undefined,
    locationTag: locationAllowed ? field(metadata.locationTag, "위치 태그", 160) || undefined : undefined,
    phone: field(contact.phone, "전화번호", 64),
    email: accountEmail(contact.email),
    website: field(contact.website, "웹사이트", 255) || undefined,
    address: field(contact.address, "주소", 500) || undefined,
    isPrimary: true,
    updatedAtIso,
  };
}
