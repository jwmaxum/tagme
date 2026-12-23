import { type DocumentData, type Firestore, type Transaction } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { canonicalPairId } from "./auth";
import {
  CURRENT_POLICY_VERSION, DEFAULT_REQUEST_CREDITS, MANDATORY_CONSENTS, REQUEST_POLICY,
  MAX_REQUEST_CREDITS, MIN_REQUEST_CREDITS,
} from "./config";
import { activeMember, bookPeer, documentId, mutualPeer, nextExchange } from "./qrPolicy";

const price = z.number().int().min(MIN_REQUEST_CREDITS).max(MAX_REQUEST_CREDITS);
const requestId = z.string().regex(/^[A-Za-z0-9_-]{3,260}$/);
export const requestFields = z.object({
  targetUid: documentId, targetCardId: documentId, requesterCardId: documentId,
});
export const replyFields = z.object({ requestId, decision: z.enum(["APPROVE", "REJECT"]) }).strict();
export const networkCommand = z.discriminatedUnion("action", [
  z.object({ action: z.literal("network") }).strict(),
  requestFields.extend({ action: z.literal("requestContact"), expectedCredits: price,
    acceptedPolicy: z.literal(REQUEST_POLICY) }).strict(),
  replyFields.extend({ action: z.literal("respondContact") }).strict(),
]);

const stored = requestFields.extend({
  requestId, requesterUid: documentId, status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  creditsCharged: price, chargePolicy: z.literal(REQUEST_POLICY).optional(),
});
export function requestRecord(id: string, data?: DocumentData) {
  const parsed = stored.safeParse(data);
  if (!parsed.success || parsed.data.requestId !== id || parsed.data.targetUid === parsed.data.requesterUid) return null;
  return parsed.data;
}

export function requestCost(_legacyPricing?: DocumentData) {
  // Retired admin prices and demo settings cannot override the agreed KRW fee.
  return DEFAULT_REQUEST_CREDITS;
}

export function walletBalance(uid: string, data?: DocumentData) {
  if (!data) return 0;
  if ((data.uid !== undefined && data.uid !== uid) || !Number.isSafeInteger(data.balance) || data.balance < 0) {
    throw new HttpsError("failed-precondition", "크레딧 잔액을 확인해 주세요.");
  }
  return data.balance as number;
}

export function debit(balance: number, cost: number, expected?: number) {
  if (expected !== undefined && expected !== cost) throw new HttpsError("aborted", "요청 비용이 변경되었습니다. 다시 확인해 주세요.");
  if (balance < cost) throw new HttpsError("failed-precondition", "크레딧이 부족합니다.");
  return balance - cost;
}

export const denied = () => new HttpsError("permission-denied", "현재 이 연락처 요청을 처리할 수 없습니다.");

// Use only explicitly allowed fields. Never spread a stored profile, shared
// friend's identity, private contact, message or historical request into the UI.
export function publicSummary(uid: string, cardId: string, card: DocumentData) {
  return {
    uid, cardId, name: card.name as string,
    alternateName: typeof card.alternateName === "string" ? card.alternateName : null,
    company: typeof card.company === "string" ? card.company : "",
    title: typeof card.title === "string" ? card.title : null,
  };
}

const optIn = "SECOND_DEGREE_CONTACT_UNLOCK";
export function receivesRequests(profile: DocumentData, decision?: DocumentData) {
  return profile.allowSecondDegreeUnlock === true && decision?.consentType === optIn &&
    decision.accepted === true && decision.policyVersion === CURRENT_POLICY_VERSION;
}

export function eligiblePair(a: string, aCard: string, b: string, bCard: string, edge?: DocumentData) {
  if (a === b) return false;
  if (!edge) return true;
  // A direct save already made the recipient's card readable to the requester.
  if (edge.status !== "PENDING" || edge.mutualAt != null ||
      bookPeer(a, aCard, canonicalPairId(a, b).pairId, edge)) return false;
  try {
    nextExchange(a, aCard, b, bCard, edge);
    return true;
  } catch {
    return false;
  }
}

type Person = {
  uid: string; cardId: string; accepts: boolean; summary: ReturnType<typeof publicSummary>;
  contact: DocumentData;
};

async function batches<T>(items: T[], visit: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += 12) await Promise.all(items.slice(i, i + 12).map(visit));
}

// Scope every cache to one transaction attempt. Firestore retries must load
// fresh consents, blocks, primary cards and connections before committing.
export class NetworkReader {
  private members = new Map<string, Promise<Person | null>>();
  private blockedPairs = new Map<string, Promise<boolean>>();
  constructor(private db: Firestore, private tx: Transaction) {}

  private async load(uid: string): Promise<Person | null> {
    const user = this.db.doc(`users/${uid}`);
    const [profile, choice, ...required] = await this.tx.getAll(
      user, user.collection("consents").doc(optIn),
      ...MANDATORY_CONSENTS.map(type => user.collection("consents").doc(type))
    );
    const id = documentId.safeParse(profile.get("primaryCardId"));
    if (!id.success) return null;
    const cardId = id.data;
    const [card, secret] = await this.tx.getAll(
      this.db.doc(`publicCards/${cardId}`), this.db.doc(`privateContacts/${cardId}`)
    );
    const fields = card.data();
    const contact = secret.data();
    if (!fields || !contact || typeof fields.name !== "string" || !fields.name ||
        !activeMember(uid, profile.data(), required.map(d => d.data()), fields, contact)) return null;
    return {
      uid, cardId, accepts: receivesRequests(profile.data()!, choice.data()),
      summary: publicSummary(uid, cardId, fields), contact,
    };
  }

  async member(uid: string, cardId?: string) {
    if (!documentId.safeParse(uid).success) return null;
    if (!this.members.has(uid)) this.members.set(uid, this.load(uid));
    const found = await this.members.get(uid);
    return found && (!cardId || found.cardId === cardId) ? found : null;
  }

  blocked(a: string, b: string) {
    const key = JSON.stringify([a, b].sort());
    if (!this.blockedPairs.has(key)) {
      this.blockedPairs.set(key, this.tx.getAll(
        this.db.doc(`users/${a}/blocks/${b}`), this.db.doc(`users/${b}/blocks/${a}`)
      ).then(snapshots => snapshots.some(doc => doc.exists)));
    }
    return this.blockedPairs.get(key)!;
  }

  async edges(person: Person) {
    const docs = await this.tx.get(this.db.collection("connections").where("participantUids", "array-contains", person.uid));
    const all = new Map<string, DocumentData>();
    const mutual = new Map<string, string>();
    for (const doc of docs.docs) {
      const link = doc.data();
      all.set(doc.id, link);
      const peer = mutualPeer(person.uid, person.cardId, doc.id, link);
      if (peer) mutual.set(peer.uid, peer.cardId);
    }
    return { all, mutual };
  }

  async requireBridge(a: Person, b: Person) {
    if (!b.accepts || await this.blocked(a.uid, b.uid)) throw denied();
    const [left, right] = await Promise.all([this.edges(a), this.edges(b)]);
    for (const [uid, id] of left.mutual) {
      if (right.mutual.get(uid) === id && await this.member(uid, id) &&
          !await this.blocked(a.uid, uid) && !await this.blocked(b.uid, uid)) return;
    }
    throw denied();
  }

  async visibleNetwork(viewer: Person) {
    const { all, mutual } = await this.edges(viewer);
    const seconds = new Map<string, Person>();
    await batches([...mutual], async ([uid, id]) => {
      const bridge = await this.member(uid, id);
      if (!bridge || await this.blocked(viewer.uid, uid)) return;
      const neighbors = await this.edges(bridge);
      await batches([...neighbors.mutual], async ([other, otherCard]) => {
        if (other === viewer.uid || mutual.has(other) || seconds.has(other)) return;
        if (await this.blocked(uid, other) || await this.blocked(viewer.uid, other)) return;
        const person = await this.member(other, otherCard);
        if (person) seconds.set(other, person);
      });
    });
    return { all, mutual, seconds };
  }
}
