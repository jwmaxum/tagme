import { createHmac } from "node:crypto";
import { FieldValue, Timestamp, type DocumentData, type Firestore, type Transaction } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { TAGME_CONTACT_ENCRYPTION_KEY } from "./config";
import { contactInput, text } from "./contactVault";
import { decryptContactPayload, encryptContactPayload } from "./crypto";
import { normalizeNumber } from "./deviceCheck";

const optional = (size: number) => text(size).nullish().transform(value => value || null);
function digits(value: string) {
  return value.normalize("NFKC")
    .replace(/[٠-٩]/g, ch => String(ch.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, ch => String(ch.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, "");
}

// No membership identifiers or verification flags are accepted from the caller.
const paperCard = z.object({
  name: text(120).refine(Boolean),
  alternateName: optional(120),
  company: optional(160).transform(value => value ?? ""),
  title: optional(120),
  department: optional(120),
  phone: optional(64).transform(value => value ?? "").refine(value => !value || digits(value).length >= 3),
  email: optional(255).transform(value => value ?? "").refine(value => !value || contactInput.shape.email.safeParse(value).success),
  website: optional(255).pipe(contactInput.shape.website),
  address: optional(500),
}).strict().refine(card => !!(card.phone || card.email));
type PaperCard = z.infer<typeof paperCard>;
export const paperCommand = z.object({
  action: z.literal("savePaper"),
  card: paperCard,
  scanProof: z.string().min(1).max(1400).optional(),
  overwrite: z.boolean().optional(),
}).strict();

function key() {
  const secret = TAGME_CONTACT_ENCRYPTION_KEY.value()?.trim();
  if (!secret || secret.length < 32) throw new HttpsError("internal", "연락처 저장 서비스를 사용할 수 없습니다.");
  return secret;
}

function context(uid: string, id: string) {
  return JSON.stringify(["TagMe/paper", 1, uid, id]);
}

const invalid = () => new HttpsError("failed-precondition", "저장된 명함을 확인할 수 없습니다.");
const paperId = /^paper_[A-Za-z0-9]{20}$/;

// Scoped blind indexes let two simultaneous saves contend on the same
// document without storing a searchable phone number, email or member UID.
export function contactKeys(uid: string, card: PaperCard): string[] {
  const fingerprint = (field: string, value: string) => createHmac("sha256", key())
    .update(JSON.stringify(["TagMe/paper/index", 1, uid, field, value])).digest("hex");
  // Retain the historical digit key and its equivalent Korean E.164/local
  // representation. A camera scan and manual correction should share a lock.
  const raw = digits(card.phone);
  const canonical = raw && normalizeNumber((raw.startsWith("82") ? "+" : "") + raw);
  const phones = canonical && canonical.startsWith("+82")
    ? [canonical.slice(1), "0" + canonical.slice(3)] : raw ? [raw] : [];
  return [
    ...[...new Set(phones)].map(value => fingerprint("phone", value)),
    ...(card.email ? [fingerprint("email", card.email.toLowerCase())] : []),
  ];
}

export function sealPaper(uid: string, id: string, card: PaperCard) {
  return {
    ownerUid: uid, encryptionVersion: 1,
    encryptedContact: encryptContactPayload(paperCard.parse(card), key(), context(uid, id)),
  };
}

export function readPaper(uid: string, id: string, record?: DocumentData) {
  if (!paperId.test(id) || record?.ownerUid !== uid || record.encryptionVersion !== 1 ||
      !(record.addedAt instanceof Timestamp) || typeof record.encryptedContact !== "string") throw invalid();
  try {
    const card = paperCard.parse(decryptContactPayload(record.encryptedContact, key(), context(uid, id)));
    return {
      ...card, pairId: id, cardId: id, verified: false, source: "paper" as const,
      addedAtMs: record.addedAt.toMillis(),
    };
  } catch {
    throw invalid();
  }
}

export async function savePaper(
  db: Firestore, tx: Transaction, uid: string, cmd: z.infer<typeof paperCommand>
) {
  const user = db.doc(`users/${uid}`);
  const contacts = user.collection("contacts");
  const keys = user.collection("contactKeys");
  const current = contactKeys(uid, cmd.card);
  const matches = await tx.getAll(...current.map(hash => keys.doc(hash)));
  const ids = new Set<string>();
  for (const doc of matches) {
    if (!doc.exists) continue;
    const id = doc.get("cardId");
    if (typeof id !== "string" || !paperId.test(id)) throw invalid();
    ids.add(id);
  }
  // A conflicting phone and email must never merge two different people.
  if (ids.size > 1) throw new HttpsError("failed-precondition", "전화번호와 이메일이 각각 다른 명함에 등록되어 있습니다.");
  const [id] = ids;
  const ref = id ? contacts.doc(id) : contacts.doc("paper_" + contacts.doc().id);
  let addedAt: FieldValue | Timestamp = FieldValue.serverTimestamp();
  if (id) {
    if (!cmd.overwrite) throw new HttpsError("already-exists", "이미 저장한 명함입니다.");
    const old = (await tx.get(ref)).data();
    if (!old) throw invalid();
    const previous = readPaper(uid, id, old);
    const prior = contactKeys(uid, previous);
    if (!current.some(hash => prior.includes(hash))) throw invalid();
    const stale = prior.filter(hash => !current.includes(hash));
    if (stale.length) {
      const obsolete = await tx.getAll(...stale.map(hash => keys.doc(hash)));
      if (obsolete.some(doc => doc.exists && doc.get("cardId") !== id)) throw invalid();
      for (const doc of obsolete) if (doc.exists) tx.delete(doc.ref);
    }
    addedAt = old.addedAt;
  }
  for (const hash of current) tx.set(keys.doc(hash), { cardId: ref.id });
  tx.set(ref, { ...sealPaper(uid, ref.id, cmd.card), addedAt, updatedAt: FieldValue.serverTimestamp() });
  return { pairId: ref.id, status: "SAVED" as const };
}
