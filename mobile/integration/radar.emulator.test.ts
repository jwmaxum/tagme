import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { deleteApp } from "firebase/app";
import { doc, getDocFromServer, serverTimestamp, setDoc, setLogLevel } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { createAccountProfile } from "../src/services/accountStore";
import {
  callIssueCardQrToken, callRegisterMutualCardTag, getTagMeAuth, getTagMeFirestore,
  getTagMeFunctions, registerWithEmail, signInWithEmail, signOutTagMe, usingEmulators,
} from "../src/services/firebase";
import { readRadar } from "../src/services/radar";

// Only local, synthetic accounts and synthetic points; no device/GPS needed.
test("opt-in radar counts direct and second-degree members, deduplicates, honors blocks and withdrawal",
  { timeout: 300_000 }, async (t) => {
    assert.equal(process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS, "1");
    assert.ok(usingEmulators);
    const auth = getTagMeAuth();
    const db = getTagMeFirestore();
    const functions = getTagMeFunctions();
    assert.ok(auth && db && functions);
    t.after(() => deleteApp(auth.app));
    assert.equal(auth.app.options.projectId, "demo-tagme");
    assert.ok(auth.app === db.app && auth.app === functions.app);
    assert.equal(auth.emulatorConfig?.host, "127.0.0.1");
    assert.equal(auth.emulatorConfig.port, 9099);
    assert.equal((db.toJSON() as { settings: { host: string } }).settings.host, "127.0.0.1:8080");
    assert.equal((functions as {emulatorOrigin?:string}).emulatorOrigin, "http://127.0.0.1:5001");
    setLogLevel("silent");

    async function register(name:string) {
      await signOutTagMe();
      const email = `radar-${randomUUID()}@example.test`;
      const password = randomUUID();
      const { user } = await registerWithEmail(email,password);
      const { card } = await createAccountProfile({
        name, company:"Fixtures", consents: {
          TERMS_OF_SERVICE:true, PRIVACY_POLICY:true, NETWORK_SHARING:true,
          SECOND_DEGREE_CONTACT_UNLOCK:false, LOCATION_TAGGING:false,
        },
      });
      return { uid:user.uid, cardId:card.id, email, password };
    }
    type Person = Awaited<ReturnType<typeof register>>;
    const login = async ({email,password,uid}: Person) => {
      await signOutTagMe();
      await signInWithEmail(email,password);
      assert.equal(auth.currentUser?.uid,uid);
    };
    const issue = async ({cardId}:Person) => {
      const qr = await callIssueCardQrToken({cardId, purpose:"share"});
      assert.ok(qr?.token);
      return qr.token;
    };
    const scan = async (user:Person, qrToken:string) =>
      callRegisterMutualCardTag({scannerCardId:user.cardId, qrToken});
    const call = httpsCallable(functions, "listExchangedCards");
    async function radar(op:string, params:Record<string,unknown>={}) {
      const {data} = await call({action:"radar",op,...params});
      const result = readRadar(data,Date.now());
      if (result) {
        assert.deepEqual(Object.keys(data as object).sort(),["active","counts","expiresAtMs","serverTimeMs"]);
        assert.deepEqual((data as {counts:unknown}).counts,result.counts);
      }
      return result;
    }
    const share = (lat:number,lng:number) => radar("share",{accepted:true,lat,lng});
    const viewer = await register("Viewer");
    assert.equal(await radar("read"),null);
    await assert.rejects(radar("share",{lat:37.5,lng:127}),{code:"functions/invalid-argument"});
    const viewToken = await issue(viewer);
    const bridge = await register("Bridge");
    await scan(bridge,viewToken);
    await share(37.503,127);
    const bridgeToViewer = await issue(bridge);
    const bridgeToOther = await issue(bridge);
    const other = await register("Other");
    await scan(other,bridgeToOther);
    const peerToBridge = await issue(other);
    const peerToViewer = await issue(other);
    await share(37.5,127.008);
    await login(viewer);
    assert.equal(await radar("read"),null);
    await scan(viewer,bridgeToViewer);
    const first = await share(37.5,127);
    assert.ok(first);
    assert.deepEqual(first.counts[500].N,{first:1,second:0});
    assert.deepEqual(first.counts[1000].E,{first:0,second:0});
    await assert.rejects(share(37.502,127),{code:"functions/resource-exhausted"});
    for (const uid of [viewer.uid,bridge.uid]) {
      const ref = doc(db,"radarPresence",uid);
      await assert.rejects(getDocFromServer(ref),{code:"permission-denied"});
      await assert.rejects(setDoc(ref,{accepted:true}),{code:"permission-denied"});
    }
    await login(bridge);
    await scan(bridge,peerToBridge);
    await login(viewer);
    const second = await radar("read");
    assert.deepEqual(second?.counts[500].E,{first:0,second:0});
    assert.deepEqual(second?.counts[1000].E,{first:0,second:1});
    await scan(viewer,peerToViewer);
    assert.deepEqual((await radar("read"))?.counts[1000].E,{first:1,second:0});
    await login(other);
    await setDoc(doc(db,"users",other.uid,"blocks",viewer.uid), {
      blockedUid: viewer.uid, createdAt: serverTimestamp(),
    });
    await login(bridge);
    assert.equal(await radar("withdraw"),null);
    await login(viewer);
    const hidden = await radar("read");
    assert.deepEqual(hidden?.counts[1000].E,{first:0,second:0});
    assert.deepEqual(hidden?.counts[1000].N,{first:0,second:0});
    assert.equal(await radar("withdraw"),null);
    assert.equal(await radar("read"),null);
  });
