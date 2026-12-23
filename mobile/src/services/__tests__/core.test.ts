import assert from "node:assert/strict";
import test from "node:test";
import { parseBusinessCardText } from "../cardOcrParser.ts";
import {
  computeMutualNetworkGraph,
  createInitialDemoState,
} from "../networkGraphService.ts";
import { buildCardQrUri, buildVCard30, parseCardQrUri } from "../qrPayloadService.ts";
import {
  bearingDegrees,
  bearingToCardinal,
  buildDirectionalRadar,
  formatCreditsUsd,
} from "../proximityRadarService.ts";

test("parseBusinessCardText extracts Korean business card fields accurately", () => {
  const sample = [
    "넥스트웨이브 AI (주)",
    "한지훈 | CTO",
    "AI 플랫폼 본부",
    "M. +82 10-4821-9034",
    "E. Jihoon.Han@NextWave-AI.kr",
    "www.nextwave-ai.kr",
    "서울특별시 강남구 테헤란로 427 위워크타워 12층",
  ].join("\n");

  const parsed = parseBusinessCardText(sample);
  assert.equal(parsed.name, "한지훈");
  assert.equal(parsed.title, "CTO");
  assert.equal(parsed.department, "AI 플랫폼 본부");
  assert.equal(parsed.company, "넥스트웨이브 AI (주)");
  assert.equal(parsed.phone, "010-4821-9034");
  assert.equal(parsed.email, "jihoon.han@nextwave-ai.kr");
  assert.equal(parsed.website, "https://www.nextwave-ai.kr");
  assert.ok(parsed.address.includes("테헤란로 427"));
  assert.equal(parsed.confidence, 1);
});

test("buildCardQrUri & parseCardQrUri preserve card identity and location tag", () => {
  const { directory } = createInitialDemoState();
  const card = directory.uid_alice.card;

  const uri = buildCardQrUri(card);
  const parsed = parseCardQrUri(uri);
  assert.ok(parsed);
  assert.equal(parsed.cardId, card.id);
  assert.equal(parsed.ownerUid, card.ownerId);
  assert.equal(parsed.name, card.name);
  assert.equal(parsed.locationTag, card.locationTag);

  const vcard = buildVCard30(card);
  assert.ok(vcard.includes("BEGIN:VCARD"));
  assert.ok(vcard.includes(`FN:${card.name}`));
  assert.ok(vcard.includes(`TEL;TYPE=CELL:${card.phone}`));
});

test("computeMutualNetworkGraph enforces mutual-overlap-only 2nd-degree discovery, contact masking, and bilateral blocks", () => {
  const { myUid, directory, edges } = createInitialDemoState();

  const graph = computeMutualNetworkGraph({
    viewerUid: myUid,
    directory,
    edges,
    blocks: [],
    unlockedTargetUids: new Set(),
  });

  // 1st-degree: Bob and Dave
  const firstUids = graph.firstDegree.map((n) => n.uid).sort();
  assert.deepEqual(firstUids, ["uid_bob", "uid_dave"]);

  // 2nd-degree: Charlie (2 bridges: Bob & Dave), Hana (1 bridge: Bob), Minsu (1 bridge: Bob)
  // 3rd-degree stranger MUST NOT appear
  const secondUids = graph.secondDegree.map((n) => n.uid);
  assert.deepEqual(secondUids, ["uid_charlie", "uid_minsu", "uid_hana"]);

  const charlie = graph.secondDegree[0];
  assert.equal(charlie.mutualCount, 2);
  assert.equal(charlie.isUnlocked, false);
  // Locked 2nd-degree MUST NEVER expose raw phone or email
  assert.equal(charlie.unlockedPhone, undefined);
  assert.equal(charlie.unlockedEmail, undefined);

  // Unlocking Charlie exposes contact cleanly
  const unlockedGraph = computeMutualNetworkGraph({
    viewerUid: myUid,
    directory,
    edges,
    blocks: [],
    unlockedTargetUids: new Set(["uid_charlie"]),
  });
  const unlockedCharlie = unlockedGraph.secondDegree.find((n) => n.uid === "uid_charlie")!;
  assert.equal(unlockedCharlie.isUnlocked, true);
  assert.equal(unlockedCharlie.unlockedPhone, "010-9876-5432");
  assert.equal(unlockedCharlie.unlockedEmail, "minji.lee@horizonvc.kr");

  // Blocking Bob removes Bob from 1st-degree AND removes Hana (who was only reachable via Bob)
  // while keeping Charlie via Dave (1 bridge remaining)
  const blockedGraph = computeMutualNetworkGraph({
    viewerUid: myUid,
    directory,
    edges,
    blocks: [
      {
        blockerUid: myUid,
        blockedUid: "uid_bob",
        createdAtIso: "2026-12-17T06:30:00.000Z",
      },
    ],
    unlockedTargetUids: new Set(),
  });
  assert.deepEqual(
    blockedGraph.firstDegree.map((n) => n.uid),
    ["uid_dave"]
  );
  assert.deepEqual(
    blockedGraph.secondDegree.map((n) => n.uid),
    ["uid_charlie"]
  );
  assert.equal(blockedGraph.secondDegree[0].mutualCount, 1);
});

test("buildDirectionalRadar groups 1st & 2nd degree into N/S/E/W sorted nearest-first and formats 1 cent = 1 Credit", () => {
  const { myUid, directory, edges } = createInitialDemoState();
  const graph = computeMutualNetworkGraph({
    viewerUid: myUid,
    directory,
    edges,
    blocks: [],
    unlockedTargetUids: new Set(),
  });

  const viewerPos = {
    lat: directory[myUid].card.locationLat!,
    lng: directory[myUid].card.locationLng!,
  };

  assert.equal(bearingToCardinal(bearingDegrees(viewerPos, { lat: viewerPos.lat + 0.01, lng: viewerPos.lng })), "N");
  assert.equal(bearingToCardinal(bearingDegrees(viewerPos, { lat: viewerPos.lat - 0.01, lng: viewerPos.lng })), "S");
  assert.equal(bearingToCardinal(bearingDegrees(viewerPos, { lat: viewerPos.lat, lng: viewerPos.lng + 0.01 })), "E");
  assert.equal(bearingToCardinal(bearingDegrees(viewerPos, { lat: viewerPos.lat, lng: viewerPos.lng - 0.01 })), "W");

  const radar = buildDirectionalRadar({
    viewerPosition: viewerPos,
    firstDegree: graph.firstDegree,
    secondDegree: graph.secondDegree,
  });

  // North has Bob (~650m, 1st-degree) closer than Minsu (~3.4km, 2nd-degree)
  assert.equal(radar.buckets.N.length, 2);
  assert.equal(radar.buckets.N[0].uid, "uid_bob");
  assert.equal(radar.buckets.N[1].uid, "uid_minsu");
  assert.ok(radar.buckets.N[0].distanceMeters < radar.buckets.N[1].distanceMeters);
  assert.equal(radar.buckets.N[0].isContactAvailable, true);
  assert.equal(radar.buckets.N[1].isContactAvailable, false);
  assert.equal(radar.buckets.N[1].phone, undefined);

  // South has Charlie, East has Hana, West has Dave
  assert.equal(radar.buckets.S[0].uid, "uid_charlie");
  assert.equal(radar.buckets.E[0].uid, "uid_hana");
  assert.equal(radar.buckets.W[0].uid, "uid_dave");
  assert.equal(radar.totalNearby, 5);

  // 1 cent = 1 Credit formatting
  assert.equal(formatCreditsUsd(0), "$0.00");
  assert.equal(formatCreditsUsd(100), "$1.00");
  assert.equal(formatCreditsUsd(1000), "$10.00");
});
