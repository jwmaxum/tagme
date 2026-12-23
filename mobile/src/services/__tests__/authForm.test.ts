import assert from "node:assert/strict";
import test from "node:test";
import { accountErrorMessage, agreements, canEnroll, enrollmentError, initialConsents,
  loginEmailError, scanEmailError, scanFields, validEmail } from "../authForm.ts";
import { account } from "../../i18n/account.ts";
import { locales, translator } from "../../i18n/catalog.ts";

test("enrollment requires explicit choices, never optional sharing", () => {
  assert.equal(Object.values(initialConsents).some(Boolean), false);
  const required = { ...initialConsents, TERMS_OF_SERVICE: true, PRIVACY_POLICY: true, NETWORK_SHARING: true };
  assert.equal(canEnroll(required), true);
  for (const key of ["TERMS_OF_SERVICE", "PRIVACY_POLICY", "NETWORK_SHARING"]) {
    assert.equal(canEnroll({ ...required, [key]: false }), false);
  }
});

test("email validation matches the profile format", () => {
  assert.equal(validEmail("  hello+work@example.org "), true);
  for (const value of ["", "a@b", "a b@example.org", "a@-host.com", "a..b@example.org",
    "a@example.org\n", "x".repeat(250) + "@example.org"]) {
    assert.equal(validEmail(value), false);
  }
});

test("both signup paths require the same name, email and password confirmation, not a company", () => {
  const password = "x".repeat(9);
  const email = "demo@example.org";
  for (const scan of [{}, { scanProof: "scan" }]) {
    const profile = { name: "Example", company: "", ...scan };
    const credentials = { password, confirmation: password };
    assert.equal(enrollmentError(profile, email, credentials), "");
    assert.ok(enrollmentError({ ...profile, name: " " }, email, credentials));
    assert.ok(enrollmentError(profile, "bad", credentials));
    assert.ok(enrollmentError(profile, email, { password, confirmation: "" }));
    assert.ok(enrollmentError(profile, email, { password, confirmation: password + " " }));
    assert.ok(enrollmentError(profile, email, { password: "short", confirmation: "short" }));
    assert.ok(enrollmentError(profile, email, { password: " ".repeat(9), confirmation: " ".repeat(9) }));
    assert.ok(enrollmentError({ ...profile, website: "javascript:void(0)" }, email, credentials));
    assert.ok(enrollmentError({ ...profile, address: "x".repeat(501) }, email, credentials));
    assert.ok(enrollmentError({ ...profile, name: "Example\r\nName" }, email, credentials));
  }
});

test("login email change rejects the current ID, a malformed address or an empty password", () => {
  const id = "sign-in@example.org";
  const next = "personal@example.org";
  const current = "x".repeat(9);
  assert.equal(loginEmailError(id, next, current), "");
  assert.ok(loginEmailError(id, " SIGN-IN@example.org ", current));
  assert.ok(loginEmailError(id, "invalid", current));
  assert.ok(loginEmailError(id, next, ""));
});

test("scan proof is optional and device attestation never travels alone", () => {
  assert.deepEqual(scanFields(), {});
  assert.deepEqual(scanFields({ devicePhone: "test" }), {});
  assert.deepEqual(scanFields({ scanProof: "proof", devicePhone: "" }), { scanProof: "proof" });
  const scan = { scanProof: "proof", devicePhone: "attestation" };
  assert.deepEqual(scanFields({ ...scan }), scan);
});

test("a scan must match the signup ID or, on recheck, the business card email", () => {
  assert.equal(scanEmailError(" Card@example.org ", "card@example.org"), "");
  assert.ok(scanEmailError("other@example.org", "card@example.org"));
  assert.ok(scanEmailError("", ""));
  assert.ok(scanEmailError("not-an-address", "not-an-address"));
});

test("invalid login messages do not leak provider internals or distinguish unknown users", () => {
  assert.equal(accountErrorMessage({ code: "auth/user-not-found" }), accountErrorMessage({ code: "auth/wrong-password" }));
  assert.doesNotMatch(accountErrorMessage(new Error("INTERNAL")), /INTERNAL/);
});

test("signup explains duplicate email consistently for Auth and callable registration", () => {
  const duplicate = accountErrorMessage({ code: "auth/email-already-in-use" });
  assert.match(duplicate, /로그인.*비밀번호/);
  assert.equal(accountErrorMessage({ code: "functions/already-exists" }), duplicate);
  assert.match(accountErrorMessage({ code: "functions/aborted" }), /30초/);
});

test("every supported language covers consent details, accessible labels and account errors", () => {
  const errors = [
    "auth/invalid-email", "auth/email-already-in-use", "functions/aborted", "auth/weak-password",
    "auth/invalid-credential", "auth/too-many-requests", "auth/network-request-failed",
    "functions/invalid-argument", "functions/unauthenticated", "functions/permission-denied", "auth/requires-recent-login", "unknown",
  ].map((code) => accountErrorMessage({ code }));
  for (const locale of locales.slice(1)) {
    const t = translator(locale, account);
    for (const text of [...errors, ...agreements.flatMap(({ label, description }) => [label, description])]) {
      assert.ok(t(text).trim() && !/[가-힣]/.test(t(text)), `${locale} missing ${text}`);
    }
    const label = t(agreements[0].label);
    const details = t("{name} 내용", { name: label });
    assert.ok(details.includes(label));
    assert.doesNotMatch(details, /[가-힣]|\{name\}/);
  }
});

test("a callable 401 prompts retry without losing the pending enrollment", () => {
  const hint = accountErrorMessage({ code: "functions/unauthenticated" });
  assert.match(hint, /다시 시도/);
  assert.doesNotMatch(hint, /가입|다시 로그인|로그아웃/);
});
