import test from "node:test";
import assert from "node:assert/strict";
import { contactCommand, contactRequestError, readDirectory, responseStatus } from "../contactNetwork.ts";
import { exchange } from "../../i18n/exchange.ts";

const candidate = { uid: "peer", cardId: "peer-card", name: "陳慧", alternateName: "Hui", company: "TagMe" };
const request = { ...candidate, requestId: "request-1", status: "PENDING" };
const fixture = {
  candidates: [candidate], incoming: [request, { ...request, requestId: "past", status: "APPROVED" }],
  outgoing: [{ ...request, requestId: "sent" }], balance: 1000, cost: 500,
};

test("directory never retains private contact, location, mutual member or payment information", () => {
  const untrusted = { ...candidate, email: "hidden@example.test", phone: "hidden", address: "hidden",
    locationTag: "hidden", bridgeUids: ["hidden"] };
  const data = readDirectory({ ...fixture, candidates: [untrusted], balanceOwner: "hidden" });
  assert.deepEqual(data.candidates, [{ ...candidate, title: null }]);
  assert.doesNotMatch(JSON.stringify(data), /hidden/);
  assert.equal(data.incoming[1].status, "APPROVED");
});

test("only the reviewed candidate can be requested, with a confirmed final 500-point price", () => {
  for (const cost of [0, 10, 499, 501]) {
    const old = readDirectory({ ...fixture, cost });
    assert.throws(() => contactCommand(old, old.candidates[0], "REQUEST", "own-card"));
  }
  for (const cost of [500]) {
    const data = readDirectory({ ...fixture, cost });
    const cmd = contactCommand(data, data.candidates[0], "REQUEST", "own-card");
    assert.deepEqual(cmd, { action: "requestContact", targetUid: "peer", targetCardId: "peer-card",
      requesterCardId: "own-card", expectedCredits: cost, acceptedPolicy: "KRW_500_FINAL_V1" });
    assert.equal(responseStatus(cmd, request), "PENDING");
    assert.throws(() => contactCommand(data, { ...data.candidates[0] }, "REQUEST", "own-card"));
    assert.throws(() => contactCommand(data, data.outgoing[0], "REQUEST", "own-card"));
  }
  const low = readDirectory({ ...fixture, balance: 9 });
  assert.throws(() => contactCommand(low, low.candidates[0], "REQUEST", "own-card"));
});

test("only a pending incoming request can be approved or declined, even with no credits", () => {
  const data = readDirectory({ ...fixture, balance: 0 });
  for (const decision of ["APPROVE", "REJECT"] as const) {
    const cmd = contactCommand(data, data.incoming[0], decision, "own-card");
    assert.deepEqual(cmd, { action: "respondContact", requestId: "request-1", decision });
    const status = decision === "APPROVE" ? "APPROVED" : "REJECTED";
    assert.equal(responseStatus(cmd, { requestId: "request-1", status }), status);
    assert.throws(() => responseStatus(cmd, { requestId: "other", status }));
    assert.throws(() => responseStatus(cmd, { requestId: "request-1", status: "untrusted" }));
    for (const item of [data.incoming[1], data.outgoing[0], data.candidates[0]]) {
      assert.throws(() => contactCommand(data, item, decision, "own-card"));
    }
  }
});

test("malformed profiles, request status, and quotes fail closed", () => {
  for (const fields of [
    { candidates: [{}] }, { incoming: [candidate] }, { outgoing: null }, { cost: -1 },
    { cost: 1.5 }, { balance: "50" }, { balance: Infinity }, { incoming: [{ ...request, status: "UNKNOWN" }] },
  ]) assert.throws(() => readDirectory({ ...fixture, ...fields }));
  assert.throws(() => responseStatus({ action: "network" }, request));
});

test("conflict and connection errors are translated without exposing raw server messages", () => {
  for (const code of ["aborted", "failed-precondition", "already-exists", "not-found", "permission-denied",
    "resource-exhausted", "internal"]) {
    const key = contactRequestError({ code: "functions/" + code, message: "private" });
    assert.doesNotMatch(key, /private/);
    assert.ok(Object.hasOwn(exchange, key));
  }
});
