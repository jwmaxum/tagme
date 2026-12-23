// Local Firestore only. No synthetic token is accepted by the deployed callable.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { grantPlayPoints } = require("./lib/billing");
async function verify() {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
  const app = initializeApp({ projectId: "demo-tagme" });
  const db = getFirestore(app);
  const token = randomUUID(), uid = randomUUID();
  const order = {consumed:false, test:true};
  try {
    const grants = await Promise.all([grantPlayPoints(uid,token,order), grantPlayPoints(uid,token,order)]);
    assert.deepEqual(grants.map(g=>g.grantedCredits).sort((a,b)=>a-b),[0,10000]);
    assert.equal((await grantPlayPoints(uid,token,{...order,consumed:true})).grantedCredits,0);
    await assert.rejects(grantPlayPoints(randomUUID(),token,order));
    await assert.rejects(grantPlayPoints(uid,randomUUID(),{...order,consumed:true}));
    const wallet=await db.doc('wallets/'+uid).get();
    assert.equal(wallet.get('balance'),10000);
    const entries = await db.collection('creditLedger').where('uid','==',uid).get();
    assert.equal(entries.size,1);
    assert.ok(!JSON.stringify(entries.docs[0].data()).includes(token));
    console.log("PASS 10000P concurrency, replay, wrong account, consumption, ledger privacy");
  } finally { await deleteApp(app); }
}
verify().catch(e=>{console.error(e.name,e.code??"error");process.exitCode=1});
