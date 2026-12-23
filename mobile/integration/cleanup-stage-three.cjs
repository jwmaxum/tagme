// Run from the repository root after stage-three.cjs exits. Dry run by default.
// No project, collection, UID, email or path can be supplied as a deletion target.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const project = "tagme-fe380";
const root = path.resolve(__dirname, "../..");
const manifest = path.join(__dirname, "../.expo/stage-three-manifest.json");
const documents = "projects/" + project + "/databases/(default)/documents";
const identityPath = "projects/" + project + "/accounts:";
const email = /^tagme-v3-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}@example\.test$/;
const consents = ["TERMS_OF_SERVICE","PRIVACY_POLICY","NETWORK_SHARING","SECOND_DEGREE_CONTACT_UNLOCK","LOCATION_TAGGING"];
const check = v => { if (!v) throw Error("Fixture guard failed"); };
let phase = "configuration";

function parseManifest(raw) {
  const rows = JSON.parse(raw);
  check(Array.isArray(rows) && rows.length <= 3);
  for (const row of rows) {
    check(Object.keys(row).every(k => k === "uid" || k === "cardId"));
    check(typeof row.uid === "string" && /^[A-Za-z0-9]{28}$/.test(row.uid));
    if ("cardId" in row) check(typeof row.cardId === "string" && /^[A-Za-z0-9]{20}$/.test(row.cardId));
  }
  check(new Set(rows.map(x => x.uid)).size === rows.length);
  const cards = rows.map(x => x.cardId).filter(Boolean);
  check(new Set(cards).size === cards.length);
  return rows;
}

async function clients() {
  const p = process.env.TAGME_FIREBASE_LIB;
  check(p && path.isAbsolute(p) && path.basename(p) === "lib" && path.basename(path.dirname(p)) === "firebase-tools");
  check(!process.env.FIREBASE_TOKEN && !process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_AUTH_EMULATOR_HOST);
  const auth = require(path.join(p, "auth"));
  const options = { project, nonInteractive: true };
  const active = auth.selectAccount(undefined, process.cwd());
  check(active?.user && active.tokens);
  auth.setActiveAccount(options, active);
  await require(path.join(p,"requireAuth")).requireAuth(options);
  const { Client } = require(path.join(p,"apiv2"));
  function post(urlPrefix) {
    const api = new Client({ urlPrefix, apiVersion: "v1", auth: true });
    return async (url, body) => (await api.post(url, body, {
      skipLog: { body: true, resBody: true, queryParams: true }, timeout: 30000,
    })).body;
  }
  return { db: post("https://firestore.googleapis.com"), identity: post("https://identitytoolkit.googleapis.com") };
}

async function inspect(rows, identity, modified) {
  const result = await identity(identityPath + "lookup", { localId: rows.map(x => x.uid) });
  const accounts = result.users;
  check(Array.isArray(accounts) && accounts.length === rows.length);
  return rows.map(({ uid }) => {
    const account = accounts.find(a => a.localId === uid);
    check(account && email.test(account.email) && !account.emailVerified && !account.tenantId && !account.phoneNumber);
    check((account.providerUserInfo || []).every(p => p.providerId === "password"));
    check(Math.abs(Number(account.createdAt) - modified) < 3600000);
    return account.email;
  });
}

const value = (doc, key) => doc?.fields?.[key]?.stringValue;
const integer = (doc, key) => doc?.fields?.[key]?.integerValue;
const timestamp = (doc, key) => doc?.fields?.[key]?.timestampValue;
function exactFields(doc, keys) {
  check(doc && Object.keys(doc.fields).sort().join(",") === keys.split(" ").sort().join(","));
}

// The only permitted test charge sequence is A requesting C, first rejected
// and then accepted. Every prefix (including an interrupted request) is valid.
async function verifyTestWallet(rows, found, related, lockPath) {
  const [a, , c] = rows;
  const wallet = found.get("wallets/" + a.uid);
  check(value(wallet,"uid") === a.uid && value(wallet,"testFixture") === "tagme-v3-qa");
  const requests = new Map();
  await related("contactRequests","requesterUid",2,(d, id) => {
    exactFields(d,"requestId requesterUid targetUid requesterCardId targetCardId creditsCharged status chargePolicy requestedAt respondedAt");
    check(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id));
    check(!requests.has(id) && value(d,"requestId") === id && value(d,"requesterUid") === a.uid && value(d,"targetUid") === c.uid);
    check(value(d,"requesterCardId") === a.cardId && value(d,"targetCardId") === c.cardId);
    check(integer(d,"creditsCharged") === "500" && value(d,"chargePolicy") === "KRW_500_FINAL_V1");
    check(timestamp(d,"requestedAt"));
    requests.set(id,d);
  });
  const incoming = await related("contactRequests","targetUid",2,(d, id) => {
    check(requests.get(id)?.updateTime === d.updateTime && requests.has(id));
  },false);
  check(incoming.length === requests.size);
  const charges = await related("creditLedger","uid",2,(d,key) => {
    exactFields(d,"uid targetUid requestId entryType idempotencyKey delta balanceAfter createdAt");
    const id = value(d,"requestId");
    check(requests.has(id) && key === "req_" + id && value(d,"idempotencyKey") === key);
    check(value(d,"entryType") === "CONTACT_REQUEST_FEE" && integer(d,"delta") === "-500");
    check(value(d,"uid") === a.uid && value(d,"targetUid") === c.uid);
    check(timestamp(d,"createdAt") === timestamp(requests.get(id),"requestedAt"));
  });
  check(charges.length === requests.size);
  charges.sort((x,y) => Number(integer(y,"balanceAfter")) - Number(integer(x,"balanceAfter")));
  let pending, approved;
  for (const [i, charge] of charges.entries()) {
    const id = value(charge,"requestId");
    const request = requests.get(id);
    const status = value(request,"status");
    check(integer(charge,"balanceAfter") === String(9500 - i * 500));
    check(status === "PENDING" || status === (i === 0 ? "REJECTED" : "APPROVED"));
    if (status === "PENDING") {
      check(i === charges.length - 1 && request.fields.respondedAt.nullValue === null);
      pending = id;
    } else {
      check(timestamp(request,"respondedAt"));
      if (status === "APPROVED") approved = id;
    }
  }
  exactFields(wallet, charges.length ? "uid testFixture balance updatedAt" : "uid testFixture balance");
  check(integer(wallet,"balance") === String(10000 - 500 * charges.length));
  if (charges.length) check(timestamp(wallet,"updatedAt") === timestamp(charges.at(-1),"createdAt"));
  const pointer = found.get(lockPath);
  if (pending) {
    exactFields(pointer, "requestId");
    check(value(pointer,"requestId") === pending);
  } else check(!pointer);
  return approved;
}

async function plan(rows, db, transaction, modified, withTestWallet = false) {
  const ids = rows.map(r => r.uid);
  const cards = new Map(rows.map(r => [r.uid, r.cardId]));
  const paths = ids.flatMap(uid => [
    "users/" + uid, "wallets/" + uid, "radarPresence/" + uid, "radarCooldown/" + uid, "playAccounts/" + uid,
    ...consents.map(c => "users/" + uid + "/consents/" + c),
    ...(cards.get(uid) ? ["publicCards/" + cards.get(uid), "privateContacts/" + cards.get(uid)] : []),
  ]);
  let lockPath;
  if (withTestWallet) {
    check(rows.length === 3 && rows.every(r => r.cardId));
    lockPath = "contactRequestPairs/" + [ids[0], ids[2]].sort().join("__");
    paths.push(lockPath);
  }
  const found = new Map();
  const writes = [];
  function include(doc) {
    check(doc.updateTime && Math.abs(Date.parse(doc.createTime) - modified) < 3600000);
    writes.push({ delete: doc.name, currentDocument: { updateTime: doc.updateTime } });
  }
  const result = await db(documents + ":batchGet", { documents: paths.map(p => documents + "/" + p), transaction });
  for (const item of result) {
    const name = item.found?.name || item.missing;
    const key = name.slice(documents.length + 1);
    check(paths.includes(key) && name === documents + "/" + key && !found.has(key));
    found.set(key, item.found);
  }
  check(found.size === paths.length);
  for (const [i, { uid, cardId }] of rows.entries()) {
    if (!withTestWallet || i !== 0) check(!found.get("wallets/" + uid));
    const user = found.get("users/" + uid);
    const label = "TagMe QA " + "ABC"[i];
    if (!cardId) {
      // Failure between Auth signup and creating the profile.
      check(!user && ![...found].some(([k,doc]) => doc && k.includes("/" + uid)));
      continue;
    }
    check(value(user, "primaryCardId") === cardId && value(user, "displayName") === label);
    const pub = found.get("publicCards/" + cardId);
    const priv = found.get("privateContacts/" + cardId);
    check(value(pub,"ownerUid") === uid && value(priv,"ownerUid") === uid);
    check(value(pub,"name") === label && value(pub,"company") === "Synthetic QA" && pub.fields.isPrimary.booleanValue === true);
    check(priv.fields.encryptionVersion.integerValue === "1" && value(priv,"encryptedContact"));
    for (const c of consents) check(value(found.get("users/" + uid + "/consents/" + c), "consentType") === c);
    const radar = found.get("radarPresence/" + uid);
    if (radar) check(value(radar, "cardId") === cardId);
    const play = found.get("playAccounts/" + uid);
    if (play) check(i === 0 && /^[a-f0-9]{64}$/.test(value(play, "account")));
  }
  for (const doc of found.values()) if (doc) include(doc);

  async function related(collectionId, fieldPath, limit, validate, remove = true) {
    const fieldFilter = { field: { fieldPath }, op: collectionId === "connections" ? "ARRAY_CONTAINS_ANY" : "IN",
      value: { arrayValue: { values: ids.map(stringValue => ({ stringValue })) } } };
    const result = await db(documents + ":runQuery", { transaction, structuredQuery: {
      from: [{ collectionId }], where: { fieldFilter }, limit: limit + 1,
    }});
    const docs = result.filter(row => row.document).map(row => row.document);
    check(docs.length <= limit);
    for (const doc of docs) {
      const suffix = doc.name.slice((documents + "/" + collectionId + "/").length);
      check(doc.name === documents + "/" + collectionId + "/" + suffix && /^[0-9a-zA-Z_-]+$/.test(suffix));
      validate(doc, suffix);
      if (remove) include(doc);
    }
    return docs;
  }
  const indexes = await related("registrationOwners", "uid", rows.length, (d, key) => {
    check(/^[a-f0-9]{64}$/.test(key) && cards.get(value(d, "uid")));
  });
  check(rows.every(r => !r.cardId || indexes.filter(d => value(d, "uid") === r.uid).length === 1));
  const neighbors = (a, b) => cards.get(a) && cards.get(b) && Math.abs(ids.indexOf(a) - ids.indexOf(b)) === 1;
  const approved = withTestWallet && await verifyTestWallet(rows,found,related,lockPath);
  let viaRequest = false;
  await related("connections", "participantUids", approved ? 3 : 2, (d, key) => {
    const a = value(d, "userAUid"), b = value(d, "userBUid");
    check(a < b && key === a + "__" + b);
    if (!neighbors(a,b)) {
      check(approved && !viaRequest && key === [ids[0],ids[2]].sort().join("__"));
      check(value(d,"viaContactRequestId") === approved && value(d,"status") === "MUTUAL");
      check(d.fields.aTaggedB?.booleanValue === true && d.fields.bTaggedA?.booleanValue === true && timestamp(d,"mutualAt"));
      viaRequest = true;
    } else check(!d.fields.viaContactRequestId);
    check(value(d,"aCardId") === cards.get(a) && value(d,"bCardId") === cards.get(b));
    const pair = d.fields.participantUids.arrayValue.values;
    check(pair.length === 2 && pair[0].stringValue === a && pair[1].stringValue === b);
  });
  check(viaRequest === !!approved);
  await related("qrSessions","ownerUid",4,(d,key) => {
    const owner = value(d,"ownerUid"), viewer = value(d,"consumedBy");
    check(/^[a-f0-9-]{36}$/.test(key) && value(d,"format") === "share/v1");
    check(cards.get(owner) && cards.get(owner) === value(d,"cardId") && (!viewer || neighbors(owner, viewer)));
  });
  check(new Set(writes.map(w => w.delete)).size === writes.length);
  return writes;
}

async function main() {
  const args = process.argv.slice(2);
  const withTestWallet = args.at(-1) === "--with-test-wallet";
  if (withTestWallet) args.pop();
  check(args[0] === "--project" && args[1] === project && (args.length === 2 || (args.length === 3 && args[2] === "--apply")));
  const apply = args.length === 3;
  check(process.cwd() === root && JSON.parse(fs.readFileSync(".firebaserc","utf8")).projects.staging === project);
  phase = "manifest";
  const stat = fs.lstatSync(manifest);
  check(stat.isFile() && stat.size <= 1024 && !fs.existsSync(manifest + ".tmp"));
  const raw = fs.readFileSync(manifest,"utf8");
  const rows = parseManifest(raw);
  const unchanged = () => check(fs.readFileSync(manifest,"utf8") === raw && !fs.existsSync(manifest + ".tmp"));
  if (rows.length) {
    phase = "CLI sign-in";
    const { db, identity } = await clients();
    phase = "disposable account guard";
    const emails = await inspect(rows, identity, stat.mtimeMs);
    phase = "Firestore snapshot";
    const { transaction } = await db(documents + ":beginTransaction", { options: apply ? {readWrite:{}} : {readOnly:{}} });
    check(transaction);
    let committed = false;
    try {
      phase = "document guards";
      const writes = await plan(rows, db, transaction, stat.mtimeMs, withTestWallet);
      console.log(apply ? "PLAN" : "DRY RUN", "accounts", rows.length, "documents", writes.length);
      if (!apply) return;
      unchanged();
      phase = "version-checked commit";
      await db(documents + ":commit", { writes, transaction });
      committed = true;
      phase = "document removal verification";
      if (writes.length) {
        const result = await db(documents + ":batchGet", { documents: writes.map(w => w.delete) });
        check(result.length === writes.length && result.every(x => x.missing));
      }
    } finally {
      if (!committed) await db(documents + ":rollback", { transaction });
    }
    // Identity Toolkit cannot participate in a Firestore transaction.
    // Recheck the account immediately before each irreversible operation.
    phase = "remove and verify disposable identities";
    for (const [i, row] of rows.entries()) {
      unchanged();
      check((await inspect([row], identity, stat.mtimeMs))[0] === emails[i]);
      await identity(identityPath + "delete", {localId: row.uid});
    }
    const remaining = await identity(identityPath + "lookup", {localId: rows.map(r => r.uid)});
    check(!remaining.users?.length);
  }
  if (apply) {
    phase = "archive completed manifest";
    unchanged();
    fs.renameSync(manifest, manifest + "." + randomUUID() + ".done");
    console.log("Verified cleanup for", rows.length, "disposable accounts");
  } else if (!rows.length) console.log("DRY RUN no fixtures");
}

if (require.main === module) main().catch(e => {
  console.error("Cleanup stopped at", phase, Number.isInteger(e?.status) ? e.status : "");
  process.exitCode = 1;
});
module.exports = { parseManifest, inspect, plan };
