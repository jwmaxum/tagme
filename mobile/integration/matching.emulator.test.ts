import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import test from "node:test";
import path from "node:path";
import { applyActionCode, sendEmailVerification } from "firebase/auth";
import { deleteApp } from "firebase/app";
import { doc, getDocFromServer, setLogLevel } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  getTagMeAuth, getTagMeFirestore, getTagMeFunctions, registerWithEmail, signInWithEmail,
  signOutTagMe, usingEmulators, callIssueCardQrToken, callRegisterMutualCardTag,
} from "../src/services/firebase";
import { createAccountProfile } from "../src/services/accountStore";
import type { ExchangedCard } from "../src/services/exchange";

type Scan = { email: string; phone: string; scanProof: string };
type Preference = { enabled: boolean; eligible: boolean };
type Fixture = Scan & { name: string; uid: string; cardId: string; password: string };

test("opt-in and a server OCR pair create private directional links, then reciprocal 1촌",
  { timeout: 360_000 }, async (t) => {
    assert.equal(process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS, "1");
    assert.ok(usingEmulators);
    const auth = getTagMeAuth();
    const db = getTagMeFirestore();
    const fn = getTagMeFunctions();
    assert.ok(auth && db && fn);
    t.after(() => deleteApp(auth.app));
    assert.ok(auth.app.options.projectId === "demo-tagme" && db.app === auth.app && fn.app === auth.app);
    assert.equal(auth.emulatorConfig?.host, "127.0.0.1");
    assert.equal(auth.emulatorConfig?.port, 9099);
    assert.equal((db.toJSON() as { settings: { host: string } }).settings.host, "127.0.0.1:8080");
    assert.equal((fn as { emulatorOrigin?: string }).emulatorOrigin, "http://127.0.0.1:5001");
    setLogLevel("silent");

    // Exercise the server OCR path with a generated image. No proof signing key
    // or admin credentials are available to this test or mobile clients.
    const sharp = require(require.resolve("sharp", { paths: [path.resolve(process.cwd(), "../functions")] }));
    const scan = httpsCallable<object, Scan>(fn, "accountCard", { timeout: 95_000 });
    const pref = httpsCallable<object, Preference>(fn, "accountCard");
    const save = httpsCallable<object, { status: string }>(fn, "listExchangedCards");
    const list = httpsCallable<object, { cards: ExchangedCard[] }>(fn, "listExchangedCards");
    const register = async (name: string, phone: string): Promise<Fixture> => {
      await signOutTagMe();
      const input = `member${randomInt(1000000, 9999999)}@example.test`;
      const img: Buffer = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="500">
        <rect width="1600" height="500" fill="white"/>
        <g font-family="Arial" font-size="70" fill="black">
          <text x="50" y="170">${input}</text><text x="50" y="360">${phone}</text>
        </g></svg>`)).png().toBuffer();
      const { email, phone: line, scanProof } =
        (await scan({ action: "scan", image: img.toString("base64"), locale: "en" })).data;
      assert.ok(email.endsWith("@example.test") && line.startsWith("+8210") && scanProof);
      const password = randomUUID();
      const { user } = await registerWithEmail(email, password);
      const { card } = await createAccountProfile({
        name, company: "Test", phone: line, address: "Private address",
        consents: { TERMS_OF_SERVICE: true, PRIVACY_POLICY: true, NETWORK_SHARING: true,
          SECOND_DEGREE_CONTACT_UNLOCK: false, LOCATION_TAGGING: false },
      });
      const settings = { action: "paperMatching", cardId: card.id };
      const initial = (await pref(settings)).data;
      assert.equal(initial.enabled, false);
      assert.equal(initial.eligible, false);
      await assert.rejects(pref({ ...settings, enabled: true }), { code: "functions/failed-precondition" });
      await sendEmailVerification(user);
      const resp = await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-tagme/oobCodes");
      const codes = (await resp.json() as { oobCodes: { email: string; requestType: string; oobCode: string }[] }).oobCodes;
      const code = codes.find(c => c.email === email && c.requestType === "VERIFY_EMAIL");
      assert.ok(code);
      await applyActionCode(auth, code.oobCode);
      await user.reload();
      await user.getIdToken(true);
      assert.equal((await pref(settings)).data.eligible, true);
      return { name, uid: user.uid, cardId: card.id, phone: line, email, password, scanProof };
    };
    const login = async (person: Fixture) => {
      await signOutTagMe();
      await signInWithEmail(person.email, person.password);
      assert.equal(auth.currentUser?.uid, person.uid);
    };
    const enable = async (person: Fixture) => {
      assert.ok((await pref({ action: "paperMatching", cardId: person.cardId, enabled: true })).data.enabled);
    };
    const add = async ({ name, email, phone, scanProof }: Fixture, overwrite = false, proof = scanProof) => {
      const result = await save({ action: "savePaper", overwrite, card: { name, email, phone }, scanProof: proof });
      assert.equal(result.data.status, "SAVED");
      const { cards } = (await list({})).data;
      assert.equal(cards.length, 1);
      assert.equal(cards[0].address, null);
      assert.equal(cards[0].verified, false);
      return cards[0].source;
    };

    const a = await register("Alpha", "010-2345-6789");
    await enable(a);
    const b = await register("Beta", "010-3456-7890");
    const pairId = [a.uid, b.uid].sort().join("__");
    const edge = doc(db, "connections", pairId);
    await login(a);
    assert.equal(await add(b), "paper"); // opted out
    await login(b);
    await enable(b);
    await login(a);
    assert.equal(await add(b, true, a.scanProof), "paper"); // unrelated scan
    assert.equal(await add(b, true), "member");
    assert.equal((await getDocFromServer(edge)).get("status"), "PENDING");
    await login(b);
    assert.equal((await list({})).data.cards.length, 0);
    assert.equal(await add(a), "member");
    assert.equal((await getDocFromServer(edge)).get("status"), "MUTUAL");
    const issued = await callIssueCardQrToken({ cardId: b.cardId, purpose: "share" });
    assert.ok(issued?.token);
    await login(a);
    await callRegisterMutualCardTag({ scannerCardId: a.cardId, qrToken: issued.token });
    const { cards } = (await list({})).data;
    assert.equal(cards.length, 1);
    assert.equal(cards[0].address, "Private address");
  });
