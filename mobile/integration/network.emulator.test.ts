import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { deleteApp } from "firebase/app";
import { doc, getDocFromServer, setDoc, setLogLevel } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { createAccountProfile } from "../src/services/accountStore";
import {
  callIssueCardQrToken, callRegisterMutualCardTag, getTagMeAuth, getTagMeFirestore,
  getTagMeFunctions, registerWithEmail, signInWithEmail, signOutTagMe, usingEmulators,
} from "../src/services/firebase";

type RequestResult = { requestId: string; status: "PENDING" | "REJECTED" | "APPROVED" };
type Person = { uid: string; cardId: string; name: string; alternateName?: string | null; company: string };
type Network = {
  candidates: Person[];
  incoming: (Person & RequestResult)[];
  outgoing: (Person & RequestResult)[];
  balance: number;
  cost: number;
};
type Book = { cards: {
  pairId: string; cardId: string; addedAtMs: number; source: string; name: string; email: string; phone: string;
}[] };

// Fresh users on each run. Never clear shared emulators or change the pricing configuration.
test("second-degree requests charge once, keep the fee on rejection and grant mutual contacts on approval",
  { timeout: 240_000 }, async (t) => {
    assert.equal(process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS, "1", "Local emulator opt-in required");
    assert.ok(usingEmulators);
    const auth = getTagMeAuth();
    const db = getTagMeFirestore();
    const functions = getTagMeFunctions();
    assert.ok(auth && db && functions);
    t.after(() => deleteApp(auth.app));
    assert.equal(auth.app.options.projectId, "demo-tagme");
    assert.ok(db.app === auth.app && functions.app === auth.app);
    assert.equal(auth.emulatorConfig?.host, "127.0.0.1");
    assert.equal(auth.emulatorConfig?.port, 9099);
    assert.equal((db.toJSON() as { settings: { host: string } }).settings.host, "127.0.0.1:8080");
    assert.equal((functions as { emulatorOrigin?: string }).emulatorOrigin, "http://127.0.0.1:5001");
    setLogLevel("silent");

    const register = async (name: string, phone: string) => {
      await signOutTagMe();
      const email = `network-${randomUUID()}@example.test`;
      const password = randomUUID();
      const { user } = await registerWithEmail(email, password);
      const { card } = await createAccountProfile({
        name, alternateName: `Test ${name}`, company: "Fixture", phone,
        consents: {
          TERMS_OF_SERVICE: true, PRIVACY_POLICY: true, NETWORK_SHARING: true,
          SECOND_DEGREE_CONTACT_UNLOCK: true, LOCATION_TAGGING: false,
        },
      });
      assert.equal(card.ownerId, user.uid);
      return { uid: user.uid, cardId: card.id, name, phone, email, password };
    };
    type Fixture = Awaited<ReturnType<typeof register>>;
    const login = async (person: Fixture) => {
      await signOutTagMe();
      await signInWithEmail(person.email, person.password);
      assert.equal(auth.currentUser?.uid, person.uid);
    };
    const issue = async ({ cardId }: Fixture) => {
      const qr = await callIssueCardQrToken({ cardId, purpose: "share" });
      assert.ok(qr?.token);
      return qr.token;
    };
    const scan = async (person: Fixture, qrToken: string, expected: "PENDING" | "MUTUAL") => {
      const link = await callRegisterMutualCardTag({ scannerCardId: person.cardId, qrToken });
      assert.equal(link?.status, expected);
    };
    const call = async <T>(payload: Record<string, unknown>) =>
      (await httpsCallable<Record<string, unknown>, T>(functions, "listExchangedCards")(payload)).data;
    const publicFields = new Set(["uid", "cardId", "name", "alternateName", "company", "title", "requestId", "status"]);
    const network = async () => {
      const result = await call<Network>({ action: "network" });
      for (const person of [...result.candidates, ...result.incoming, ...result.outgoing]) {
        for (const field of Object.keys(person)) {
          assert.ok(publicFields.has(field), `Unexpected network field: ${field}`);
        }
      }
      return result;
    };
    const book = async (...expected: Fixture[]) => {
      const { cards } = await call<Book>({});
      assert.deepEqual(cards.map(c => c.cardId), expected.map(p => p.cardId));
      cards.forEach((card, i) => {
        assert.equal(card.source, "member");
        assert.equal(card.name, expected[i].name);
        assert.equal(card.phone, expected[i].phone);
        assert.equal(card.email, expected[i].email);
        assert.ok(card.addedAtMs > 0);
        if (i) assert.ok(cards[i - 1].addedAtMs > card.addedAtMs);
      });
      return cards;
    };
    const request = (from: Fixture, to: Fixture, expectedCredits: number) =>
      call<RequestResult>({
        action: "requestContact", targetUid: to.uid, targetCardId: to.cardId,
        requesterCardId: from.cardId, expectedCredits, acceptedPolicy: "KRW_500_FINAL_V1",
      });
    const respond = (requestId: string, decision: "APPROVE" | "REJECT") =>
      call<RequestResult>({ action: "respondContact", requestId, decision });
    const denied = { code: "functions/permission-denied" };
    const failed = { code: "functions/failed-precondition" };

    const sender = await register("Sender", "010-0000-0101");
    const fromSender = await issue(sender);
    const bridge = await register("Bridge", "010-0000-0102");
    await scan(bridge, fromSender, "PENDING");
    const forSender = await issue(bridge);
    const forTarget = await issue(bridge);
    const target = await register("Target", "010-0000-0103");
    await scan(target, forTarget, "PENDING");
    const fromTarget = await issue(target);
    await login(sender);
    await scan(sender, forSender, "MUTUAL");
    // A one-way grant between the bridge and target is insufficient.
    assert.deepEqual((await network()).candidates, []);
    const [priorSender] = await book(bridge);
    await login(bridge);
    await scan(bridge, fromTarget, "MUTUAL");
    await book(target, sender);

    await login(sender);
    const { candidates, balance, cost } = await network();
    assert.deepEqual(candidates.map(p => p.uid), [target.uid]);
    assert.equal(candidates[0].cardId, target.cardId);
    assert.equal(candidates[0].alternateName, "Test Target");
    assert.equal(balance, 0);
    assert.equal(cost,500);
    await assert.rejects(call({ action: "requestContact", targetUid:target.uid, targetCardId:target.cardId,
      requesterCardId:sender.cardId, expectedCredits:cost }), {code:"functions/invalid-argument"});
    await assert.rejects(request(sender, target, cost), failed);

    // The only privileged operation is a local top-up for this run's authenticated sender.
    const wallet = doc(db, "wallets", sender.uid);
    const funds = cost * 2;
    await assert.rejects(setDoc(wallet, { uid: sender.uid, balance: funds }), { code: "permission-denied" });
    assert.equal(auth.currentUser?.uid, sender.uid);
    const response = await fetch(
      "http://127.0.0.1:8080/v1/projects/demo-tagme/databases/(default)/documents/wallets/"
      + encodeURIComponent(sender.uid) + "?updateMask.fieldPaths=uid&updateMask.fieldPaths=balance", {
        method: "PATCH", redirect: "error",
        headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
        body: JSON.stringify({ fields: { uid: { stringValue: sender.uid }, balance: { integerValue: String(funds) } } }),
      });
    assert.equal(response.status, 200);
    await assert.rejects(request(sender, target, cost - 1), { code: "functions/aborted" });
    assert.equal((await network()).balance, funds);

    const [first, duplicate] = await Promise.all([request(sender, target, cost), request(sender, target, cost)]);
    assert.equal(first.status, "PENDING");
    assert.ok(first.requestId);
    assert.deepEqual(duplicate, first);
    const pending = await network();
    assert.equal(pending.balance, funds - cost);
    assert.equal((await getDocFromServer(wallet)).get("balance"), funds - cost);
    assert.deepEqual(pending.candidates, []);
    assert.deepEqual(pending.outgoing.map(p => [p.uid, p.requestId, p.status]), [[target.uid, first.requestId, "PENDING"]]);
    await book(bridge);
    await assert.rejects(respond(first.requestId, "APPROVE"), denied);
    await login(bridge);
    await assert.rejects(respond(first.requestId, "REJECT"), denied);
    await assert.rejects(getDocFromServer(wallet), { code: "permission-denied" });

    await login(target);
    const [priorTarget] = await book(bridge);
    assert.deepEqual((await network()).incoming.map(p => [p.uid, p.requestId, p.status]),
      [[sender.uid, first.requestId, "PENDING"]]);
    await assert.rejects(request(target, sender, cost), { code: "functions/already-exists" });
    const rejected = await respond(first.requestId, "REJECT");
    assert.deepEqual(rejected, { requestId: first.requestId, status: "REJECTED" });
    assert.deepEqual(await respond(first.requestId, "REJECT"), rejected);
    await assert.rejects(respond(first.requestId, "APPROVE"), failed);
    await book(bridge);

    await login(sender);
    const afterRejection = await network();
    assert.equal(afterRejection.balance, funds - cost);
    assert.equal((await getDocFromServer(wallet)).get("balance"), funds - cost);
    assert.equal(afterRejection.outgoing[0].status, "REJECTED");
    assert.deepEqual(afterRejection.candidates.map(p => p.uid), [target.uid]);
    await book(bridge);
    const second = await request(sender, target, cost);
    assert.equal(second.status, "PENDING");
    assert.notEqual(second.requestId, first.requestId);
    const history = [[second.requestId, "PENDING"], [first.requestId, "REJECTED"]];
    assert.deepEqual((await network()).outgoing.map(row => [row.requestId, row.status]), history);

    const checkMutual = async (me: Fixture, peer: Fixture, previous: Book["cards"][number]) => {
      const [latest, earlier] = await book(peer, bridge);
      assert.equal(earlier.addedAtMs, previous.addedAtMs);
      const participants = [me.uid, peer.uid].sort();
      assert.equal(latest.pairId, participants.join("__"));
      const connection = await getDocFromServer(doc(db, "connections", latest.pairId));
      assert.equal(connection.get("status"), "MUTUAL");
      assert.deepEqual(connection.get("participantUids"), participants);
      assert.equal(connection.get("aTaggedB"), true);
      assert.equal(connection.get("bTaggedA"), true);
      // The client SDK may expose sub-millisecond precision that the Admin SDK truncates.
      assert.equal(Math.floor(connection.get("mutualAt").toMillis()), Math.floor(latest.addedAtMs));
      const state = await network();
      assert.deepEqual(state.candidates, []);
      return state;
    };
    await login(target);
    assert.deepEqual((await network()).incoming.map(row => [row.requestId, row.status]), history);
    // Replaying the old rejection must not reject the new request or return its credits.
    assert.deepEqual(await respond(first.requestId, "REJECT"), rejected);
    const approved = await respond(second.requestId, "APPROVE");
    assert.deepEqual(approved, { requestId: second.requestId, status: "APPROVED" });
    assert.deepEqual(await respond(second.requestId, "APPROVE"), approved);
    await assert.rejects(respond(second.requestId, "REJECT"), failed);
    const received = await checkMutual(target, sender, priorTarget);
    assert.equal(received.incoming[0].status, "APPROVED");
    assert.equal(received.balance, 0);
    await login(sender);
    const sent = await checkMutual(sender, target, priorSender);
    assert.equal(sent.outgoing[0].status, "APPROVED");
    assert.equal(sent.balance, funds - cost * 2);
    assert.equal((await getDocFromServer(wallet)).get("balance"), funds - cost * 2);
    await signOutTagMe();
  });
