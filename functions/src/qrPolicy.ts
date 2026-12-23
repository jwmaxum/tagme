import { timingSafeEqual } from "node:crypto";
import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { canonicalPairId } from "./auth";
import { CURRENT_POLICY_VERSION, MANDATORY_CONSENTS, QR_TOKEN_TTL_SECONDS } from "./config";
import { signQrToken, verifyQrToken } from "./crypto";

export const documentId = z.string().regex(/^[\w-]{1,128}$/);

// Only a random session ID and times are exposed to anyone who sees the QR.
export const sessionClaims = z.object({
  v: z.literal(1),
  tokenId: z.string().uuid(),
  iat: z.number().int().positive(),
  exp: z.number().int().positive(),
}).strict();

const printClaims = sessionClaims.pick({ tokenId: true }).extend({ v: z.literal(2) }).strict();
export type Claims = z.infer<typeof sessionClaims> | z.infer<typeof printClaims>;

export function verifyCardToken(token: string, secret: string): Claims {
  // The decoded body only selects the verifier. Never use it for a database
  // lookup before authenticating the complete, canonical, size-limited token.
  const body = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString("utf8"));
  if (body?.v !== 2) return sessionClaims.parse(verifyQrToken(token, secret));
  const { tokenId } = printClaims.parse(body);
  const expected = Buffer.from(signQrToken({ v: 2, tokenId }, secret));
  const received = Buffer.from(token);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) throw new Error("Invalid QR");
  return { v: 2, tokenId };
}

export function checkedSession(
  data: DocumentData | undefined,
  claims: Claims,
  scannerUid: string,
  nowMs: number,
  activePrint?: DocumentData
) {
  if (!data || data.revokedAt != null || !documentId.safeParse(data.ownerUid).success ||
      !documentId.safeParse(data.cardId).success || (claims.v === 2
        ? data.format !== "print/v2" || data.consumedBy != null || data.expiresAt != null ||
          activePrint?.tokenId !== claims.tokenId || activePrint.cardId !== data.cardId
        : !["exchange/v1", "share/v1"].includes(data.format) ||
          !(data.expiresAt instanceof Timestamp) || data.expiresAt.toMillis() !== claims.exp * 1000 ||
          claims.exp - claims.iat !== QR_TOKEN_TTL_SECONDS ||
          claims.iat * 1000 > nowMs || claims.exp * 1000 <= nowMs)) {
    throw new HttpsError("invalid-argument", "QR 코드가 유효하지 않거나 만료되었습니다.");
  }
  if (data.ownerUid === scannerUid) {
    throw new HttpsError("failed-precondition", "본인의 명함 QR은 등록할 수 없습니다.");
  }
  if (data.consumedBy != null && data.consumedBy !== scannerUid) {
    throw new HttpsError("already-exists", "이미 사용한 QR입니다. 새 QR을 요청해 주세요.");
  }
  return {
    ownerUid: data.ownerUid as string,
    cardId: data.cardId as string,
    retry: data.consumedBy === scannerUid,
    direct: data.format === "share/v1" || data.format === "print/v2",
  };
}

export function activeMember(
  uid: string,
  profile: DocumentData | undefined,
  consents: Array<DocumentData | undefined>,
  card: DocumentData | undefined,
  contact: DocumentData | undefined
) {
  return profile?.consentsAccepted === true &&
    MANDATORY_CONSENTS.every((type, i) => {
      const decision = consents[i];
      return decision?.consentType === type && decision.accepted === true &&
        decision.policyVersion === CURRENT_POLICY_VERSION;
    }) &&
    card?.ownerUid === uid && card.isPrimary === true &&
    contact?.ownerUid === uid && contact.encryptionVersion === 1 &&
    typeof contact.encryptedContact === "string" &&
    contact.encryptedContact.length > 0;
}

// Never combine a tag with consent given for a different user or primary card.
function samePair(data: DocumentData, a: string, b: string) {
  return data.userAUid === a && data.userBUid === b &&
    Array.isArray(data.participantUids) && data.participantUids.length === 2 &&
    data.participantUids[0] === a && data.participantUids[1] === b;
}

export function nextExchange(
  scannerUid: string,
  scannerCardId: string,
  ownerUid: string,
  ownerCardId: string,
  previous?: DocumentData
) {
  const { userAUid, userBUid } = canonicalPairId(scannerUid, ownerUid);
  const scannerIsA = scannerUid === userAUid;
  const aCardId = scannerIsA ? scannerCardId : ownerCardId;
  const bCardId = scannerIsA ? ownerCardId : scannerCardId;
  if (previous && (!samePair(previous, userAUid, userBUid) ||
      !["PENDING", "MUTUAL"].includes(previous.status) ||
      previous.revokedAt != null ||
      previous.aCardId !== aCardId || previous.bCardId !== bCardId ||
      typeof previous.aTaggedB !== "boolean" || typeof previous.bTaggedA !== "boolean" ||
      (previous.aTaggedB && previous.bTaggedA) !== (previous.status === "MUTUAL"))) {
    throw new HttpsError("permission-denied", "현재 이 명함과 교환할 수 없습니다.");
  }
  const aTaggedB = scannerIsA || previous?.aTaggedB === true;
  const bTaggedA = !scannerIsA || previous?.bTaggedA === true;
  return {
    participantUids: [userAUid, userBUid],
    userAUid, userBUid, aCardId, bCardId, aTaggedB, bTaggedA,
    status: aTaggedB && bTaggedA ? "MUTUAL" : "PENDING",
  };
}

function checkedPeer(uid: string, ownCardId: string, pairId: string, data: DocumentData) {
  if (data.revokedAt != null) return null;
  const isA = data.userAUid === uid;
  const peer = isA ? data.userBUid : data.userAUid;
  const peerCardId = isA ? data.bCardId : data.aCardId;
  if (!documentId.safeParse(peer).success || !documentId.safeParse(peerCardId).success ||
      uid === peer || (isA ? data.aCardId : data.bCardId) !== ownCardId) return null;
  const pair = canonicalPairId(uid, peer);
  if (pairId !== pair.pairId || !samePair(data, pair.userAUid, pair.userBUid)) return null;
  return { uid: peer as string, cardId: peerCardId as string, pairId };
}

export function mutualPeer(uid: string, ownCardId: string, pairId: string, data: DocumentData) {
  if (data.status !== "MUTUAL" || data.aTaggedB !== true || data.bTaggedA !== true ||
      !(data.mutualAt instanceof Timestamp)) return null;
  const peer = checkedPeer(uid, ownCardId, pairId, data);
  return peer && { ...peer, addedAtMs: data.mutualAt.toMillis() };
}

// A legacy tag is a request for a mutual exchange, not permission to read.
// Only an explicit direct grant has a per-recipient server timestamp.
export function bookPeer(uid: string, ownCardId: string, pairId: string, data: DocumentData) {
  const isA = data.userAUid === uid;
  const savedAt = isA ? data.aSavedAt : data.bSavedAt;
  if (data.status === "MUTUAL") {
    const peer = mutualPeer(uid, ownCardId, pairId, data);
    if (peer && savedAt instanceof Timestamp) peer.addedAtMs = Math.min(peer.addedAtMs, savedAt.toMillis());
    return peer;
  }
  if (data.status !== "PENDING" || !(savedAt instanceof Timestamp) ||
      data.aTaggedB !== isA || data.bTaggedA !== !isA || data.mutualAt != null) return null;
  const peer = checkedPeer(uid, ownCardId, pairId, data);
  return peer && { ...peer, addedAtMs: savedAt.toMillis() };
}

export function newestExchangeFirst(
  a: { addedAtMs: number; pairId: string },
  b: { addedAtMs: number; pairId: string }
) {
  return b.addedAtMs - a.addedAtMs || a.pairId.localeCompare(b.pairId);
}
