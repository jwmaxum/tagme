import assert from "node:assert/strict";
import test from "node:test";
import {
  decryptContactPayload,
  encryptContactPayload,
  signQrToken,
  verifyQrToken,
} from "../crypto";

const TEST_AES_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const TEST_HMAC_SECRET = "tagme-unit-test-hmac-secret-key-at-least-32-chars";

test("encryptContactPayload & decryptContactPayload round-trip sensitive contact data", () => {
  const original = {
    phone: "010-9876-5432",
    email: "minji.lee@horizonvc.kr",
    website: "https://horizonvc.kr",
    address: "경기도 성남시 분당구 판교역로 235",
  };

  const encrypted = encryptContactPayload(original, TEST_AES_KEY);
  assert.notEqual(encrypted, JSON.stringify(original));
  assert.ok(!encrypted.includes("010-9876-5432"));

  const decrypted = decryptContactPayload(encrypted, TEST_AES_KEY);
  assert.deepEqual(decrypted, original);
});

test("decryptContactPayload rejects tampered ciphertext", () => {
  const encrypted = encryptContactPayload(
    { phone: "010-1111-2222", email: "a@b.co" },
    TEST_AES_KEY
  );
  const tampered = encrypted.slice(0, -4) + "AAAA";
  assert.throws(() => decryptContactPayload(tampered, TEST_AES_KEY));
});

test("signQrToken & verifyQrToken validate signature and expiration", () => {
  const now = 1_760_000_000;
  const claims = {
    v: 1 as const,
    tokenId: "tok_123",
    cardId: "card_alice",
    ownerUid: "uid_alice",
    locationTag: "서울 코엑스 · 스타트업 페어",
    iat: now,
    exp: now + 3600,
  };

  const token = signQrToken(claims, TEST_HMAC_SECRET);
  const verified = verifyQrToken(token, TEST_HMAC_SECRET, now + 60);
  assert.deepEqual(verified, claims);

  // Tampered signature must fail
  assert.throws(() => verifyQrToken(token + "x", TEST_HMAC_SECRET, now + 60));

  // Expired token must fail
  assert.throws(() => verifyQrToken(token, TEST_HMAC_SECRET, now + 7200));
});
