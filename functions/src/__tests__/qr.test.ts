import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { CURRENT_POLICY_VERSION, MANDATORY_CONSENTS, QR_TOKEN_TTL_SECONDS } from "../config";
import { signQrToken, verifyQrToken } from "../crypto";
import {
  activeMember, bookPeer, checkedSession, documentId, mutualPeer, newestExchangeFirst, nextExchange, sessionClaims,
  verifyCardToken,
} from "../qrPolicy";

const now = 1_800_000_000;
const claims = { v: 1 as const, tokenId: randomUUID(), iat: now, exp: now + QR_TOKEN_TTL_SECONDS };
const session = {
  format: "exchange/v1", ownerUid: "alice", cardId: "a1", expiresAt: Timestamp.fromMillis(claims.exp * 1000),
};

test("QR payload references only a short-lived session and rejects old identity-bearing claims", () => {
  const secret = randomBytes(32).toString("hex");
  const signed = signQrToken(claims, secret);
  assert.deepEqual(sessionClaims.parse(verifyQrToken(signed, secret, now)), claims);
  assert.equal(QR_TOKEN_TTL_SECONDS, 600);
  assert.throws(() => verifyQrToken(signed, secret, claims.exp));
  assert.throws(() => sessionClaims.parse({ ...claims, cardId: "a1", ownerUid: "alice" }));
  assert.throws(() => sessionClaims.parse({ ...claims, tokenId: "x/y" }));
  assert.throws(() => documentId.parse("x/y"));
});

test("single-use sessions reject expired, revoked, self, removed, and different-scanner attempts", () => {
  const check = (data: Record<string, unknown> | undefined) => checkedSession(data, claims, "bob", now * 1000);
  assert.equal(check(session).retry, false);
  assert.equal(check({ ...session, consumedBy: "bob" }).retry, true);
  assert.throws(() => check({ ...session, consumedBy: "eve" }), { code: "already-exists" });
  assert.throws(() => checkedSession(session, claims, "alice", now * 1000), { code: "failed-precondition" });
  assert.throws(() => checkedSession(session, claims, "bob", claims.exp * 1000));
  assert.throws(() => check({ ...session, expiresAt: Timestamp.fromMillis(1) }));
  assert.throws(() => check({ ...session, revokedAt: Timestamp.now() }));
  assert.throws(() => check({ ...session, format: undefined }));
  assert.throws(() => check(undefined));
});

test("only explicit shares grant a direct save, and old QR sessions never gain that permission", () => {
  assert.equal(checkedSession(session, claims, "bob", now * 1000).direct, false);
  const shared = {...session, format: "share/v1"};
  assert.equal(checkedSession(shared, claims, "bob", now * 1000).direct, true);
  assert.throws(() => checkedSession(shared, claims, "bob", claims.exp * 1000));
  assert.throws(() => checkedSession({...shared, consumedBy:"bob"}, claims, "carol", now * 1000));
});

test("reusable prints require a signed private ID, current active pointer and matching member card", () => {
  const secret = randomBytes(32).toString("hex");
  const id = randomUUID();
  const token = signQrToken({ v: 2, tokenId: id }, secret);
  const print = verifyCardToken(token, secret);
  assert.deepEqual(print, {v:2, tokenId:id});
  assert.throws(() => verifyCardToken(token + "x", secret));
  assert.throws(() => verifyCardToken(token, randomBytes(32).toString("hex")));
  const record = { format:"print/v2", ownerUid:"alice", cardId:"a1" };
  const active = { tokenId:id, cardId:"a1" };
  const validate = (user:string) => checkedSession(record, print, user, 9_000_000_000_000, active);
  assert.equal(validate("bob").direct, true);
  assert.equal(validate("carol").retry, false);
  assert.throws(() => validate("alice"));
  assert.throws(() => checkedSession(record, print, "bob", now));
  assert.throws(() => checkedSession(record, print, "bob", now, {...active, tokenId:randomUUID()}));
  assert.throws(() => checkedSession(record, print, "bob", now, {...active, cardId:"another"}));
  assert.throws(() => checkedSession({...record, revokedAt:Timestamp.now()}, print, "bob", now, active));
  assert.throws(() => checkedSession(session, print, "bob", now, active));
  assert.throws(() => checkedSession(record, claims, "bob", now * 1000, active));
});

test("QR members need active canonical consent, a primary card and owner-bound encrypted contact", () => {
  const profile = { consentsAccepted: true };
  const consents = MANDATORY_CONSENTS.map(consentType => ({
    consentType, policyVersion: CURRENT_POLICY_VERSION, accepted: true,
  }));
  const card = { ownerUid: "alice", isPrimary: true };
  const priv = { ownerUid: "alice", encryptedContact: "sealed", encryptionVersion: 1 };
  assert.ok(activeMember("alice", profile, consents, card, priv));
  assert.ok(!activeMember("alice", { consentsAccepted: false }, consents, card, priv));
  assert.ok(!activeMember("alice", profile, consents.slice(1), card, priv));
  assert.ok(!activeMember("alice", profile, consents.map(c => ({ ...c, accepted: false })), card, priv));
  assert.ok(!activeMember("alice", profile, consents.map(c => ({ ...c, policyVersion: "old" })), card, priv));
  assert.ok(!activeMember("alice", profile, consents, { ...card, ownerUid: "eve" }, priv));
  assert.ok(!activeMember("alice", profile, consents, card, { ...priv, ownerUid: "eve" }));
  assert.ok(!activeMember("alice", profile, consents, card, { ...priv, encryptionVersion: undefined }));
  assert.ok(!activeMember("alice", profile, consents, card, { ownerUid: "alice", phone: "00" }));
});

test("one direction stays pending until a reciprocal scan of the right card", () => {
  const first = nextExchange("bob", "b1", "alice", "a1");
  assert.equal(first.status, "PENDING");
  assert.equal(mutualPeer("bob", "b1", "alice__bob", first), null);
  assert.deepEqual(nextExchange("bob", "b1", "alice", "a1", first), first);
  assert.throws(() => nextExchange("alice", "a1", "bob", "b2", first));
  assert.throws(() => nextExchange("alice", "a1", "bob", "b1", { ...first, status: "REVOKED" }));
  const second = nextExchange("alice", "a1", "bob", "b1", first);
  assert.equal(second.status, "MUTUAL");
  assert.deepEqual(nextExchange("bob", "b1", "alice", "a1", second), second);
});

test("an explicit first-degree save is directional, and survives reciprocity without reordering", () => {
  const edge = nextExchange("alice", "a1", "bob", "b1");
  const id = "alice__bob";
  const pending = {...edge, aSavedAt:Timestamp.fromMillis(42)};
  assert.equal(bookPeer("alice", "a1", id, edge), null);
  assert.equal(bookPeer("alice", "a1", id, pending)?.addedAtMs, 42);
  assert.equal(bookPeer("bob", "b1", id, pending), null);
  assert.equal(bookPeer("bob", "b1", id, {...pending, bSavedAt:Timestamp.now()}), null);
  assert.equal(bookPeer("alice", "a1", id, {...pending, revokedAt:Timestamp.now()}), null);
  assert.equal(bookPeer("alice", "a1", id, {...pending, userBUid:"carol"}), null);
  assert.equal(bookPeer("alice", "a1", id, {...pending, aSavedAt:true}), null);
  const mutual = {...pending, ...nextExchange("bob", "b1", "alice", "a1", pending), mutualAt:Timestamp.fromMillis(99)};
  assert.equal(bookPeer("alice", "a1", id, mutual)?.addedAtMs, 42);
  assert.equal(bookPeer("bob", "b1", id, mutual)?.addedAtMs, 99);
  const reverse = {...nextExchange("bob", "b1", "alice", "a1"), bSavedAt:Timestamp.fromMillis(12)};
  assert.equal(bookPeer("bob", "b1", id, reverse)?.addedAtMs, 12);
  assert.equal(bookPeer("alice", "a1", id, reverse), null);
});

test("list checks both participants, canonical IDs and order by first mutual time instead of edits", () => {
  const pending = nextExchange("alice", "a1", "bob", "b1");
  const old = {
    ...nextExchange("bob", "b1", "alice", "a1", pending),
    mutualAt: Timestamp.fromMillis(1), updatedAt: Timestamp.fromMillis(99),
  };
  assert.equal(mutualPeer("alice", "a1", "alice__bob", old)?.cardId, "b1");
  assert.equal(mutualPeer("bob", "b1", "alice__bob", old)?.cardId, "a1");
  assert.equal(mutualPeer("alice", "a1", "alice__bob", { ...old, aTaggedB: false }), null);
  assert.equal(mutualPeer("alice", "a1", "alice__bob", { ...old, revokedAt: Timestamp.now() }), null);
  assert.equal(mutualPeer("eve", "a1", "alice__bob", old), null);
  assert.equal(mutualPeer("alice", "a2", "alice__bob", old), null);
  assert.equal(mutualPeer("alice", "a1", "alice__eve", old), null);
  const cards = [
    mutualPeer("alice", "a1", "alice__bob", old)!,
    { cardId: "c1", uid: "carol", pairId: "alice__carol", addedAtMs: 2 },
  ];
  assert.deepEqual(cards.sort(newestExchangeFirst).map(card => card.cardId), ["c1", "b1"]);
});
