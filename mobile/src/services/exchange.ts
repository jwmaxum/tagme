export interface ExchangedCard {
  pairId: string;
  cardId: string;
  name: string;
  alternateName?: string | null;
  company: string;
  title: string | null;
  department: string | null;
  email: string;
  phone: string;
  website: string | null;
  address: string | null;
  addedAtMs: number;
  verified: boolean;
  source: "member" | "paper";
}

export type CardOrder = "recent" | "name";

export const paperFields = [
  ["name", "이름", 120], ["alternateName", "추가 이름 (선택)", 120],
  ["phone", "전화번호", 64], ["email", "이메일", 255], ["company", "회사 또는 소속", 160],
  ["department", "부서", 120], ["title", "직책", 120], ["website", "웹사이트", 255], ["address", "주소", 500],
] as const;

export type PaperCard = Record<typeof paperFields[number][0], string>;

// Project only visible, editable fields. Never forward OCR proofs, verification
// flags, image data, UIDs or implicit properties from an untrusted scan.
export function paperCardFrom(input: PaperCard): PaperCard {
  const card = Object.fromEntries(paperFields.map(([field]) => [
    field, typeof input[field] === "string" ? input[field].trim() : "",
  ])) as PaperCard;
  if (/^[^:/\s@?#]+\.[^:/\s@?#]+(?:[/?#]\S*)?$/.test(card.website)) card.website = "https://" + card.website;
  return card;
}

export function paperError(card: PaperCard): string {
  if (!card.name || !(card.phone || card.email)) return "이름과 전화번호 또는 이메일을 입력해 주세요.";
  if (paperFields.some(([field, , limit]) => card[field].length > limit || /[\u0000-\u001f\u007f]/.test(card[field]))
      || (card.phone && card.phone.normalize("NFKC").replace(/[^\d٠-٩۰-۹]/g, "").length < 3)
      || (card.email && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(card.email))
      || (card.website && !/^https?:\/\/[^\s/@?#]+(?:[/?#][^\s]*)?$/.test(card.website))) {
    return "전화번호, 이메일, 웹사이트와 각 항목의 길이를 확인해 주세요.";
  }
  return "";
}

// Only the signed URI issued by the server is valid for live exchanges.
// Never open scanned URLs, decode unsigned preview data, or trust token claims here.
export function exchangeToken(uri: string): string | null {
  if (typeof uri !== "string" || uri.length > 2048 + "tagme://card?t=".length) return null;
  const match = /^tagme:\/\/card\?t=([a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]{43})$/.exec(uri);
  return match?.[1] ?? null;
}

export function orderedCards(cards: readonly ExchangedCard[], order: CardOrder = "recent", search = "", locale = "ko") {
  const fold = (text: string) => text.normalize("NFKC").toLocaleLowerCase(locale)
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "");
  const query = fold(search.trim());
  const visible = cards.filter(card => !query || [card.name, card.alternateName, card.company, card.title, card.department]
    .some(text => text && fold(text).includes(query)));
  const collator = order === "name" ? new Intl.Collator(locale, { sensitivity: "base", numeric: true }) : null;
  return visible.sort((a, b) =>
    (collator?.compare(a.name, b.name) ?? 0)
    || b.addedAtMs - a.addedAtMs
    || a.pairId.localeCompare(b.pairId)
  );
}

export function exchangeError(error: unknown): string {
  switch ((error as { code?: string })?.code) {
    case "functions/invalid-argument":
    case "functions/not-found":
      return "유효하지 않거나 만료된 QR입니다. 새 QR로 다시 시도해 주세요.";
    case "functions/failed-precondition":
      return "두 분 모두 내 명함을 다시 저장하고 상대방의 새 QR을 스캔해 주세요.";
    case "functions/already-exists":
      return "이미 사용한 QR입니다. 새 QR을 발급해 주세요.";
    case "functions/permission-denied":
      return "교환 권한이 없습니다. 동의 항목과 차단 설정을 확인해 주세요.";
    case "functions/unauthenticated":
      return "QR 서비스에서 로그인 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    case "functions/resource-exhausted":
      return "요청이 많습니다. 잠시 후 다시 시도해 주세요.";
    default:
      return "명함 교환 서비스에 연결되지 않았습니다. 잠시 후 다시 시도해 주세요.";
  }
}
