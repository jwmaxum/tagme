import assert from "node:assert/strict";
import test from "node:test";
import { radar } from "../../i18n/radar.ts";
import { coarseShare, compassPoints, radarRadii, readRadar } from "../radar.ts";

test("device sends approximate coordinates only from a recent accurate foreground fix", () => {
  const fix = { timestamp:90_000, coords:{ latitude:37.123456, longitude:126.987651, accuracy:100 } };
  assert.deepEqual(coarseShare(fix,100_000), {op:"share", accepted:true, lat:37.123, lng:126.988});
  for (const bad of [{...fix, timestamp:0}, {...fix, mocked:true}, {...fix, coords:{...fix.coords, accuracy:null}},
    {...fix, coords:{...fix.coords,accuracy:700}}, {...fix, coords:{...fix.coords,longitude:NaN}}]) {
    assert.throws(() => coarseShare(bad,100_000));
  }
});

test("only directional counts are retained and session deadlines use server duration", () => {
  const group = Object.fromEntries(compassPoints.map(dir=>[dir,{first:2,second:3,secret:"hidden"}]));
  const counts = Object.fromEntries(radarRadii.map(radius=>[radius,group]));
  const row = {active:true,expiresAtMs:111_000,serverTimeMs:110_000,counts,uid:"hidden"};
  const reply = readRadar(row, 50);
  assert.equal(reply?.deadline,1050);
  assert.deepEqual(reply?.counts[500].S, {first:2,second:3});
  assert.doesNotMatch(JSON.stringify(reply), /hidden/);
  assert.equal(readRadar({active:false}, 50), null);
  for (const bad of [{...row, expiresAtMs:0}, {...row, expiresAtMs:2_000_000}, {...row, counts:{}}, undefined]) {
    assert.throws(()=>readRadar(bad, 50));
  }
});

test("radar translations keep all directional and timer placeholders", () => {
  const variables = (s:string)=>s.match(/\{\w+\}/g)?.sort() ?? [];
  for (const [key,translations] of Object.entries(radar)) {
    assert.equal(translations.length, 8);
    for (const entry of translations) {
      assert.ok(entry.trim());
      assert.deepEqual(variables(entry),variables(key));
    }
  }
});
