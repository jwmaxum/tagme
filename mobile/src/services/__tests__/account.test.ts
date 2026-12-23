import assert from "node:assert/strict";
import test from "node:test";
import type { ConsentState, UserCard } from "../../types/domain";
import {
  AccountInputError, CONSENT_TYPES, POLICY_VERSION, cardDocuments,
  readCard, readConsents, validateConsents,
} from "../accountModel.ts";

const consents: ConsentState = {
  TERMS_OF_SERVICE: true,
  PRIVACY_POLICY: true,
  NETWORK_SHARING: true,
  SECOND_DEGREE_CONTACT_UNLOCK: false,
  LOCATION_TAGGING: false,
};
const card: UserCard = {
  id: "card1",
  ownerId: "owner",
  name: "김태그",
  company: "예시 회사",
  title: "개발자",
  department: "연구팀",
  phone: "010-0000-0000",
  email: "tag@example.com",
  website: "https://example.com",
  address: "서울",
  locationTag: "전시장",
  isPrimary: true,
  updatedAtIso: "2026-12-18T00:00:00.000Z",
};

test("enrollment requires actual boolean decisions and all mandatory consents", () => {
  validateConsents(consents);
  for (const type of ["PRIVACY_POLICY", "NETWORK_SHARING", "TERMS_OF_SERVICE"]) {
    assert.throws(() => validateConsents({ ...consents, [type]: false }), AccountInputError);
  }
  assert.throws(
    () => validateConsents({ ...consents, LOCATION_TAGGING: "false" } as unknown as ConsentState),
    AccountInputError
  );
});

test("missing, expired, mismatched or withdrawn consents cannot restore a session", () => {
  const records = Object.fromEntries(CONSENT_TYPES.map((type) => [type, {
    consentType: type, policyVersion: POLICY_VERSION, accepted: consents[type],
  }]));
  assert.deepEqual(readConsents(records), consents);
  const original = records.PRIVACY_POLICY;
  for (const changed of [
    undefined,
    { ...original, policyVersion: "previous" },
    { ...original, consentType: "TERMS_OF_SERVICE" },
    { ...original, accepted: false },
  ]) {
    const withHistory = { ...records, PRIVACY_POLICY: changed, historical: original };
    assert.equal(readConsents(withHistory), null);
  }
});

test("card projection separates private contact fields and honors location withdrawal", () => {
  const input = { ...card, locationLat: 37.5, locationLng: 127.1, admin: true };
  const { metadata, contact } = cardDocuments(input, false);
  assert.deepEqual(metadata, {
    name: card.name, alternateName: null, company: card.company, title: card.title, department: card.department,
    locationTag: null,
  });
  assert.deepEqual(contact, {
    phone: card.phone, email: card.email, website: card.website, address: card.address,
  });
  assert.equal(cardDocuments(input, true).metadata.locationTag, card.locationTag);
  const bare = cardDocuments({ ...card, phone: "", title: "", website: "" }, false);
  assert.equal(bare.contact.phone, null);
  assert.equal(bare.contact.website, null);
  assert.equal(bare.metadata.title, null);
});

test("card restore rejects owner mismatch, incomplete data and encrypted legacy records", () => {
  const { metadata, contact } = cardDocuments(card, true);
  const primary = { ...metadata, ownerUid: card.ownerId, isPrimary: true };
  const privateData = { ...contact, ownerUid: card.ownerId };
  assert.deepEqual(readCard(card.ownerId, card.id, primary, privateData, true, card.updatedAtIso), card);
  assert.equal(readCard(card.ownerId, card.id, primary, privateData, false, card.updatedAtIso).locationTag, undefined);
  for (const invalid of [
    undefined, { ...privateData, ownerUid: "other" }, { ...privateData, encryptedContact: "protected" },
  ]) {
    assert.throws(() => readCard(card.ownerId, card.id, primary, invalid, true, card.updatedAtIso));
  }
  assert.throws(() => readCard("other", card.id, primary, privateData, true, card.updatedAtIso));
});

test("invalid card input fails before submitting any write", () => {
  for (const patch of [
    { alternateName: "a".repeat(121) }, { alternateName: "a\nb" },
    { name: "   " }, { name: "이름\n추가" }, { company: "a".repeat(161) },
    { website: "javascript:void(0)" }, { website: "https://user@example.com" },
    { phone: "0".repeat(65) }, { email: "missing-host" }, { locationTag: "a".repeat(161) },
  ]) {
    assert.throws(() => cardDocuments({ ...card, ...patch }, true), AccountInputError);
  }
});
