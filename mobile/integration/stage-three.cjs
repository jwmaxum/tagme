// Explicitly invoked staging-only smoke test. No real purchases or account deletion.
// Only when independently authorized: --with-test-wallet permits one create-only
// synthetic wallet. Default execution never imports privileged CLI modules.
// Keep .expo/stage-three-manifest.json until cleanup is verified.
"use strict";
const { randomUUID } = require("node:crypto");
const { mkdirSync, writeFileSync, renameSync } = require("node:fs");
const { basename, dirname, isAbsolute, resolve } = require("node:path");

const args = process.argv.slice(2);
const testWallet = args.length === 3 && args[2] === "--with-test-wallet";
if ((args.length !== 2 && !testWallet) || args[0] !== "--project" || args[1] !== "tagme-fe380" ||
    process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === "1" ||
    ["FIREBASE_AUTH_EMULATOR_HOST", "FIRESTORE_EMULATOR_HOST", "FUNCTIONS_EMULATOR", "FIREBASE_FUNCTIONS_EMULATOR_HOST"]
      .some(key => process.env[key])) {
  console.error("Only run with --project tagme-fe380 and no emulator overrides.");
  process.exit(2);
}

const fixtures = [];
const clients = [];
let phase = "configuration";
const check = value => { if (!value) throw new Error("Check failed"); };

function checkedCliPath() {
  const lib = process.env.TAGME_FIREBASE_LIB;
  check(testWallet && lib && isAbsolute(lib) && basename(lib) === "lib" && basename(dirname(lib)) === "firebase-tools");
  check(!process.env.FIREBASE_TOKEN && resolve(process.cwd()) === resolve(__dirname, "../.."));
  check(require(resolve(lib, "../package.json")).name === "firebase-tools");
  return lib;
}

async function exerciseWallet(a, b, c, cmd) {
  phase = "test fixture guard";
  const lib = checkedCliPath();
  // No UID, card, balance or purchase receipt comes from user input or disk.
  check(fixtures.length===3 && clients.length===3 && new Set(fixtures.map(x=>x.uid)).size===3 &&
    new Set(fixtures.map(x=>x.cardId)).size===3);
  for (const [i,person] of [a,b,c].entries()) {
    const user = clients[i].auth.currentUser;
    check(user && clients[i].app.options.projectId==="tagme-fe380" && user.uid===person.uid &&
      person.uid===fixtures[i].uid && person.cardId===fixtures[i].cardId &&
      /^[A-Za-z0-9]{28}$/.test(person.uid) && /^[A-Za-z0-9]{20}$/.test(person.cardId) &&
      /^tagme-v3-[0-9a-f-]{36}@example\.test$/.test(user.email) && user.email===person.email && !user.emailVerified);
  }
  check(cmd.requesterCardId===a.cardId && cmd.targetUid===c.uid && cmd.targetCardId===c.cardId && cmd.expectedCredits===500);
  phase = "create-only synthetic wallet";
  const auth = require(resolve(lib,"auth"));
  const options = {project:"tagme-fe380", nonInteractive:true};
  const account = auth.selectAccount(undefined,process.cwd());
  check(account?.user && account.tokens);
  auth.setActiveAccount(options,account);
  await require(resolve(lib,"requireAuth")).requireAuth(options);
  const {Client} = require(resolve(lib,"apiv2"));
  const db = new Client({urlPrefix:"https://firestore.googleapis.com",apiVersion:"v1",auth:true});
  const docs = "projects/tagme-fe380/databases/(default)/documents";
  const response = await db.post(docs+":commit", {writes:[{
    currentDocument:{exists:false},
    update:{name:docs+"/wallets/"+a.uid, fields:{
      uid:{stringValue:a.uid}, balance:{integerValue:"10000"}, testFixture:{stringValue:"tagme-v3-qa"},
    }},
  }]}, {skipLog:{body:true,resBody:true,queryParams:true},timeout:30000});
  check(response.body?.writeResults?.length===1);
  const balance = async amount => check((await a.book({action:"network"})).balance===amount);
  const send = () => a.book({...cmd,acceptedPolicy:"KRW_500_FINAL_V1"});
  const answer = async (requestId,decision,status) => {
    const result = await c.book({action:"respondContact",requestId,decision});
    check(result.requestId===requestId && result.status===status);
  };
  phase="single charge under concurrent requests";
  await balance(10000);
  const [first,duplicate] = await Promise.all([send(),send()]);
  check(first.status==="PENDING" && duplicate.status==="PENDING" && !!first.requestId &&
    first.requestId===duplicate.requestId);
  await balance(9500);
  phase="non-refundable rejection and replay";
  await answer(first.requestId,"REJECT","REJECTED");
  await balance(9500);
  await answer(first.requestId,"REJECT","REJECTED");
  await balance(9500);
  check(!(await a.book({})).cards.some(card=>card.cardId===c.cardId));
  phase="resend, approval and mutual grant";
  const second = await send();
  check(second.status==="PENDING" && !!second.requestId && second.requestId!==first.requestId);
  await balance(9000);
  await answer(second.requestId,"APPROVE","APPROVED");
  await balance(9000);
  for (const [reader,peer] of [[a,c],[c,a]]) {
    const matches = (await reader.book({})).cards.filter(card=>card.cardId===peer.cardId);
    check(matches.length===1 && matches[0].source==="member" && matches[0].email===peer.email);
  }
  console.log("PASS isolated wallet, concurrent request charged once, rejection and replay 9500, approval 9000, mutual contacts");
}

async function refused(promise, allowed) {
  try { await promise; } catch (err) {
    if (allowed.includes(err.code)) return err.code;
    throw err;
  }
  throw new Error("Unexpected success");
}

// Test a real in-memory QR matrix round trip. No files or token output.
function decode(qr) {
  const { modules } = require("qrcode").create(qr.qrUri, { errorCorrectionLevel: "M" });
  const width = (modules.size + 8) * 6;
  const rgba = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y=0; y<modules.size; y++) for (let x=0; x<modules.size; x++) {
    if (!modules.get(y,x)) continue;
    for (let dy=0; dy<6; dy++) for (let dx=0; dx<6; dx++) {
      const offset = (((y+4)*6+dy)*width+(x+4)*6+dx)*4;
      rgba.fill(0,offset,offset+3);
    }
  }
  const decoded = require("jsqr")(rgba,width,width)?.data;
  const prefix = "tagme://card?t=";
  check(typeof decoded === "string" && decoded.startsWith(prefix));
  const token = decodeURIComponent(decoded.slice(prefix.length));
  check(token === qr.token);
  return token;
}

async function main() {
  const { stagingEnv: env, project, root } = require("../scripts/staging-env.cjs");
  check(project === "tagme-fe380" && env.EXPO_PUBLIC_FIREBASE_PROJECT_ID === project);
  if (testWallet) checkedCliPath();
  const { initializeApp, deleteApp, setLogLevel } = require("firebase/app");
  const { initializeAuth, inMemoryPersistence, createUserWithEmailAndPassword } = require("firebase/auth");
  const { getFunctions, httpsCallable } = require("firebase/functions");
  setLogLevel("silent");
  const config = {
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY, authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID, projectId: project,
  };
  const directory = resolve(root, ".expo");
  const manifest = resolve(directory, "stage-three-manifest.json");
  mkdirSync(directory, { recursive:true });
  phase = "fresh cleanup manifest";
  // Refuse duplicate runs so partial fixture IDs cannot be lost on a retry.
  writeFileSync(manifest, "[]", {flag:"wx",mode:0o600});
  function record() {
    const next = manifest + ".tmp";
    writeFileSync(next, JSON.stringify(fixtures), { flag:"wx", mode:0o600, flush:true });
    renameSync(next, manifest);
  }
  async function register(label) {
    const app = initializeApp(config, "test-" + randomUUID());
    const auth = initializeAuth(app, {persistence:inMemoryPersistence});
    const fn = getFunctions(app, "asia-northeast3");
    const call = async (name, data) => (await httpsCallable(fn,name,{timeout:90000})(data)).data;
    const book = data => call("listExchangedCards",data);
    const radar = (op, args={}) => book({action:"radar",op,...args});
    clients.push({app,auth,radar});
    check(!auth.currentUser && !auth.emulatorConfig && app.options.projectId === project);
    const email = "tagme-v3-" + randomUUID() + "@example.test";
    phase = "reserve signup";
    check((await call("accountCard",{action:"reserveSignup",email})).reserved === true);
    phase = "synthetic signup";
    const { user } = await createUserWithEmailAndPassword(auth,email,randomUUID());
    const fixture = { uid:user.uid };
    fixtures.push(fixture);
    record();
    phase = "create card";
    const profile = await call("accountCard",{
      action:"create",name:"TagMe QA "+label,company:"Synthetic QA",
      consents:{TERMS_OF_SERVICE:true,PRIVACY_POLICY:true,NETWORK_SHARING:true,
        SECOND_DEGREE_CONTACT_UNLOCK:true,LOCATION_TAGGING:false},
    });
    check(profile.ownerUid === user.uid && typeof profile.cardId === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(profile.cardId));
    fixture.cardId = profile.cardId;
    record();
    return {...fixture,book,radar,call,email};
  }
  async function scan(viewer,owner,status) {
    phase = "issue and decode QR";
    const qr = await owner.call("issueCardQrToken",{cardId:owner.cardId,purpose:"share"});
    phase = "register member QR";
    const result = await viewer.call("registerMutualCardTag",{scannerCardId:viewer.cardId,qrToken:decode(qr)});
    check(result.status === status && result.targetUid === owner.uid && result.targetCardId === owner.cardId);
  }
  let reachedRadar = false;
  try {
    const a=await register("A"), b=await register("B"), c=await register("C");
    phase = "distinct accounts";
    check(new Set(fixtures.map(x=>x.uid)).size===3);
    await scan(a,b,"PENDING");
    phase = "one-way grant";
    check((await a.book({})).cards[0]?.cardId===b.cardId && (await b.book({})).cards.length===0);
    await scan(b,a,"MUTUAL");
    await scan(b,c,"PENDING");
    await scan(c,b,"MUTUAL");
    phase = "reciprocal grants";
    check((await b.book({})).cards.length===2 && (await c.book({})).cards[0]?.cardId===b.cardId);
    console.log("PASS synthetic accounts=3 QR round trips=4 direct saves=2 mutual pairs=2");
    phase = "radar consent";
    check((await a.radar("read")).active===false);
    await refused(a.radar("share",{lat:37.5,lng:127}),["functions/invalid-argument"]);
    reachedRadar = true;
    phase = "radar aggregate";
    await b.radar("share",{accepted:true,lat:37.503,lng:127});
    await c.radar("share",{accepted:true,lat:37.5,lng:127.008});
    const summary=await a.radar("share",{accepted:true,lat:37.5,lng:127});
    check(summary.active && summary.counts[500].N.first===1 && summary.counts[500].E.second===0 &&
      summary.counts[1000].N.first===1 && summary.counts[1000].E.second===1);
    check(!/"(lat|lng|uid|email|cardId|phone|name)":/.test(JSON.stringify(summary)));
    phase = "withdrawal";
    check((await c.radar("withdraw")).active===false && (await a.radar("read")).counts[1000].E.second===0);
    console.log("PASS radar opt-in, N first=1, E second=1, radius filter, withdrawal");
    phase = "cost and discoverability";
    const network = await a.book({action:"network"});
    check(network.cost===500 && network.balance===0 && network.candidates.some(p=>p.uid===c.uid));
    const cmd={action:"requestContact",requesterCardId:a.cardId,targetUid:c.uid,targetCardId:c.cardId,expectedCredits:500};
    phase="old policy denied";
    await refused(a.book(cmd),["functions/invalid-argument"]);
    phase="zero balance denied";
    await refused(a.book({...cmd,acceptedPolicy:"KRW_500_FINAL_V1"}),["functions/failed-precondition"]);
    phase="Play profile";
    const profile=await a.book({action:"billingProfile"});
    check(profile.points===10000 && profile.price===10000 && profile.currency==="KRW" &&
      profile.productId==="tagme_points_10000" && /^[a-f0-9]{64}$/.test(profile.account));
    phase="synthetic receipt";
    const reason=await refused(a.book({action:"playCredit",productId:profile.productId,
      purchaseToken:"sandbox_valid_"+randomUUID()}),
      ["functions/failed-precondition","functions/invalid-argument","functions/unavailable"]);
    phase="no grants or pending requests";
    const after=await a.book({action:"network"});
    check(after.balance===0 && !after.outgoing.length);
    console.log("PASS fee=500, legacy and unfunded requests denied, billing profile, no grant or debit");
    console.log(reason==="functions/unavailable" ? "Play verifier unavailable; synthetic receipt failed closed" :
      "Synthetic receipt refused; no real purchase tested");
    if (testWallet) await exerciseWallet(a,b,c,cmd);
  } finally {
    if (reachedRadar) {
      const withdraw=await Promise.allSettled(clients.map(client=>client.radar("withdraw")));
      console.log("Location withdrawals confirmed:",withdraw.filter(x=>x.status==="fulfilled" && x.value.active===false).length);
    }
    await Promise.allSettled(clients.map(client=>deleteApp(client.app)));
    console.log("Synthetic account IDs recorded for cleanup:",fixtures.length);
  }
}

main().then(()=>process.exit(0),error=>{
  const code=String(error?.code || "");
  console.error("FAILED",phase,/^(?:auth|functions)\/[a-z-]+$/.test(code)?code:"check");
  process.exit(1);
});
