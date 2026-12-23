import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { applyActionCode } from "firebase/auth";
import { deleteApp } from "firebase/app";
import { httpsCallable } from "firebase/functions";
import {
  doc, getDocFromServer, serverTimestamp, setDoc, setLogLevel, updateDoc,
} from "firebase/firestore";
import {
  getTagMeAuth, getTagMeFirestore, registerWithEmail, signInWithEmail,
  signOutTagMe, usingEmulators, callRegisterMutualCardTag, getTagMeFunctions,
} from "../src/services/firebase";
import {
  createAccountProfile, loadAccount, saveAccountCard, saveAccountConsent, requestLoginEmailChange,
} from "../src/services/accountStore";
import { CONSENT_TYPES, POLICY_VERSION } from "../src/services/accountModel";

// Opt-in only. Use isolated accounts per run, never reset shared emulators.
test("Auth, encrypted personal books, direct and mutual QR exchanges isolate contacts", { timeout: 240000 }, async (t) => {
  assert.equal(process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS, "1", "Local emulator opt-in required");
  assert.ok(usingEmulators);
  const auth = getTagMeAuth();
  const db = getTagMeFirestore();
  assert.ok(auth && db);
  t.after(() => deleteApp(auth.app));
  assert.equal(auth.app.options.projectId, "demo-tagme");
  assert.equal(auth.emulatorConfig?.host, "127.0.0.1");
  assert.equal(auth.emulatorConfig?.port, 9099);
  assert.equal(db.app, auth.app);
  assert.equal((db.toJSON() as { settings: { host: string } }).settings.host, "127.0.0.1:8080");
  setLogLevel("silent"); // Expected rule rejections must not log fixture data.

  const credentials = { email: `owner-${randomUUID()}@example.test`, password: randomUUID() };
  const profile = {
    name: "陳美玲", alternateName: "Mei Chen", company: "테스트 회사",
    consents: {
      TERMS_OF_SERVICE: true, PRIVACY_POLICY: true, NETWORK_SHARING: true,
      SECOND_DEGREE_CONTACT_UNLOCK: false, LOCATION_TAGGING: false,
    },
  };
  const denied = { code: "permission-denied" };
  const registrations = await Promise.allSettled([
    registerWithEmail(credentials.email, credentials.password),
    registerWithEmail(credentials.email.toUpperCase(), credentials.password),
  ]);
  assert.deepEqual(registrations.map(p=>p.status).sort(), ["fulfilled","rejected"]);
  const rejected = registrations.find(r=>r.status==="rejected");
  assert.equal(rejected?.reason?.code,"functions/aborted");
  const winner = registrations.find(r=>r.status==="fulfilled");
  assert.ok(winner);
  const first = winner.value;
  const uid = first.user.uid;
  const owner = doc(db, "users", uid);
  assert.equal(await loadAccount(), null);
  await assert.rejects(createAccountProfile({
    ...profile, consents: { ...profile.consents, PRIVACY_POLICY: false },
  }));
  assert.equal((await getDocFromServer(owner)).exists(), false);

  const [created, retry] = await Promise.all([createAccountProfile(profile),createAccountProfile(profile)]);
  assert.equal(retry.card.id, created.card.id);
  assert.equal(created.card.alternateName, "Mei Chen");
  await assert.rejects(getDocFromServer(doc(db, "registrationOwners", "x")),denied);
  await assert.rejects(setDoc(doc(db, "signupWindows", "aaaa"), {uid}),denied);
  const cleared = await saveAccountCard({...created.card,alternateName:""});
  assert.equal(cleared.card.alternateName, undefined);
  const metadata = doc(db, "publicCards", created.card.id);
  const contact = doc(db, "privateContacts", created.card.id);
  const initial = await getDocFromServer(owner);
  assert.equal(initial.get("primaryCardId"), created.card.id);
  assert.equal(initial.get("signupMethod"), "manual");
  assert.equal(created.card.verified, false);
  assert.equal(created.card.ownerId, uid);
  assert.equal(created.card.email, credentials.email);
  for (const type of CONSENT_TYPES) {
    const choice = await getDocFromServer(doc(owner, "consents", type));
    assert.equal(choice.get("policyVersion"), POLICY_VERSION);
    assert.equal(choice.get("accepted"), profile.consents[type]);
  }

  await saveAccountConsent("LOCATION_TAGGING", true);
  await saveAccountConsent("SECOND_DEGREE_CONTACT_UNLOCK", true);
  const edited = await saveAccountCard({
    ...created.card, name: "수정된 이름", company: "새 회사", phone: "010-0000-0000", locationTag: "서울",
  });
  assert.equal((await getDocFromServer(metadata)).get("locationTag"), "서울");
  assert.equal((await getDocFromServer(metadata)).get("phone"), undefined);
  assert.equal(initial.get("email"), undefined);
  await assert.rejects(getDocFromServer(contact), denied);
  await assert.rejects(updateDoc(contact, { phone: "test" }), denied);
  await assert.rejects(updateDoc(metadata, { name: "not a callable" }), denied);
  assert.equal((await loadAccount())?.card.phone, edited.card.phone);
  assert.equal((await createAccountProfile(profile)).card.name, edited.card.name);
  await saveAccountConsent("LOCATION_TAGGING", false);
  assert.equal((await getDocFromServer(metadata)).get("locationTag"), null);
  const updated = await getDocFromServer(owner);
  assert.equal(updated.get("allowSecondDegreeUnlock"), true);
  assert.ok(initial.get("createdAt").isEqual(updated.get("createdAt")));
  await assert.rejects(updateDoc(metadata, { phone: "invalid", updatedAt: serverTimestamp() }), denied);
  await assert.rejects(updateDoc(metadata, { locationTag: "서울", updatedAt: serverTimestamp() }), denied);
  await assert.rejects(updateDoc(owner, { admin: true, updatedAt: serverTimestamp() }), denied);
  await assert.rejects(setDoc(doc(db, "wallets", uid), { balance: 1 }), denied);

  const functions = getTagMeFunctions();
  assert.ok(functions);
  const issue = async (cardId: string, purpose?: "share" | "print") => {
    const {data:qr} = await httpsCallable<{ cardId: string; purpose?: "share" | "print" }, {
      qrUri: string; token: string; tokenId: string; expiresAtMs: number | null;
    }>(functions, "issueCardQrToken")(purpose ? {cardId, purpose} : {cardId});
    assert.ok(qr);
    assert.equal(qr.qrUri, "tagme://card?t=" + qr.token);
    const claims = JSON.parse(Buffer.from(qr.token.split(".")[0], "base64url").toString());
    if (purpose === "print") {
      assert.deepEqual(claims, {v:2, tokenId:qr.tokenId});
      assert.equal(qr.expiresAtMs, null);
    } else {
      assert.deepEqual(Object.keys(claims).sort(), ["exp","iat","tokenId","v"]);
      assert.equal(claims.exp - claims.iat, 600);
      assert.equal(qr.expiresAtMs, claims.exp * 1000);
    }
    return qr.token;
  };
  const list = async () => (await httpsCallable<{}, { cards: {
    cardId: string; pairId: string; alternateName?: string; company: string; phone: string; email: string;
    name: string; verified: boolean; source: "member" | "paper"; addedAtMs: number;
  }[] }>(
    functions, "listExchangedCards"
  )({})).data.cards;
  const tag = (token: string, id: string) => callRegisterMutualCardTag({ qrToken: token, scannerCardId: id });
  const firstQr = await issue(created.card.id);
  await assert.rejects(tag(firstQr, created.card.id), { code: "functions/failed-precondition" });
  await signOutTagMe();
  await assert.rejects(loadAccount());
  const peerCredentials = { email: `peer-${randomUUID()}@example.test`, password: randomUUID() };
  await registerWithEmail(peerCredentials.email, peerCredentials.password);
  assert.equal(await loadAccount(), null);
  const second = await createAccountProfile({ ...profile, name: "다른 계정" });
  await assert.rejects(issue(created.card.id), { code: "functions/permission-denied" });
  assert.equal((await tag(firstQr, second.card.id))?.status, "PENDING");
  assert.equal((await tag(firstQr, second.card.id))?.status, "PENDING");
  assert.deepEqual(await list(), []);
  const secondQr = await issue(second.card.id);
  const retired = await issue(second.card.id, "print");
  const print = await issue(second.card.id, "print");
  await assert.rejects(tag(print, second.card.id), {code:"functions/failed-precondition"});
  assert.notEqual(second.card.id, created.card.id);
  await assert.rejects(saveAccountCard(edited.card));
  for (const ref of [owner, contact, metadata, doc(owner, "consents", "PRIVACY_POLICY")]) {
    await assert.rejects(getDocFromServer(ref), denied);
  }
  await assert.rejects(updateDoc(metadata, { name: "변경", updatedAt: serverTimestamp() }), denied);

  await signOutTagMe();
  await signInWithEmail(credentials.email, credentials.password);
  const restored = await loadAccount();
  assert.equal(restored?.card.id, created.card.id);
  assert.equal(restored?.card.name, edited.card.name);
  assert.equal(restored?.card.alternateName, "Mei Chen");
  assert.equal(restored?.card.phone, edited.card.phone);
  assert.equal(restored?.consents.LOCATION_TAGGING, false);
  assert.equal(restored?.consents.SECOND_DEGREE_CONTACT_UNLOCK, true);
  assert.deepEqual(await list(), []);
  assert.equal((await tag(secondQr, created.card.id))?.status, "MUTUAL");
  const [peer] = await list();
  assert.equal(peer.cardId, second.card.id);
  assert.equal(peer.alternateName, "Mei Chen");
  await tag(secondQr, created.card.id);
  await assert.rejects(tag(retired, created.card.id), {code:"functions/invalid-argument"});
  assert.equal((await tag(print, created.card.id))?.status, "MUTUAL");
  assert.equal((await list())[0].addedAtMs, peer.addedAtMs);
  const freshQr = await issue(created.card.id, "share");
  await signOutTagMe();
  const thirdCredentials = { email: `third-${randomUUID()}@example.test`, password: randomUUID() };
  await registerWithEmail(thirdCredentials.email, thirdCredentials.password);
  const third = await createAccountProfile({ ...profile, name: "세 번째 계정", company: "" });
  await assert.rejects(tag(firstQr, third.card.id), { code: "functions/already-exists" });
  assert.equal((await tag(freshQr, third.card.id))?.status, "PENDING");
  const [direct] = await list();
  assert.equal(direct.cardId, created.card.id);
  assert.equal(direct.source, "member");
  assert.equal(direct.verified, false);
  assert.equal(direct.phone, edited.card.phone);
  await tag(freshQr, third.card.id);
  assert.equal((await list())[0].addedAtMs, direct.addedAtMs);
  assert.equal((await tag(print, third.card.id))?.status, "PENDING");
  const [printed] = await list();
  assert.equal(printed.cardId, second.card.id);
  await tag(print, third.card.id);
  assert.equal((await list())[0].addedAtMs, printed.addedAtMs);
  const thirdQr = await issue(third.card.id, "share");
  await signOutTagMe();
  await signInWithEmail(credentials.email, credentials.password);
  assert.deepEqual((await list()).map(item => item.cardId), [second.card.id]);
  assert.equal((await tag(thirdQr, created.card.id))?.status, "MUTUAL");
  await tag(secondQr, created.card.id);
  const latest = await list();
  assert.deepEqual(latest.map(item => item.cardId), [third.card.id, second.card.id]);
  assert.ok(latest[0].addedAtMs > peer.addedAtMs);
  assert.equal(latest[1].addedAtMs, peer.addedAtMs);
  assert.equal(latest[0].company, "");
  assert.equal(latest[0].verified, false);
  await setDoc(doc(owner, "blocks", second.card.ownerId), {
    blockedUid: second.card.ownerId, createdAt: serverTimestamp(),
  });
  assert.deepEqual((await list()).map(item => item.cardId), [third.card.id]);
  await assert.rejects(tag(print, created.card.id), {code:"functions/permission-denied"});
  await signOutTagMe();
  await signInWithEmail(peerCredentials.email, peerCredentials.password);
  // A block in the opposite direction and a pending scan of my print grant me no access.
  assert.deepEqual(await list(), []);
  const revoke = httpsCallable<{cardId:string; purpose:"revokePrint"}, {revoked:boolean}>(functions, "issueCardQrToken");
  assert.equal((await revoke({cardId:second.card.id, purpose:"revokePrint"})).data.revoked,true);
  await signOutTagMe();
  await signInWithEmail(thirdCredentials.email, thirdCredentials.password);
  await assert.rejects(tag(print, third.card.id), {code:"functions/invalid-argument"});
  const previous = await list();
  assert.deepEqual(previous.map(c => c.addedAtMs), [printed.addedAtMs, direct.addedAtMs]);

  const paper = async (card: Record<string, unknown>, overwrite = false) =>
    (await httpsCallable<Record<string, unknown>, {pairId:string; status:"SAVED"}>(
      functions, "listExchangedCards"
    )({action:"savePaper", card, overwrite})).data;
  const scanned = {name:"종이 명함", phone:"010-1111-2222", email:null, company:""};
  for (const card of [{name:"이름"}, {...scanned, ownerUid:uid}, {...scanned, verified:true}, {...scanned, targetUid:uid}]) {
    await assert.rejects(paper(card), {code:"functions/invalid-argument"});
  }
  const duplicates = await Promise.allSettled([paper(scanned),paper({...scanned,phone:"01011112222"})]);
  const saved = duplicates.find(item => item.status === "fulfilled");
  const conflict = duplicates.find(item => item.status === "rejected");
  assert.ok(saved);
  assert.equal(saved.value.status, "SAVED");
  assert.equal(conflict?.reason?.code, "functions/already-exists");
  const [firstPaper] = await list();
  assert.equal(firstPaper.pairId, saved.value.pairId);
  assert.equal(firstPaper.source, "paper");
  assert.equal(firstPaper.verified, false);
  assert.equal(firstPaper.email, "");
  const privateDoc = doc(db,"users",third.card.ownerId,"contacts",firstPaper.cardId);
  await assert.rejects(getDocFromServer(privateDoc), denied);
  await assert.rejects(setDoc(privateDoc,scanned), denied);
  // A matching login address must never auto-link a paper contact to a member.
  const byEmail = await paper({name:"종이 이메일", email:credentials.email});
  await assert.rejects(paper({name:"중복", email:credentials.email.toUpperCase()}), {code:"functions/already-exists"});
  await assert.rejects(paper({...scanned,email:credentials.email},true), {code:"functions/failed-precondition"});
  const overwritten = await paper({...scanned,name:"수정한 종이 명함"},true);
  assert.equal(overwritten.pairId,firstPaper.pairId);
  const after = await list();
  assert.deepEqual(after.map(c=>c.pairId),[byEmail.pairId,firstPaper.pairId,printed.pairId,direct.pairId]);
  assert.equal(after[0].source,"paper");
  assert.equal(after[1].name,"수정한 종이 명함");
  assert.equal(after[1].addedAtMs,firstPaper.addedAtMs);
  await signOutTagMe();
  await signInWithEmail(credentials.email, credentials.password);
  assert.deepEqual((await list()).map(c => c.cardId), [third.card.id]);
  await assert.rejects(getDocFromServer(privateDoc), denied);
  // The Auth emulator captures the real Firebase verification flow without sending mail.
  const personal = `private-${randomUUID()}@example.test`;
  const before = await loadAccount();
  assert.ok(before);
  await requestLoginEmailChange(uid, personal, credentials.password);
  assert.equal(auth.currentUser?.email, credentials.email);
  const response = await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-tagme/oobCodes");
  const codes = (await response.json() as {oobCodes:{email:string;newEmail?:string;oobCode:string;requestType:string}[]}).oobCodes;
  const change = codes.find(c=>(c.email===personal || c.newEmail===personal) && c.requestType==="VERIFY_AND_CHANGE_EMAIL");
  assert.ok(change);
  await applyActionCode(auth,change.oobCode);
  await signOutTagMe();
  await assert.rejects(signInWithEmail(credentials.email, credentials.password));
  await signInWithEmail(personal, credentials.password);
  assert.equal(auth.currentUser?.uid,uid);
  const relogged = await loadAccount();
  assert.equal(relogged?.card.email, before.card.email);
  assert.equal(relogged?.card.id, before.card.id);
  assert.deepEqual((await list()).map(c=>c.cardId),[third.card.id]);
  await signOutTagMe();
});
