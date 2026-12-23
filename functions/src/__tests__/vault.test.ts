import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { accountCommand } from "../accountCard";
import { readContact, readOwnContact, sealContact } from "../contactVault";

const payload = { phone: "010-0000-0000", email: "test@example.test", address: "서울", website: null };
test("encrypted fields bind the card and user; invalid data fails closed", () => {
  process.env.TAGME_CONTACT_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  const data = sealContact(payload, "a", "card1");
  assert.deepEqual(Object.keys(data).sort(), ["encryptedContact", "encryptionVersion", "ownerUid"]);
  assert.notEqual(data.encryptedContact, sealContact(payload, "a", "card1").encryptedContact);
  assert.deepEqual(readContact(data, "a", "card1"), payload);
  assert.throws(() => readContact(data, "a", "card2"));
  assert.throws(() => readContact({ ...data, ownerUid: "b" }, "b", "card1"));
  assert.throws(() => readOwnContact({ ...data, ...payload, encryptedContact: "bad" }, "a", "card1"));
  assert.throws(() => readContact({ ownerUid: "a", ...payload }, "a", "card1"));
  assert.deepEqual(readOwnContact({ ownerUid: "a", ...payload }, "a", "card1"), payload);
  assert.throws(() => readOwnContact({ ownerUid: "a", ...payload }, "b", "card1"));
  delete process.env.TAGME_CONTACT_ENCRYPTION_KEY;
});

test("account commands reject privilege fields, contact metadata and invalid permissions", () => {
  const save = { action: "save", cardId: "abc", contact: payload,
    metadata: { name: "테스트", company: "QA", title: null, department: null, locationTag: null } };
  assert.ok(accountCommand.safeParse(save).success);
  for (const cmd of [
    { ...save, ownerUid: "other" }, { ...save, cardId: "a/b" },
    { ...save, metadata: { ...save.metadata, email: payload.email } },
    { ...save, contact: { ...payload, encryptedContact: "no" } },
    { action: "load", uid: "other" },
    { action: "consent", type: "TERMS_OF_SERVICE", accepted: true },
    { action: "consent", type: "LOCATION_TAGGING", accepted: "true" },
  ]) assert.equal(accountCommand.safeParse(cmd).success, false);
});
