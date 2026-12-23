import type { UserCard } from "../types/domain";

type Contact = Pick<UserCard, "name" | "alternateName" | "company" | "department" |
  "title" | "phone" | "email" | "address" | "website">;
export type VCardOptions = Partial<Record<Exclude<keyof Contact, "name">, boolean>>;

function text(value: string): string {
  return value.replace(/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f]/g, " ")
    .replace(/[\\;,]/g, "\\$&")
    .replace(/\r\n|[\r\n\u2028\u2029]/g, "\\n");
}

// Fold after escaping. Count the continuation space and keep each UTF-8
// character together, including supplementary characters in names.
function fold(line: string): string {
  let bytes = 0;
  let result = "";
  for (const char of line) {
    const code = char.codePointAt(0)!;
    const size = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

/** Public contact data only. Never serialize the full card or append a TagMe URL. */
export function buildVCard(card: Contact, options: VCardOptions = {}): string {
  const read = (field: keyof VCardOptions) => options[field] === false ? "" : card[field]?.trim() ?? "";
  const name = text(card.name.trim() || "Contact");
  // TagMe stores a single display name. Preserve its order across locales.
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:;${name};;;`, `FN:${name}`];
  const nickname = read("alternateName");
  const company = read("company");
  const department = read("department");
  const title = read("title");
  const phone = read("phone");
  const email = read("email");
  const website = read("website");
  const address = read("address");

  if (nickname) lines.push("NICKNAME:" + text(nickname));
  if (company || department) lines.push("ORG:" + text(company) + (department ? ";" + text(department) : ""));
  if (title) lines.push("TITLE:" + text(title));
  if (phone && !/[\r\n\u2028\u2029]/.test(phone)) lines.push("TEL;TYPE=CELL:" + text(phone));
  if (email && !/\s/.test(email)) lines.push("EMAIL;TYPE=INTERNET,WORK:" + text(email));
  // A URL is a URI value. Do not insert vCard text escapes in its query string.
  if (/^https?:\/\/[^/@?#]+(?:[/?#].*)?$/i.test(website) && !/[\s\\\u0000-\u001f\u007f-\u009f]/.test(website)) {
    lines.push("URL:" + website);
  }
  if (address) lines.push("ADR;TYPE=WORK:;;" + text(address) + ";;;;");
  lines.push("END:VCARD");
  return lines.map(fold).join("\r\n") + "\r\n";
}
