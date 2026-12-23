import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { registrationId, reserveSignup, claimMembership } from "../signup";
import { accountCommand } from "../accountCard";
import { getApps, initializeApp } from "firebase-admin/app";
import type { Transaction } from "firebase-admin/firestore";

test("login email index ignores case and outer whitespace and does not expose the address", () => {
  process.env.TAGME_CONTACT_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  const id = registrationId("  Hello@Example.test ");
  assert.match(id, /^[a-f0-9]{64}$/);
  assert.equal(id, registrationId("hello@example.test"));
  assert.notEqual(id, registrationId("hello+work@example.test"));
  delete process.env.TAGME_CONTACT_ENCRYPTION_KEY;
});
test("signup rejects extra data and forbids a second UID claiming the same login", async () => {
  const email = "a@example.test";
  await assert.rejects(reserveSignup({action:"reserveSignup", email, uid:"other"}), {code:"invalid-argument"});
  await assert.rejects(reserveSignup({action:"reserveSignup", email:"invalid"}), {code:"invalid-argument"});
  process.env.TAGME_CONTACT_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  if (!getApps().length) initializeApp({projectId:"demo-tagme"});
  const taken = {getAll:async()=>[{exists:true,get:()=>"winner"}, {exists:false}]} as unknown as Transaction;
  await assert.rejects(claimMembership(taken,email,"loser"),{code:"already-exists"});
  await claimMembership(taken,email,"winner");
  delete process.env.TAGME_CONTACT_ENCRYPTION_KEY;
});
test("alternate name supports Unicode and explicit deletion", () => {
  const base={action:"create",name:"陳美玲",company:"TagMe",consents:{
    TERMS_OF_SERVICE:true, PRIVACY_POLICY:true, NETWORK_SHARING:true,
    SECOND_DEGREE_CONTACT_UNLOCK:false, LOCATION_TAGGING:false,
  }};
  for(const alternateName of [null, "  ", undefined, " Mei Chen ", "مريم", "山田 花子"]) {
    const result=accountCommand.parse({...base,alternateName});
    assert.ok(result.action==="create");
    assert.equal(result.alternateName,alternateName?.trim()||null);
  }
  for(const alternateName of [123, "a\nb", "a".repeat(121)]) {
    assert.equal(accountCommand.safeParse({...base,alternateName}).success,false);
  }
});
