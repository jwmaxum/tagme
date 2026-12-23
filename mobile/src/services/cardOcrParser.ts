import type { OcrParsedCard } from "../types/domain";

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]{1,128}@[a-zA-Z0-9.-]{1,253}\.[a-zA-Z]{2,63}/g;
// Consume the entire hostname before a path. A dot, @ or slash cannot start
// a second match midway through an email, unsupported scheme or host.
const URL_REGEX = /(^|[\s|•·,;（(<：:])((?:https?:\/\/)?(?:[a-z0-9-]{1,63}\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})(?::\d{1,5})?(?:[/?#][^\s|•·<>]*)?)(?=$|[\s|•·,;）)>。]|\.(?:\s|$))/gi;
const PHONE_REGEX = /(?:\+82[\s.-]?(?:\(0\)[\s.-]?)?|0)(?:10|11|16|17|18|19|2|3[1-3]|4[1-4]|5[1-5]|6[1-4]|70)[\s.-]?\d{3,4}[\s.-]?\d{4}/g;
const CONTACT_LABEL = /(?:^|\s)(?:E-?mail|Mail|Mobile|Tel|Phone|Fax|Website|Web|URL|[EMTW]|전화|휴대폰|이메일|홈페이지)\s*[.:：]?\s*(?=\u0001)/gi;
const ADDRESS_LABEL = /^(?:Address\b|Addr\b|주소|所在地|地址|住所|Alamat\b|Dirección\b|Adresse\b|العنوان)\s*[:：.]?\s*/i;

const COMPANY_HINT_REGEX =
  /(주식회사|\(주\)|㈜|유한회사|\(유\)|株式会社|有限公司|\b(?:Inc|Corp|Ltd|LLC|Labs?|Ventures?|Studio|AI|Tech|Technologies|Group|Holdings|Partners)\b|벤처스|테크|랩스|코리아|솔루션|소프트|컴퍼니|브릿지)/i;

const TITLE_HINT_REGEX =
  /(대표이사|대표|이사|상무|전무|부사장|사장|팀장|실장|본부장|부장|차장|과장|대리|매니저|책임|선임|수석|연구원|심사역|파트너|CEO|CTO|CPO|CFO|COO|VP|Director|Lead|Manager|Engineer|Designer|Principal|Founder|Co-Founder|Head of)/i;

const DEPARTMENT_HINT_REGEX =
  /(팀|본부|실|부서|그룹|센터|Division|Dept\.?|Department|Team|Unit|Lab)/i;

const ADDRESS_HINT_REGEX =
  /(서울|부산|인천|대구|대전|광주|울산|세종|경기|성남|판교|강남|서초|여의도|테헤란로|대로|로\s?\d|길\s?\d|구\s|동\s|빌딩|타워|층|Floor|Street|St\.|Ave\.|Seoul|Korea)/i;

const KOREAN_NAME_REGEX = /^(?:[가-힣]{2,4}|[\u3400-\u9fff々]{1,4}\s?[\u3400-\u9fff々]{1,4})$/;
const ENGLISH_NAME_REGEX = /^[A-Z][a-z]+(?:\s[A-Z][a-z]+){1,2}$/;

export function normalizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");

  if (digits.startsWith("82") && digits.length >= 11) {
    const local = "0" + digits.slice(2).replace(/^0/, "");
    return formatKoreanDigits(local);
  }
  return formatKoreanDigits(digits);
}

function formatKoreanDigits(digits: string): string {
  if (digits.length === 11 && digits.startsWith("01")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10 && digits.startsWith("02")) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 9 && digits.startsWith("02")) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
  }
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return digits;
}

/**
 * Extract editable suggestions from recognized lines, leaving ambiguous fields for review.
 */
export function parseBusinessCardText(rawText: string): OcrParsedCard {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  let email = "";
  let website = "";
  let phone = "";
  let company = "";
  let title = "";
  let department = "";
  let name = "";
  let address = "";

  const remainingLines: string[] = [];

  for (const raw of lines) {
    // OCR often combines several columns on the same line. Remove only the
    // matched value and its own label, leaving e.g. the street address intact.
    const line = raw.replace(/(^|[\s|•·])W\.(?=www\.|https?:\/\/)/gi, "$1")
      .replace(URL_REGEX, (_, prefix: string, match: string) => {
      const url = match.replace(/[.,;。)）]+$/, "").replace(/^https?:/i, s => s.toLowerCase());
      if (!website) website = /^https?:/.test(url) ? url : "https://" + url;
      return prefix + "\u0001";
    }).replace(EMAIL_REGEX, match => {
      if (!email) email = match.toLowerCase();
      return "\u0001";
    }).replace(PHONE_REGEX, match => {
      const normalized = normalizePhoneNumber(match);
      if (!phone || (normalized.startsWith("010") && !phone.startsWith("010"))) phone = normalized;
      return "\u0001";
    }).replace(CONTACT_LABEL, " ").replace(/\u0001/g, " ")
      .replace(/^[\s|•·,;:：]+|[\s|•·,;:：]+$/g, "").replace(/\s+/g, " ");
    if (!line || /[a-z]+:\/\//i.test(line)) continue;
    if (!address && (ADDRESS_LABEL.test(line) || (ADDRESS_HINT_REGEX.test(line) && line.length >= 8))) {
      address = line.replace(ADDRESS_LABEL, "").trim();
      continue;
    }

    remainingLines.push(line);
  }

  // 5. Company, Name, Title, Department from remaining lines
  for (const line of remainingLines) {
    if (!company && COMPANY_HINT_REGEX.test(line)) {
      company = line;
      continue;
    }

    // Split patterns like "김서연 | Product Lead" or "김서연 / 프로덕트팀 팀장"
    const segments = line.split(/[|/·•]/).map((s) => s.trim()).filter(Boolean);
    if (segments.length >= 2) {
      for (const seg of segments) {
        if (!name && (KOREAN_NAME_REGEX.test(seg) || ENGLISH_NAME_REGEX.test(seg))) {
          name = seg;
        } else if (!title && TITLE_HINT_REGEX.test(seg)) {
          title = seg;
        } else if (!department && DEPARTMENT_HINT_REGEX.test(seg)) {
          department = seg;
        } else if (!company) {
          company = seg;
        }
      }
      continue;
    }

    // Inline Korean "홍길동 대표이사" or "홍길동 팀장"
    const inlineKorean = line.match(/^([가-힣]{2,4})\s+(.+)$/);
    if (inlineKorean && TITLE_HINT_REGEX.test(inlineKorean[2])) {
      if (!name) name = inlineKorean[1];
      if (!title) title = inlineKorean[2];
      continue;
    }

    if (!name && (KOREAN_NAME_REGEX.test(line) || ENGLISH_NAME_REGEX.test(line))) {
      name = line;
      continue;
    }

    if (!title && TITLE_HINT_REGEX.test(line)) {
      title = line;
      continue;
    }

    if (!department && DEPARTMENT_HINT_REGEX.test(line)) {
      department = line;
      continue;
    }
  }

  // Fallback for company if still empty
  if (!company) {
    const candidate = remainingLines.find(
      (l) => l !== name && l !== title && l !== department
    );
    if (candidate) {
      company = candidate;
    }
  }

  const filledFields = [name, company, phone, email].filter(Boolean).length;
  const confidence = Number((filledFields / 4).toFixed(2));

  return {
    name,
    title,
    department,
    company,
    phone,
    email,
    website,
    address,
    rawText,
    confidence,
  };
}
