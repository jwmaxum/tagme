import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { makeProof } from "../deviceCheck";
import { isProvenContact, lookupKey } from "../paperMatching";
import { contactKeys, paperCommand } from "../privateBook";
import { accountCommand } from "../accountCard";

test("paper discovery requires a fresh bound scan, two matching identifiers and no privilege fields", t => {
  const old = process.env.TAGME_CONTACT_ENCRYPTION_KEY;
  process.env.TAGME_CONTACT_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  t.after(() => {
    if (old === undefined) delete process.env.TAGME_CONTACT_ENCRYPTION_KEY;
    else process.env.TAGME_CONTACT_ENCRYPTION_KEY = old;
  });
  const card = { name: "Fixture", email: "biz@example.test", phone: "010-2345-6789" };
  const proof = makeProof(card.email, [card.phone], "KR");
  const same = { ...card, email: "BIZ@EXAMPLE.TEST", phone: "+82 10 2345 6789" };
  assert.ok(isProvenContact(same, proof));
  assert.equal(lookupKey(same), lookupKey(card));
  assert.match(lookupKey(card)!, /^[a-f0-9]{64}$/);
  for (const other of [{ ...card, email: "other@example.test" }, { ...card, phone: "010-3333-4444" },
    { ...card, phone: "" }, { ...card, email: "" }]) {
    assert.ok(!isProvenContact(other, proof));
    assert.notEqual(lookupKey(card), lookupKey(other));
  }
  for (const invalid of [undefined, "bogus", proof + ".", makeProof(card.email, [card.phone], "KR", 0)]) {
    assert.ok(!isProvenContact(card, invalid));
  }
  const save = { action: "savePaper", scanProof: proof, card };
  assert.ok(paperCommand.safeParse(save).success);
  assert.deepEqual(contactKeys("owner", paperCommand.parse(save).card),
    contactKeys("owner", paperCommand.parse({ ...save, card: same }).card));
  assert.ok(!paperCommand.safeParse({ ...save, ownerUid: "other" }).success);
  assert.ok(!paperCommand.safeParse({ ...save, scanProof: "x".repeat(1500) }).success);
  const pref = { action: "paperMatching", cardId: "mine", enabled: true };
  assert.ok(accountCommand.safeParse(pref).success);
  for (const invalid of [{ ...pref, enabled: "true" }, { ...pref, ownerUid: "other" }, { ...pref, verified: true }]) {
    assert.ok(!accountCommand.safeParse(invalid).success);
  }
});
