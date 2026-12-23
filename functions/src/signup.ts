import { createHmac } from "node:crypto";
import { getFirestore, type Transaction } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { TAGME_CONTACT_ENCRYPTION_KEY } from "./config";
import { contactInput } from "./contactVault";

const reservation = z.object({
  action: z.literal("reserveSignup"), email: contactInput.shape.email,
}).strict();

// A separate domain for this index. Never use the editable business-card email.
export function registrationId(email: string) {
  const secret = TAGME_CONTACT_ENCRYPTION_KEY.value()?.trim();
  if (!secret || secret.length < 32) throw new HttpsError("internal", "Registration unavailable");
  return createHmac("sha256", secret).update("tagme/signup/email/v1\0")
    .update(email.trim().toLowerCase()).digest("hex");
}

// Serialize the app's initial Firebase Auth call across devices. Anonymous
// callers cannot query account existence. Reuse a bounded set of buckets,
// expiring individual holds even if an app was closed before registration.
export async function reserveSignup(data: unknown) {
  const input = reservation.safeParse(data);
  if (!input.success) throw new HttpsError("invalid-argument", "Invalid signup");
  const id = registrationId(input.data.email);
  const db = getFirestore();
  const bucket = db.collection("signupWindows").doc(id.slice(0, 4));
  await db.runTransaction(async tx => {
    const previous = (await tx.get(bucket)).data() ?? {};
    const now = Date.now();
    const active = Object.fromEntries(Object.entries(previous)
      .filter(([, until]) => typeof until === "number" && until > now));
    if (active[id]) throw new HttpsError("aborted", "Please retry later");
    if (Object.keys(active).length >= 64) throw new HttpsError("resource-exhausted", "Please retry later");
    tx.set(bucket, { ...active, [id]: now + 30_000 });
  });
  return { reserved: true };
}

// This is the authoritative invariant. Old clients and expired leases can
// never create two member profiles for the same canonical login address.
export async function claimMembership(tx: Transaction, email: string, uid: string) {
  const id = registrationId(email);
  const db = getFirestore();
  const ref = db.collection("registrationOwners").doc(id);
  const bucket = db.collection("signupWindows").doc(id.slice(0, 4));
  const [owner, window] = await tx.getAll(ref, bucket);
  if (owner.exists && owner.get("uid") !== uid) {
    throw new HttpsError("already-exists", "Account already registered");
  }
  if (!owner.exists) tx.create(ref, { uid });
  if (window.exists) {
    const remaining = window.data() ?? {};
    delete remaining[id];
    if (Object.keys(remaining).length) tx.set(bucket, remaining);
    else tx.delete(bucket);
  }
}

// Only Firebase-authenticated, verified address changes can move an existing
// sign-in index. A stale ID token must not restore the previous address.
export async function syncLogin(tx: Transaction, uid: string, email: string, iat: number) {
  const owners = getFirestore().collection("registrationOwners");
  const next = owners.doc(registrationId(email));
  const previous = await tx.get(owners.where("uid","==",uid).limit(3));
  if (previous.docs.some(doc=>doc.id===next.id)) return;
  if (previous.size > 1 || previous.docs.some(doc=>Number(doc.get("changedAt") ?? 0) >= iat)) {
    throw new HttpsError("failed-precondition", "Sign in again");
  }
  const owner = await tx.get(next);
  if (owner.exists && owner.get("uid")!==uid) throw new HttpsError("already-exists","Account already registered");
  for (const doc of previous.docs) tx.delete(doc.ref);
  tx.set(next,{ uid, changedAt:iat });
}
