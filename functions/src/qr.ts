import crypto from "node:crypto";
import { FieldValue, getFirestore, Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { canonicalPairId, requireAuthUid } from "./auth";
import {
  CARD_RUNTIME, MANDATORY_CONSENTS, QR_TOKEN_TTL_SECONDS,
  TAGME_CONTACT_ENCRYPTION_KEY, TAGME_QR_HMAC_SECRET,
} from "./config";
import { readContact } from "./contactVault";
import { signQrToken } from "./crypto";
import { paperCommand, readPaper, savePaper } from "./privateBook";
import { lookupKey, preparePaperLink } from "./paperMatching";
import { contactNetwork } from "./contactRequests";
import {
  activeMember, bookPeer, checkedSession, documentId, newestExchangeFirst, nextExchange, verifyCardToken, type Claims,
} from "./qrPolicy";

const issueQrSchema = z.object({
  cardId: documentId, purpose: z.enum(["share", "print", "revokePrint"]).optional(),
}).strict();
const registerTagSchema = z.object({
  qrToken: z.string().min(10).max(2048),
  scannerCardId: documentId.optional(),
}).strict();

function qrSecret() {
  const secret = TAGME_QR_HMAC_SECRET.value()?.trim();
  if (!secret || secret.length < 32) throw new HttpsError("internal", "QR 서비스를 사용할 수 없습니다.");
  return secret;
}

// All decisions, including block checks and ownership, use the transaction snapshot.
async function member(
  db: Firestore, tx: Transaction, uid: string, cardId: string, viewerUid?: string
) {
  if (!documentId.safeParse(uid).success || !documentId.safeParse(cardId).success) return null;
  const user = db.doc(`users/${uid}`);
  const [profile, card, privateContact, ...rest] = await tx.getAll(
    user, db.doc(`publicCards/${cardId}`), db.doc(`privateContacts/${cardId}`),
    ...MANDATORY_CONSENTS.map(type => user.collection("consents").doc(type)),
    ...(viewerUid ? [user.collection("blocks").doc(viewerUid), db.doc(`users/${viewerUid}/blocks/${uid}`)] : [])
  );
  if (rest.slice(MANDATORY_CONSENTS.length).some(snap => snap.exists)) return null;
  const contact = privateContact.data();
  const metadata = card.data();
  if (profile.get("primaryCardId") !== cardId || !metadata || !contact) return null;
  if (!viewerUid && contact.ownerUid === uid && (!contact.encryptedContact || contact.encryptionVersion !== 1)) {
    throw new HttpsError("failed-precondition", "내 명함을 수정한 뒤 다시 저장하면 QR 교환을 사용할 수 있습니다.");
  }
  if (!activeMember(uid, profile.data(), rest.map(doc => doc.data()), metadata, contact)) return null;
  return { metadata, contact };
}

async function myCard(db: Firestore, tx: Transaction, uid: string, cardId?: string) {
  if (!documentId.safeParse(uid).success) throw new HttpsError("permission-denied", "회원 정보가 올바르지 않습니다.");
  const id = cardId ?? (await tx.get(db.doc(`users/${uid}`))).get("primaryCardId");
  if (typeof id !== "string" || !await member(db, tx, uid, id)) {
    throw new HttpsError("permission-denied", "필수 동의와 본인의 대표 명함을 확인해 주세요.");
  }
  return id;
}

export const issueCardQrToken = onCall(
  { ...CARD_RUNTIME, secrets: [TAGME_QR_HMAC_SECRET] },
  async request => {
    const uid = requireAuthUid(request);
    const parsed = issueQrSchema.safeParse(request.data);
    if (!parsed.success) throw new HttpsError("invalid-argument", "명함 ID를 확인해 주세요.");

    const db = getFirestore();
    const tokenId = crypto.randomUUID();
    const secret = qrSecret();
    return db.runTransaction(async tx => {
      const cardId = await myCard(db, tx, uid, parsed.data.cardId);
      const { purpose } = parsed.data;
      if (purpose === "print" || purpose === "revokePrint") {
        // Reissuing and scanning use the same pointer in their transactions.
        // Only the latest print is active. Past saves remain in the recipient's book.
        const pointer = db.doc(`users/${uid}/qrSettings/print`);
        const previous = (await tx.get(pointer)).get("tokenId");
        if (previous !== undefined) {
          if (!z.string().uuid().safeParse(previous).success) {
            throw new HttpsError("failed-precondition", "인쇄용 QR을 확인할 수 없습니다.");
          }
          const old = await tx.get(db.doc(`qrSessions/${previous}`));
          if (old.exists && (old.get("ownerUid") !== uid || old.get("format") !== "print/v2")) {
            throw new HttpsError("permission-denied", "인쇄용 QR을 확인할 수 없습니다.");
          }
          if (old.exists) tx.update(old.ref, { revokedAt: FieldValue.serverTimestamp() });
        }
        if (purpose === "revokePrint") {
          tx.delete(pointer);
          return { revoked: true };
        }
        const token = signQrToken({ v: 2, tokenId }, secret);
        tx.set(pointer, { tokenId, cardId });
        tx.create(db.doc(`qrSessions/${tokenId}`), {
          format: "print/v2", ownerUid: uid, cardId, createdAt: FieldValue.serverTimestamp(),
        });
        return { tokenId, token, qrUri: `tagme://card?t=${encodeURIComponent(token)}`, expiresAtMs: null };
      }
      const iat = Math.floor(Date.now() / 1000);
      const exp = iat + QR_TOKEN_TTL_SECONDS;
      const token = signQrToken({ v: 1, tokenId, iat, exp }, secret);
      tx.create(db.doc(`qrSessions/${tokenId}`), {
        format: purpose === "share" ? "share/v1" : "exchange/v1",
        ownerUid: uid, cardId,
        createdAt: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromMillis(exp * 1000),
      });
      return { tokenId, token, qrUri: `tagme://card?t=${encodeURIComponent(token)}`, expiresAtMs: exp * 1000 };
    });
  }
);

export const registerMutualCardTag = onCall(
  { ...CARD_RUNTIME, secrets: [TAGME_QR_HMAC_SECRET] },
  async request => {
    const scannerUid = requireAuthUid(request);
    const parsed = registerTagSchema.safeParse(request.data);
    if (!parsed.success) throw new HttpsError("invalid-argument", "QR 태그 요청을 확인해 주세요.");
    const secret = qrSecret();
    let claims: Claims;
    try {
      claims = verifyCardToken(parsed.data.qrToken, secret);
    } catch {
      throw new HttpsError("invalid-argument", "QR 코드가 유효하지 않거나 만료되었습니다.");
    }

    const db = getFirestore();
    const sessionRef = db.doc(`qrSessions/${claims.tokenId}`);
    return db.runTransaction(async tx => {
      const data = (await tx.get(sessionRef)).data();
      const active = claims.v === 2 && data && documentId.safeParse(data.ownerUid).success
        ? (await tx.get(db.doc(`users/${data.ownerUid}/qrSettings/print`))).data() : undefined;
      const { ownerUid, cardId, retry, direct } = checkedSession(data, claims, scannerUid, Date.now(), active);
      const scannerCardId = await myCard(db, tx, scannerUid, parsed.data.scannerCardId);
      if (!await member(db, tx, ownerUid, cardId, scannerUid)) {
        throw new HttpsError("permission-denied", "현재 이 명함과 교환할 수 없습니다.");
      }
      const { pairId } = canonicalPairId(scannerUid, ownerUid);
      const ref = db.doc(`connections/${pairId}`);
      const previous = (await tx.get(ref)).data();
      const next = nextExchange(scannerUid, scannerCardId, ownerUid, cardId, previous);
      const changed = previous?.aTaggedB !== next.aTaggedB || previous?.bTaggedA !== next.bTaggedA;
      const savedAt = next.userAUid === scannerUid ? "aSavedAt" : "bSavedAt";
      const grant = direct && previous?.status !== "MUTUAL" && previous?.[savedAt] == null;
      const paperOnly = next.userAUid === scannerUid ? "aPaperOnly" : "bPaperOnly";
      const upgrade = direct && previous?.[paperOnly] === true;
      if (retry && (changed || grant || upgrade)) {
        throw new HttpsError("failed-precondition", "새 QR을 요청해 주세요.");
      }
      if (!retry && claims.v === 1) {
        tx.update(sessionRef, { consumedBy: scannerUid, consumedAt: FieldValue.serverTimestamp() });
      }
      // Record the first use of this print by each participant, even if
      // they already exchanged cards. Never re-order their address book.
      const scanned = next.userAUid === scannerUid ? "aPrintScannedAt" : "bPrintScannedAt";
      const lastScan = previous?.[scanned];
      const recordPrint = claims.v === 2 && data?.createdAt instanceof Timestamp &&
        (!(lastScan instanceof Timestamp) || data.createdAt.toMillis() > lastScan.toMillis());
      if (changed || grant || recordPrint || upgrade) {
        tx.set(ref, {
          ...next,
          updatedAt: FieldValue.serverTimestamp(),
          ...(!previous ? { createdAt: FieldValue.serverTimestamp() } : {}),
          ...(grant ? { [savedAt]: FieldValue.serverTimestamp() } : {}),
          ...(upgrade ? { [paperOnly]: false } : {}),
          ...(recordPrint ? { [scanned]: FieldValue.serverTimestamp() } : {}),
          ...(next.status === "MUTUAL" && previous?.status !== "MUTUAL" ? { mutualAt: FieldValue.serverTimestamp() } : {}),
        }, { merge: true });
      }
      return { pairId, status: next.status, targetUid: ownerUid, targetCardId: cardId };
    });
  }
);

// Member contacts are resolved live after checking grants, blocks and ownership.
// Paper cards belong only to this authenticated user's encrypted private book.
export const listExchangedCards = onCall(
  { ...CARD_RUNTIME, secrets: [TAGME_CONTACT_ENCRYPTION_KEY] },
  async request => {
    const uid = requireAuthUid(request);
    if (["network", "requestContact", "respondContact", "radar", "playCredit", "billingProfile"].includes(request.data?.action)) {
      return contactNetwork(uid, request.data);
    }
    const db = getFirestore();
    const parsed = paperCommand.safeParse(request.data);
    if (parsed.success) {
      return db.runTransaction(async tx => {
        const ownCardId = await myCard(db, tx, uid);
        const link = await preparePaperLink(db, tx, uid, ownCardId, parsed.data.card, parsed.data.scanProof, member);
        const saved = await savePaper(db, tx, uid, parsed.data);
        link?.(saved.pairId);
        return saved;
      });
    }
    if (!z.object({}).strict().safeParse(request.data).success) {
      throw new HttpsError("invalid-argument", "명함 목록 요청을 확인해 주세요.");
    }
    return db.runTransaction(async tx => {
      const ownCardId = await myCard(db, tx, uid);
      const links = await tx.get(db.collection("connections").where("participantUids", "array-contains", uid));
      const peers = links.docs.flatMap(doc => {
        const edge = doc.data();
        const peer = bookPeer(uid, ownCardId, doc.id, edge);
        return peer ? [{ ...peer, edge }] : [];
      });
      const paper = await tx.get(db.collection(`users/${uid}/contacts`));
      const copies = new Map(paper.docs.map(doc => [doc.id, readPaper(uid, doc.id, doc.data())]));
      const cards = [];
      for (let i = 0; i < peers.length; i += 20) {
        const batch = await Promise.all(peers.slice(i, i + 20).map(async peer => {
          const record = await member(db, tx, peer.uid, peer.cardId, uid);
          if (!record) return null;
          const { name, alternateName, company, title, department } = record.metadata;
          const contact = readContact(record.contact, peer.uid, peer.cardId);
          const side = peer.edge.userAUid === uid ? "a" : "b";
          const copy = copies.get(peer.edge[side + "PaperId"]);
          // Paper-only links expose only the scanner's own saved fields.
          // Updating a paper copy cannot transfer a member's Verified mark.
          const key = copy ? lookupKey(copy) : null;
          const same = !!key && key === lookupKey(contact);
          if (peer.edge[side + "PaperOnly"] === true) {
            if (!copy || !same) return null;
            copies.delete(copy.cardId);
            return { ...copy, source: "member" as const,
              verified: record.metadata.verified === true && copy.name === name };
          }
          if (copy && same) copies.delete(copy.cardId);
          return {
            pairId: peer.pairId, cardId: peer.cardId, addedAtMs: peer.addedAtMs,
            source: "member" as const, verified: record.metadata.verified === true,
            name, alternateName: alternateName ?? null, company: company ?? "", title: title ?? null, department: department ?? null,
            email: contact.email, phone: contact.phone,
            website: contact.website ?? null, address: contact.address ?? null,
          };
        }));
        cards.push(...batch.filter(card => card !== null));
      }
      cards.push(...copies.values());
      return { cards: cards.sort(newestExchangeFirst) };
    }, { readOnly: true });
  }
);
