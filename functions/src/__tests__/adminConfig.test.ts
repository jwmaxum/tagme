import assert from "node:assert/strict";
import test from "node:test";
import {
  clampAndValidateRequestCredits,
  formatPointsKrw,
} from "../adminConfig";

test("clampAndValidateRequestCredits enforces 0..1000 integer bounds", () => {
  assert.equal(clampAndValidateRequestCredits(0), 0);
  assert.equal(clampAndValidateRequestCredits(100), 100);
  assert.equal(clampAndValidateRequestCredits(1000), 1000);

  assert.throws(() => clampAndValidateRequestCredits(-1));
  assert.throws(() => clampAndValidateRequestCredits(1001));
  assert.throws(() => clampAndValidateRequestCredits(12.5));
  assert.throws(() => clampAndValidateRequestCredits("100"));
});

test("formatPointsKrw uses KRW and one point per won", () => {
  assert.equal(formatPointsKrw(0), "₩0");
  assert.equal(formatPointsKrw(1), "₩1");
  assert.equal(formatPointsKrw(100), "₩100");
  assert.equal(formatPointsKrw(1000), "₩1,000");
});
