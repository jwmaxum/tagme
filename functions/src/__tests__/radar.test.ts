import { test } from "node:test";
import assert from "node:assert/strict";
import { Timestamp } from "firebase-admin/firestore";
import { activePresence, radarCell, radarCommand, radarCounts } from "../radar";

test("GPS sharing requires explicit consent, own identity only, bounded coordinates and no client TTL", () => {
  const valid = { action:"radar", op:"share", accepted:true, lat:37.500222, lng:127.123456 };
  assert.deepEqual(radarCell(valid), { lat:37.5, lng:127.123 });
  assert.ok(radarCommand.safeParse(valid).success);
  for (const invalid of [{ ...valid, accepted:false }, { ...valid, accepted:undefined }, { ...valid, lng:-181 },
    { ...valid, lat:Infinity }, { ...valid, lat:"37.5" }, { ...valid, uid:"someone" }, { ...valid, expiresAt:1 },
    { action:"radar", op:"read", lat:1 }, { action:"radar", op:"withdraw", uid:"someone" }]) {
    assert.ok(!radarCommand.safeParse(invalid).success);
  }
  for (const op of ["withdraw","read"]) assert.ok(radarCommand.safeParse({action:"radar",op}).success);
});

test("expired, malformed, withdrawn or wrong-owner-card presence is ignored before physical cleanup", () => {
  const now = 5_000_000;
  const point = { accepted:true, cardId:"my_card", lat:37.51, lng:127.001, expiresAt:Timestamp.fromMillis(now + 900000) };
  assert.deepEqual(activePresence(point, "my_card", now), { lat:37.51, lng:127.001, expiresAtMs:now + 900000 });
  assert.equal(activePresence(point, "old_card", now), null);
  assert.equal(activePresence(point, "my_card", now+900000), null);
  for (const row of [undefined, { ...point, accepted:false }, { ...point, lat:91 },
    { ...point, expiresAt:Timestamp.fromMillis(now + 900001) }]) {
    assert.equal(activePresence(row, "my_card", now), null);
  }
});

test("radar applies exact radii, separates degrees and same-cell contacts, returns aggregates only", () => {
  const counts = radarCounts({lat:0,lng:0}, [
    {lat:0.003,lng:0,degree:"first"}, {lat:0,lng:0.002,degree:"second"},
    {lat:-0.008,lng:0,degree:"first"}, {lat:0,lng:-0.04,degree:"second"},
    {lat:0.08,lng:0,degree:"second"}, {lat:2,lng:0,degree:"first"},
    {lat:0,lng:0,degree:"second"},
  ]);
  assert.deepEqual(counts[500], {N:{first:1,second:0}, E:{first:0,second:1}, W:{first:0,second:0},
    S:{first:0,second:0}, C:{first:0,second:1}});
  assert.equal(counts[1000].S.first, 1);
  assert.equal(counts[1000].W.second, 0);
  assert.equal(counts[5000].W.second, 1);
  assert.equal(counts[5000].N.second, 0);
  assert.deepEqual(counts[10000].N, {first:1,second:1});
  assert.equal(radarCounts({lat:0,lng:179.999}, [{lat:0,lng:-179.999,degree:"first"}])[500].E.first, 1);
});
