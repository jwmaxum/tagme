import type { DocumentData } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { TAGME_CONTACT_ENCRYPTION_KEY } from "./config";
import { decryptContactPayload, encryptContactPayload, SensitiveContactPayload } from "./crypto";

export const text = (max: number) => z.string().trim().max(max).refine(s => !/[\u0000-\u001f\u007f]/.test(s));
export const contactInput = z.object({
  phone: text(64),
  email: text(255).refine(s => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(s)),
  website: text(255).refine(s => /^https?:\/\/[^\s/@?#]+(?:[/?#][^\s]*)?$/.test(s)).nullable(),
  address: text(500).nullable(),
}).strict();

function secret() {
  const key = TAGME_CONTACT_ENCRYPTION_KEY.value()?.trim();
  if (!key || key.length < 32) throw new HttpsError("internal", "연락처 저장 서비스를 사용할 수 없습니다.");
  return key;
}

// Bind the document identity to the authenticated ciphertext. Copying it to a
// different card or owner must never grant access to the original contact.
function context(uid: string, cardId: string) {
  return JSON.stringify(["TagMe/privateContacts", 1, uid, cardId]);
}

export function sealContact(payload: SensitiveContactPayload, uid: string, cardId: string) {
  const contact = contactInput.parse({ website: null, address: null, ...payload });
  return {
    ownerUid: uid,
    encryptionVersion: 1,
    encryptedContact: encryptContactPayload(contact, secret(), context(uid, cardId)),
  };
}

export function readContact(data: DocumentData, ownerUid: string, cardId: string): SensitiveContactPayload {
  if (!ownerUid || !cardId || data.ownerUid !== ownerUid) {
    throw new HttpsError("permission-denied", "명함 소유자를 확인할 수 없습니다.");
  }
  try {
    if (data.encryptionVersion === 1 && typeof data.encryptedContact === "string") {
      return contactInput.parse(decryptContactPayload(data.encryptedContact, secret(), context(ownerUid, cardId)));
    }
    // Original, unversioned server records. No write or silent plaintext fallback on decode failure.
    if (data.encryptionVersion === undefined && typeof data.encryptedContact === "string") {
      return contactInput.parse({ website: null, address: null, ...decryptContactPayload(data.encryptedContact, secret()) });
    }
  } catch {
    // Do not include crypto diagnostics, credentials or field values in the response.
  }
  throw new HttpsError("failed-precondition", "보호된 연락처를 확인할 수 없습니다.");
}

// Only the owner may open an existing, never-encrypted card. It remains
// unchanged until the owner explicitly saves it through the new editor.
export function readOwnContact(data: DocumentData, uid: string, cardId: string): SensitiveContactPayload {
  if (data.ownerUid === uid && !("encryptedContact" in data) && !("encryptionVersion" in data)) {
    const old = contactInput.safeParse({
      phone: data.phone ?? "", email: data.email, website: data.website ?? null, address: data.address ?? null,
    });
    if (old.success) return old.data;
  }
  return readContact(data, uid, cardId);
}
