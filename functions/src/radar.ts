import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { denied, NetworkReader } from "./contactNetworkPolicy";
import { bookPeer, documentId } from "./qrPolicy";

const duration = 15 * 60_000;
const radii = [500, 1000, 5000, 10000] as const;
const coordinates = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
const command = z.object({ action: z.literal("radar") });
export const radarCommand = z.discriminatedUnion("op", [
  command.extend({ op: z.literal("withdraw") }).strict(),
  command.extend({ op: z.literal("read") }).strict(),
  command.extend({ op: z.literal("share"), accepted: z.literal(true), ...coordinates.shape }).strict(),
]);
const presence = coordinates.extend({
  accepted: z.literal(true), cardId: documentId, expiresAt: z.instanceof(Timestamp),
}).strict();
type Point = z.infer<typeof coordinates>;
type Neighbor = Point & { degree: "first" | "second" };

// Only 0.001-degree cells reach storage. No movement history or public coordinates.
export function radarCell(p: Point) {
  return { lat: Math.round(p.lat * 1000) / 1000, lng: Math.round(p.lng * 1000) / 1000 };
}

export function activePresence(raw: unknown, cardId: string, now: number) {
  const row = presence.safeParse(raw);
  if (!row.success || row.data.cardId !== cardId) return null;
  const expiresAtMs = row.data.expiresAt.toMillis();
  if (expiresAtMs <= now || expiresAtMs > now + duration) return null;
  return { ...radarCell(row.data), expiresAtMs };
}

function bucket() { return { first: 0, second: 0 }; }
function compass() { return { N: bucket(), E: bucket(), S: bucket(), W: bucket(), C: bucket() }; }
const rad = Math.PI / 180;

export function radarCounts(origin: Point, people: Neighbor[]) {
  const counts = { 500: compass(), 1000: compass(), 5000: compass(), 10000: compass() };
  const start = origin.lat * rad;
  for (const person of people) {
    const end = person.lat * rad;
    const delta = (person.lng - origin.lng) * rad;
    const h = Math.sin((end - start) / 2) ** 2 + Math.cos(start) * Math.cos(end) * Math.sin(delta / 2) ** 2;
    const meters = 12_742_000 * Math.asin(Math.sqrt(Math.min(1, h)));
    if (meters > 10000) continue;
    const bearing = Math.atan2(Math.sin(delta) * Math.cos(end),
      Math.cos(start) * Math.sin(end) - Math.sin(start) * Math.cos(end) * Math.cos(delta)) / rad;
    // Same-cell members have no reliable bearing. Avoid inflating north.
    const dir = meters < 1 ? "C" : (["N","E","S","W"] as const)[Math.floor((bearing + 405) / 90) % 4];
    for (const radius of radii) if (meters <= radius) counts[radius][dir][person.degree]++;
  }
  return counts;
}

export async function memberRadar(uid: string, data: unknown) {
  const request = radarCommand.safeParse(data);
  if (!request.success || !documentId.safeParse(uid).success) throw new HttpsError("invalid-argument", "Invalid radar request");
  const cmd = request.data;
  const db = getFirestore();
  const mine = db.collection("radarPresence").doc(uid);
  const cooldown = db.collection("radarCooldown").doc(uid);
  if (cmd.op === "withdraw") {
    // Allow immediate withdrawal even if mandatory consents were since revoked.
    await mine.delete();
    return { active: false as const };
  }

  // Ignore expired shares immediately even if the maintenance sweep fails.
  // A busy collection is drained in bounded batches on subsequent activity.
  await purgeExpiredRadar().catch(() => undefined);
  return db.runTransaction(async tx => {
    const snapshot = await tx.get(mine);
    if (cmd.op === "read" && !snapshot.exists) return { active: false as const };
    if (cmd.op === "share") {
      const until = (await tx.get(cooldown)).get("expiresAt");
      if (until instanceof Timestamp && until.toMillis() > Date.now()) {
        throw new HttpsError("resource-exhausted", "Please wait before sharing again.");
      }
    }
    const graph = new NetworkReader(db, tx);
    const me = await graph.member(uid);
    if (!me) throw denied();
    if (cmd.op === "read" && !activePresence(snapshot.data(), me.cardId, Date.now())) return { active: false as const };

    // Reuse the live membership checks and mutual, unblocked bridges. A directly
    // saved member reachable through a mutual bridge counts only as first degree.
    const { all, seconds } = await graph.visibleNetwork(me);
    const candidates = new Map<string, { cardId: string; degree: Neighbor["degree"] }>();
    for (const peer of seconds.values()) candidates.set(peer.uid, { cardId: peer.cardId, degree: "second" });
    for (const [id, edge] of all) {
      const peer = bookPeer(uid, me.cardId, id, edge);
      if (peer) candidates.set(peer.uid, { cardId: peer.cardId, degree: "first" });
    }

    const peers = [...candidates.keys()];
    const found: (Neighbor & { expiresAtMs: number })[] = [];
    for (let i = 0; i < peers.length; i += 24) {
      const refs = peers.slice(i, i + 24).map(key => db.collection("radarPresence").doc(key));
      const docs = await tx.getAll(...refs);
      await Promise.all(docs.map(async doc => {
        const peer = candidates.get(doc.id)!;
        const cell = activePresence(doc.data(), peer.cardId, Date.now());
        if (!cell || await graph.blocked(uid, doc.id) || !await graph.member(doc.id, peer.cardId)) return;
        found.push({ ...cell, degree: peer.degree });
      }));
    }
    const now = Date.now();
    const viewer = cmd.op === "share"
      ? { ...radarCell(cmd), expiresAtMs: now + duration }
      : activePresence(snapshot.data(), me.cardId, now);
    if (!viewer) return { active: false as const };
    if (cmd.op === "share") {
      tx.set(mine, { ...radarCell(viewer), accepted: true, cardId: me.cardId, expiresAt: Timestamp.fromMillis(viewer.expiresAtMs) });
      // A withdrawal must not allow rapid changes of origin to probe a peer.
      tx.set(cooldown, { expiresAt: Timestamp.fromMillis(now + 60_000) });
    }
    return {
      active: true as const, serverTimeMs: now, expiresAtMs: viewer.expiresAtMs,
      counts: radarCounts(viewer, found.filter(peer => peer.expiresAtMs > now)),
    };
  });
}

// No external scheduler required. Never delete a share renewed during cleanup.
export async function purgeExpiredRadar(): Promise<number> {
  const db = getFirestore();
  let total = 0;
  for (const name of ["radarPresence", "radarCooldown"]) {
    const expired = db.collection(name).where("expiresAt", "<=", Timestamp.now()).limit(100);
    total += await db.runTransaction(async tx => {
      const docs = await tx.get(expired);
      docs.forEach(doc => tx.delete(doc.ref));
      return docs.size;
    });
  }
  return total;
}
