import { Firestore } from "firebase-admin/firestore";
import { CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { CURRENT_POLICY_VERSION, MANDATORY_CONSENTS } from "./config";

export function requireAuthUid(request: CallableRequest): string {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError("unauthenticated", "로그인이 필요합니다.");
  }
  return uid;
}

export function canonicalPairId(uidA: string, uidB: string): {
  pairId: string;
  userAUid: string;
  userBUid: string;
} {
  const [userAUid, userBUid] = uidA < uidB ? [uidA, uidB] : [uidB, uidA];
  return {
    pairId: `${userAUid}__${userBUid}`,
    userAUid,
    userBUid,
  };
}

export async function isBilaterallyBlocked(
  db: Firestore,
  uidA: string,
  uidB: string
): Promise<boolean> {
  const [aBlocksB, bBlocksA] = await Promise.all([
    db.doc(`users/${uidA}/blocks/${uidB}`).get(),
    db.doc(`users/${uidB}/blocks/${uidA}`).get(),
  ]);
  return aBlocksB.exists || bBlocksA.exists;
}

export async function requireMandatoryConsents(
  db: Firestore,
  uid: string
): Promise<void> {
  // Historical or duplicate consents must not override a withdrawal.
  const consents = db.collection(`users/${uid}/consents`);
  const docs = await db.getAll(...MANDATORY_CONSENTS.map((type) => consents.doc(type)));
  const current = new Map(docs.map((doc) => [doc.id, doc.data()]));
  for (const required of MANDATORY_CONSENTS) {
    const data = current.get(required);
    if (data?.consentType !== required
        || data.policyVersion !== CURRENT_POLICY_VERSION
        || data.accepted !== true) {
      throw new HttpsError(
        "failed-precondition",
        `필수 동의 항목(${required})이 완료되지 않았습니다.`
      );
    }
  }
}

export async function getMutualFirstDegreePeers(
  db: Firestore,
  uid: string
): Promise<Set<string>> {
  const snap = await db
    .collection("connections")
    .where("participantUids", "array-contains", uid)
    .where("status", "==", "MUTUAL")
    .get();

  const peers = new Set<string>();
  for (const doc of snap.docs) {
    const participants = doc.data().participantUids;
    if (Array.isArray(participants)) {
      for (const p of participants) {
        if (typeof p === "string" && p !== uid) {
          peers.add(p);
        }
      }
    }
  }
  return peers;
}
