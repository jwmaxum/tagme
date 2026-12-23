import { randomUUID } from "node:crypto";
import { FieldValue, getFirestore, Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { memberRadar } from "./radar";
import { handleBilling } from "./billing";
import { canonicalPairId, requireAuthUid } from "./auth";
import { CARD_RUNTIME, REQUEST_POLICY, TAGME_CONTACT_ENCRYPTION_KEY } from "./config";
import { readContact, text } from "./contactVault";
import {
  debit, denied, eligiblePair, NetworkReader, networkCommand, replyFields,
  requestCost, requestFields, requestRecord, walletBalance,
} from "./contactNetworkPolicy";
import { bookPeer, documentId, nextExchange } from "./qrPolicy";

type Send = z.infer<typeof requestFields> & { expectedCredits?: number };
type Reply = z.infer<typeof replyFields>;
const invalid = () => new HttpsError("invalid-argument", "연락처 요청 정보를 확인해 주세요.");
const previouslyProcessed = () => new HttpsError("failed-precondition", "이미 처리된 요청입니다.");

async function network(uid: string) {
  const db = getFirestore();
  return db.runTransaction(async tx => {
    const graph = new NetworkReader(db, tx);
    const me = await graph.member(uid);
    if (!me) throw denied();
    const requests = db.collection("contactRequests");
    const [{ all, mutual, seconds }, received, sent, wallet] = await Promise.all([
      graph.visibleNetwork(me),
      tx.get(requests.where("targetUid", "==", uid)),
      tx.get(requests.where("requesterUid", "==", uid)),
      tx.get(db.doc(`wallets/${uid}`)),
    ]);
    const pending = new Set<string>();
    const history = async (docs: typeof received.docs, incoming: boolean) => {
      const rows = [];
      for (const doc of docs) {
        const req = requestRecord(doc.id, doc.data());
        if (!req || (incoming ? req.targetUid : req.requesterUid) !== uid ||
            (incoming ? req.targetCardId : req.requesterCardId) !== me.cardId) continue;
        const peerUid = incoming ? req.requesterUid : req.targetUid;
        const cardId = incoming ? req.requesterCardId : req.targetCardId;
        if (req.status === "PENDING") pending.add(peerUid);
        // An old request never grants a right to discover a disconnected profile.
        if (mutual.get(peerUid) !== cardId && seconds.get(peerUid)?.cardId !== cardId) continue;
        const peer = await graph.member(peerUid, cardId);
        if (!peer || await graph.blocked(uid, peerUid)) continue;
        const requested = doc.get("requestedAt");
        rows.push({
          time: requested instanceof Timestamp ? requested.toMillis() : 0,
          info: { ...peer.summary, requestId: doc.id, status: req.status },
        });
      }
      return rows.sort((a,b) => b.time - a.time || a.info.requestId.localeCompare(b.info.requestId)).map(row => row.info);
    };
    const [incoming, outgoing] = await Promise.all([history(received.docs, true), history(sent.docs, false)]);
    const candidates = [...seconds.values()].filter(other => {
      const edge = all.get(canonicalPairId(uid, other.uid).pairId);
      return other.accepts && !pending.has(other.uid) && eligiblePair(uid, me.cardId, other.uid, other.cardId, edge);
    }).map(other => other.summary).sort((a,b) => a.name.localeCompare(b.name) || a.uid.localeCompare(b.uid));
    return { candidates, incoming, outgoing, balance: walletBalance(uid, wallet.data()), cost: requestCost() };
  }, { readOnly: true });
}

// Each attempt has a distinct immutable ledger key. Only the transaction that
// transitions a legacy pending request may release its old escrow.
function writeCredits(
  db: Firestore, tx: Transaction, uid: string, requestId: string, delta: number,
  balanceAfter: number, targetUid: string
) {
  if (delta === 0) return;
  if (!Number.isSafeInteger(balanceAfter) || balanceAfter < 0) throw invalid();
  const refund = delta > 0;
  // Historical request IDs were reused after rejection. Use an independent
  // refund key for those records rather than overwriting an older refund.
  const key = refund && requestId.includes("__") ? randomUUID() : requestId;
  const ledgerId = (refund ? "refund_" : "req_") + key;
  tx.set(db.doc(`wallets/${uid}`), { uid, balance: balanceAfter, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  tx.create(db.doc(`creditLedger/${ledgerId}`), {
    uid, targetUid, requestId, entryType: refund ? "REFUND" : "CONTACT_REQUEST_FEE",
    idempotencyKey: ledgerId, delta, balanceAfter, createdAt: FieldValue.serverTimestamp(),
  });
}

async function send(uid: string, cmd: Send) {
  const { targetUid, targetCardId, requesterCardId } = cmd;
  if (!documentId.safeParse(uid).success || uid === targetUid) throw invalid();
  const db = getFirestore();
  const { pairId } = canonicalPairId(uid, targetUid);
  const lock = db.doc(`contactRequestPairs/${pairId}`);
  const requestId = randomUUID();
  return db.runTransaction(async tx => {
    const graph = new NetworkReader(db, tx);
    const [me, target] = await Promise.all([graph.member(uid, requesterCardId), graph.member(targetUid, targetCardId)]);
    if (!me || !target) throw denied();
    const [pointer, link, wallet, forward, reverse] = await tx.getAll(
      lock, db.doc(`connections/${pairId}`), db.doc(`wallets/${uid}`),
      db.doc(`contactRequests/${uid}__${targetUid}`), db.doc(`contactRequests/${targetUid}__${uid}`)
    );
    if (!eligiblePair(uid, requesterCardId, targetUid, targetCardId, link.data())) throw denied();
    await graph.requireBridge(me, target);
    const balance = walletBalance(uid, wallet.data());
    const open = [forward, reverse].filter(doc => doc.get("status") === "PENDING");
    if (pointer.exists) {
      const previousId = z.string().uuid().safeParse(pointer.get("requestId"));
      if (!previousId.success) throw denied();
      open.push(await tx.get(db.doc(`contactRequests/${previousId.data}`)));
    }
    for (const doc of open) {
      const req = requestRecord(doc.id, doc.data());
      if (!req || req.status !== "PENDING") throw denied();
      if (req.requesterUid === targetUid && req.targetUid === uid) {
        throw new HttpsError("already-exists", "이미 받은 요청이 있습니다.");
      }
      if (req.requesterUid !== uid || req.targetUid !== targetUid ||
          req.targetCardId !== targetCardId || req.requesterCardId !== requesterCardId) throw denied();
      return {
        requestId: req.requestId, status: req.status, alreadyRequested: true,
        creditsCharged: req.creditsCharged, balanceAfter: balance,
      };
    }
    const cost = requestCost();
    const balanceAfter = debit(balance, cost, cmd.expectedCredits);
    writeCredits(db, tx, uid, requestId, -cost, balanceAfter, targetUid);
    tx.create(lock, { requestId });
    tx.create(db.doc(`contactRequests/${requestId}`), {
      requestId, requesterUid: uid, targetUid, requesterCardId, targetCardId, creditsCharged: cost,
      status: "PENDING", chargePolicy: REQUEST_POLICY, requestedAt: FieldValue.serverTimestamp(), respondedAt: null,
    });
    return { requestId, status: "PENDING" as const, alreadyRequested: false, creditsCharged: cost, balanceAfter };
  });
}

async function respond(uid: string, { requestId, decision }: Reply) {
  const db = getFirestore();
  const ref = db.doc(`contactRequests/${requestId}`);
  return db.runTransaction(async tx => {
    const req = requestRecord(requestId, (await tx.get(ref)).data());
    if (!req || req.targetUid !== uid) throw denied();
    const { requesterUid, requesterCardId, targetCardId, creditsCharged } = req;
    if (req.status !== "PENDING") {
      if ((req.status === "APPROVED") !== (decision === "APPROVE")) throw previouslyProcessed();
      return { requestId, status: req.status };
    }
    const { pairId } = canonicalPairId(requesterUid, uid);
    const link = db.doc(`connections/${pairId}`);
    const lock = db.doc(`contactRequestPairs/${pairId}`);
    const [pointer, connection] = await tx.getAll(lock, link);
    const legacy = requestId === `${requesterUid}__${uid}`;
    if (!legacy && pointer.get("requestId") !== requestId) throw previouslyProcessed();
    const edge = connection.data();
    const alreadySaved = edge && bookPeer(requesterUid, requesterCardId, pairId, edge)?.cardId === targetCardId;
    const finish = (status: "APPROVED" | "REJECTED") => {
      tx.update(ref, {
        status, respondedAt: FieldValue.serverTimestamp(), exchangedContacts: FieldValue.delete(),
        bridgeUids: FieldValue.delete(),
      });
      if (!legacy) tx.delete(lock);
    };
    // Reject remains available to the authenticated target even after a block,
    // withdrawal or lost overlap. Only pre-v3 requests were sold as refundable.
    if (decision === "REJECT" || alreadySaved) {
      const refund = req.chargePolicy === undefined ? creditsCharged : 0;
      if (refund > 0) {
        const wallet = await tx.get(db.doc(`wallets/${requesterUid}`));
        const balance = walletBalance(requesterUid, wallet.data());
        writeCredits(db, tx, requesterUid, requestId, creditsCharged, balance + creditsCharged, uid);
      }
      finish("REJECTED");
      return { requestId, status: "REJECTED" as const, refundedCredits: refund };
    }
    const graph = new NetworkReader(db, tx);
    const [sender, receiver] = await Promise.all([
      graph.member(requesterUid, requesterCardId), graph.member(uid, targetCardId),
    ]);
    if (!sender || !receiver || !eligiblePair(requesterUid, requesterCardId, uid, targetCardId, edge)) throw denied();
    await graph.requireBridge(sender, receiver);
    // Authentication of both ciphertexts must succeed before finalizing payment.
    const exchangedContacts = {
      requester: readContact(sender.contact, requesterUid, requesterCardId),
      target: readContact(receiver.contact, uid, targetCardId),
    };
    const one = nextExchange(requesterUid, requesterCardId, uid, targetCardId, edge);
    const mutual = nextExchange(uid, targetCardId, requesterUid, requesterCardId, one);
    finish("APPROVED");
    tx.set(link, {
      ...mutual, aPaperOnly: false, bPaperOnly: false, viaContactRequestId: requestId, updatedAt: FieldValue.serverTimestamp(),
      ...(!edge ? { createdAt: FieldValue.serverTimestamp() } : {}),
      mutualAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return { requestId, status: "APPROVED" as const, pairId, exchangedContacts };
  });
}

// The network client receives no contacts, even on approval. Its address book
// fetches the new mutual edge through the existing authorization checks.
export async function contactNetwork(uid: string, data: unknown) {
  if (!documentId.safeParse(uid).success) throw invalid();
  const action = (data as {action?: unknown} | null)?.action;
  if (action === "radar") return memberRadar(uid, data);
  if (action === "billingProfile" || action === "playCredit") return handleBilling(uid, data);
  const parsed = networkCommand.safeParse(data);
  if (!parsed.success || !documentId.safeParse(uid).success) throw invalid();
  const command = parsed.data;
  if (command.action === "network") return network(uid);
  const result = command.action === "requestContact" ? await send(uid, command) : await respond(uid, command);
  return { requestId: result.requestId, status: result.status };
}

const legacySend = requestFields.extend({ message: text(280).optional(),
  expectedCredits: z.literal(500), acceptedPolicy: z.literal(REQUEST_POLICY) }).strict();
export const requestSecondDegreeContact = onCall(CARD_RUNTIME, async request => {
  const uid = requireAuthUid(request);
  const parsed = legacySend.safeParse(request.data);
  if (!parsed.success) throw invalid();
  return { ...await send(uid, parsed.data), bridgeUids: [] };
});

export const respondToContactRequest = onCall(
  { ...CARD_RUNTIME, secrets: [TAGME_CONTACT_ENCRYPTION_KEY] },
  async request => {
    const uid = requireAuthUid(request);
    const parsed = replyFields.safeParse(request.data);
    if (!parsed.success) throw invalid();
    return respond(uid, parsed.data);
  }
);
