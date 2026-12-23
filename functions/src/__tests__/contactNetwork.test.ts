import assert from "node:assert/strict";
import test from "node:test";
import { Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { CURRENT_POLICY_VERSION, MANDATORY_CONSENTS } from "../config";
import { nextExchange } from "../qrPolicy";
import {
  debit, eligiblePair, NetworkReader, networkCommand, publicSummary,
  receivesRequests, requestCost, requestRecord, walletBalance,
} from "../contactNetworkPolicy";

const send = {
  action: "requestContact", targetUid: "carol", targetCardId: "c1", requesterCardId: "a1", expectedCredits: 500, acceptedPolicy: "KRW_500_FINAL_V1",
};
test("network accepts only explicit commands, valid IDs and the displayed price", () => {
  assert.ok(networkCommand.safeParse(send).success);
  for (const command of [
    {...send, acceptedPolicy:undefined}, { ...send, requesterUid: "bob" }, {...send, expectedCredits: undefined}, { ...send, targetUid: "a/b" },
    {...send, expectedCredits: -1}, {...send, expectedCredits: 1.5}, {...send, expectedCredits: 1001},
    {action:"network", uid:"carol"}, {action:"respondContact",requestId:"ok1",decision:"REJECT", amount:99},
  ]) assert.equal(networkCommand.safeParse(command).success, false);
  const row = { ...send, requestId:"abc", requesterUid:"alice", status:"PENDING", creditsCharged:100 };
  assert.equal(requestRecord("abc",row)?.creditsCharged,100);
  assert.equal(requestRecord("other", row),null);
  assert.equal(requestRecord("abc", {...row,creditsCharged: -1}),null);
  assert.equal(requestRecord("abc", {...row,requesterUid:"carol"}),null);
});

test("second-degree summaries exclude private fields and require an active canonical opt-in", () => {
  const data = { name:"Carol", title:"Engineer", phone:"private", email:"private", contact:{}, locationTag:"private",
    bridgeUids:["bob"], uid:"not-carol", allowSecondDegreeUnlock:true };
  const choice = {consentType:"SECOND_DEGREE_CONTACT_UNLOCK",policyVersion:CURRENT_POLICY_VERSION,accepted:true};
  assert.deepEqual(publicSummary("carol","c1",data), {
    uid:"carol", cardId:"c1", name:"Carol", title:"Engineer", alternateName:null, company:"",
  });
  assert.ok(receivesRequests(data,choice));
  assert.ok(!receivesRequests({...data,allowSecondDegreeUnlock:false},choice));
  assert.ok(!receivesRequests(data,{...choice,policyVersion:"old"}));
  assert.ok(!receivesRequests(data,{...choice,accepted:false}));
  assert.ok(!receivesRequests(data));
});

test("invalid wallets, stale prices and insufficient balances cannot cause an unexpected charge", () => {
  assert.equal(requestCost(),500);
  assert.equal(requestCost({requestCreditCost:0}),500);
  assert.equal(requestCost({requestCreditCost:999}),500);
  assert.equal(walletBalance("alice"),0);
  assert.equal(debit(0,0,0),0);
  assert.equal(debit(200,100,100),100);
  assert.throws(()=>debit(200,100,50), {code:"aborted"});
  assert.throws(()=>debit(50,100,100), {code:"failed-precondition"});
  for (const row of [{uid:"bob",balance:200},{balance:-1},{balance:0.1},{balance:"500"}]) {
    assert.throws(()=>walletBalance("alice",row));
  }
});

const when = Timestamp.fromMillis(12345);
function mutual(one:string, oneId:string, two:string, twoId:string) {
  const first = nextExchange(one,oneId,two,twoId);
  return {...nextExchange(two,twoId,one,oneId,first), mutualAt:when};
}
test("an existing mutual or directly saved card cannot be charged a second time", () => {
  const direct = {...nextExchange("alice","a1","carol","c1"), aSavedAt:when};
  assert.ok(!eligiblePair("alice","a1","carol","c1",direct));
  assert.ok(eligiblePair("carol","c1","alice","a1",direct));
  assert.ok(!eligiblePair("alice","a1","carol","c1",mutual("alice","a1","carol","c1")));
  assert.ok(!eligiblePair("alice","a1","carol","c1",{...direct,status:"REVOKED"}));
});

// In-memory snapshot of the same read interfaces used by both discovery and approval.
function fixture() {
  const rows = new Map<string,Record<string,unknown>>();
  for (const uid of ["alice","bob","carol"]) {
    const id = uid[0]+"1";
    rows.set("users/"+uid,{primaryCardId:id,consentsAccepted:true,allowSecondDegreeUnlock:true});
    rows.set("publicCards/"+id,{name:uid,isPrimary:true,ownerUid:uid});
    rows.set("privateContacts/"+id,{ownerUid:uid,encryptionVersion:1,encryptedContact:"sealed"});
    for (const type of [...MANDATORY_CONSENTS,"SECOND_DEGREE_CONTACT_UNLOCK"]) {
      rows.set(`users/${uid}/consents/${type}`,{consentType:type,policyVersion:CURRENT_POLICY_VERSION,accepted:true});
    }
  }
  rows.set("alice__bob",mutual("alice","a1","bob","b1"));
  rows.set("bob__carol",mutual("bob","b1","carol","c1"));
  const snapshot = (id:string) => ({
    id, data:()=>rows.get(id), exists:rows.has(id), get:(field:string)=>rows.get(id)?.[field],
  });
  const db = {
    doc:(path:string)=>({path,collection:(sub:string)=>({doc:(id:string)=>({path:path+"/"+sub+"/"+id})})}),
    collection:()=>({where:(_key:string,_op:string,uid:string)=>uid}),
  } as unknown as Firestore;
  const tx = {
    getAll:async (...refs:{path:string}[])=>refs.map(ref=>snapshot(ref.path)),
    get:async (uid:string)=>({docs:[...rows].filter(([,data])=>
      Array.isArray(data.participantUids) && data.participantUids.includes(uid)).map(([id])=>snapshot(id))}),
  } as unknown as Transaction;
  return {rows,graph:new NetworkReader(db,tx)};
}

test("discovery and approval both verify a real, current, unblocked mutual bridge",async ()=>{
  const {graph} = fixture();
  const alice = await graph.member("alice");
  const carol = await graph.member("carol");
  assert.ok(alice && carol);
  await graph.requireBridge(alice,carol);
  assert.deepEqual([...(await graph.visibleNetwork(alice)).seconds.keys()],["carol"]);
  for (const [key,value] of [
    ["alice__bob",nextExchange("alice","a1","bob","b1")],
    ["bob__carol",mutual("bob","stale","carol","c1")],
    ["users/bob/blocks/alice",{}], ["users/carol/blocks/bob",{}], ["users/alice/blocks/carol",{}],
    ["users/bob/consents/NETWORK_SHARING",{accepted:false}],
    ["publicCards/b1",{isPrimary:true,ownerUid:"other",name:"other"}],
  ] as const) {
    const stale = fixture();
    stale.rows.set(key,value);
    await assert.rejects(stale.graph.requireBridge(alice,carol),{code:"permission-denied"});
    assert.equal((await stale.graph.visibleNetwork(alice)).seconds.size,0);
  }
});
