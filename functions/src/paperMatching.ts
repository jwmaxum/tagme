import { createHmac } from "node:crypto";
import { FieldValue, type Firestore, type Transaction, type DocumentData } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { CURRENT_POLICY_VERSION, TAGME_CONTACT_ENCRYPTION_KEY } from "./config";
import { normalizeNumber, validateScan } from "./deviceCheck";
import { canonicalPairId } from "./auth";
import { readContact } from "./contactVault";
import { documentId, nextExchange } from "./qrPolicy";

type Contact = { email: string; phone: string };
type LoadMember = (db: Firestore, tx: Transaction, uid: string, cardId: string, viewer: string) =>
  Promise<{ metadata: DocumentData; contact: DocumentData } | null>;

// Contact pairs are indexed only after the owner opts in. No individual email,
// phone number or hashed credential is exposed in a profile or connection.
export function lookupKey(card: Contact) {
  const number = normalizeNumber(card.phone);
  if (!card.email || !number) return null;
  const secret = TAGME_CONTACT_ENCRYPTION_KEY.value()?.trim();
  if (!secret || secret.length < 32) throw new HttpsError("internal", "Service unavailable");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["TagMe/paper-match/v1", card.email.trim().toLowerCase(), number])).digest("hex");
}

export function isProvenContact(card: Contact, proof?: string) {
  if (!card.email || !card.phone || !proof) return false;
  try {
    const number = validateScan(proof, card.email, card.phone);
    return !!number && number === normalizeNumber(card.phone);
  } catch {
    // Edited, expired or unrelated scans are ordinary private cards.
    return false;
  }
}

function current(record: DocumentData | undefined, cardId: string) {
  return record?.cardId === cardId && record.accepted === true && record.policyVersion === CURRENT_POLICY_VERSION;
}

export function clearPaperMatch(db: Firestore, tx: Transaction, uid: string, card: Contact) {
  const key = lookupKey(card);
  if (key) tx.delete(db.doc(`paperMatches/${key}/owners/${uid}`));
}

export async function matchPreference(
  db: Firestore, tx: Transaction, uid: string, cardId: string, card: Contact,
  verified: boolean, auth: { email?: string; email_verified?: boolean }, enabled?: boolean,
) {
  const key = lookupKey(card);
  const sameEmail = !!auth.email && auth.email.toLowerCase() === card.email.toLowerCase();
  const eligible = !!key && (verified || (sameEmail && auth.email_verified === true));
  if (enabled === true && !eligible) throw new HttpsError("failed-precondition", "Confirm your card first");
  if (!key) return { enabled: false, eligible: false, hasPhone: false, sameEmail };
  const ref = db.doc(`paperMatches/${key}/owners/${uid}`);
  const previous = current((await tx.get(ref)).data(), cardId);
  if (enabled === true) {
    tx.set(ref, { accepted: true, policyVersion: CURRENT_POLICY_VERSION, cardId, updatedAt: FieldValue.serverTimestamp() });
  } else if (enabled === false) tx.delete(ref);
  return { enabled: enabled ?? previous, eligible, hasPhone: true, sameEmail };
}

// All reads precede the writes in savePaper. A match only establishes a
// relationship; a photo cannot authorize access to the member's live card.
export async function preparePaperLink(
  db: Firestore, tx: Transaction, scanner: string, ownCard: string, card: Contact,
  proof: string | undefined, loadMember: LoadMember,
) {
  if (!isProvenContact(card, proof)) return;
  const key = lookupKey(card);
  if (!key) return;
  const candidates = await tx.get(db.collection(`paperMatches/${key}/owners`).limit(2));
  if (candidates.size !== 1) return;
  const owner = candidates.docs[0];
  const uid = owner.id;
  const id = owner.get("cardId");
  if (uid === scanner || !documentId.safeParse(uid).success || !documentId.safeParse(id).success ||
      !current(owner.data(), id)) return;
  const target = await loadMember(db, tx, uid, id, scanner);
  if (!target || lookupKey(readContact(target.contact, uid, id)) !== key) return;
  const ref = db.doc(`connections/${canonicalPairId(scanner, uid).pairId}`);
  const prior = (await tx.get(ref)).data();
  if (prior?.revokedAt != null) return;
  let next: ReturnType<typeof nextExchange>;
  try { next = nextExchange(scanner, ownCard, uid, id, prior); }
  catch (e) {
    if (e instanceof HttpsError && e.code === "permission-denied") return;
    throw e;
  }
  const side = next.userAUid === scanner ? "a" : "b";
  const saved = side + "SavedAt";
  const alreadyGranted = prior?.status === "MUTUAL" || prior?.[saved] != null;
  return (paperId: string) => {
    const now = FieldValue.serverTimestamp();
    tx.set(ref, {
      ...next, updatedAt: now, [side + "PaperId"]: paperId,
      ...(!prior ? { createdAt: now } : {}),
      ...(!alreadyGranted ? { [saved]: now, [side + "PaperOnly"]: true } : {}),
      ...(next.status === "MUTUAL" && prior?.status !== "MUTUAL" ? { mutualAt: now } : {}),
    }, { merge: true });
  };
}
