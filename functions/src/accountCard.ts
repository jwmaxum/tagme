import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { requireAuthUid } from "./auth";
import { CARD_RUNTIME, CURRENT_POLICY_VERSION, MANDATORY_CONSENTS, TAGME_CONTACT_ENCRYPTION_KEY } from "./config";
import { contactInput, readOwnContact, sealContact, text } from "./contactVault";
import { claimMembership, reserveSignup, syncLogin } from "./signup";
import { scanCard } from "./cardOcr";
import { checkDevice, validateScan } from "./deviceCheck";
import { clearPaperMatch, matchPreference } from "./paperMatching";

const types = [...MANDATORY_CONSENTS, "SECOND_DEGREE_CONTACT_UNLOCK", "LOCATION_TAGGING"] as const;
const choices = z.object({
  TERMS_OF_SERVICE: z.literal(true), PRIVACY_POLICY: z.literal(true), NETWORK_SHARING: z.literal(true),
  SECOND_DEGREE_CONTACT_UNLOCK: z.boolean(), LOCATION_TAGGING: z.boolean(),
}).strict();
const name = text(120).refine(Boolean);
const alternateName = text(120).nullish().transform(value => value || null);
const company = text(160);
const scanInput = {
  scanProof: z.string().min(1).max(1400).optional(),
  devicePhone: z.string().min(1).max(17000).optional(),
};
const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const metadata = z.object({
  name, alternateName, company, title: text(120).nullable(), department: text(120).nullable(), locationTag: text(160).nullable(),
}).strict();
export const accountCommand = z.discriminatedUnion("action", [
  z.object({ action: z.literal("load") }).strict(),
  z.object({ action: z.literal("paperMatching"), cardId: id, enabled: z.boolean().optional() }).strict(),
  z.object({ action: z.literal("create"), name, alternateName, company: company.default(""), consents: choices, ...scanInput,
    title: text(120).optional(), department: text(120).optional(), phone: text(64).optional(),
    website: contactInput.shape.website.optional(), address: contactInput.shape.address.optional(), }).strict(),
  z.object({ action: z.literal("save"), cardId: id, metadata, contact: contactInput, ...scanInput }).strict(),
  z.object({
    action: z.literal("consent"), type: z.enum(["LOCATION_TAGGING", "SECOND_DEGREE_CONTACT_UNLOCK"]),
    accepted: z.boolean(),
  }).strict(),
]);

const clearLocation = { locationTag: null, locationLat: null, locationLng: null };
const decision = (consentType: string, accepted: boolean) => ({
  consentType, accepted, policyVersion: CURRENT_POLICY_VERSION, updatedAt: FieldValue.serverTimestamp(),
});
const invalid = () => new HttpsError("failed-precondition", "계정 정보를 확인할 수 없습니다.");

// The owner is derived solely from the authenticated callable. No client can
// supply an owner, a ciphertext, a role or the document ID of a new card.
export const accountCard = onCall({
  ...CARD_RUNTIME, memory: "1GiB", concurrency: 2, maxInstances: 4, timeoutSeconds: 90,
  secrets: [TAGME_CONTACT_ENCRYPTION_KEY],
}, async request => {
  if (request.data?.action === "scan") return scanCard(request.data,request.rawRequest.ip ?? "unknown");
  // Pre-auth signup has no access to any user, contact or session document.
  if (!request.auth && request.data?.action === "reserveSignup") return reserveSignup(request.data);
  const uid = requireAuthUid(request);
  const parsed = accountCommand.safeParse(request.data);
  if (!parsed.success) throw new HttpsError("invalid-argument", "명함 입력값과 필수 동의를 확인해 주세요.");
  const cmd = parsed.data;
  const token = request.auth!.token;
  let matched = false;
  if (cmd.action === "create" || cmd.action === "save") {
    if (cmd.devicePhone && !cmd.scanProof) throw invalid();
    if (cmd.scanProof) {
      const email = cmd.action === "create" ? token.email ?? "" : cmd.contact.email;
      const phone = cmd.action === "create" ? cmd.phone ?? "" : cmd.contact.phone;
      matched = await checkDevice(cmd.scanProof, validateScan(cmd.scanProof,email,phone), cmd.devicePhone);
    }
  }
  const db = getFirestore();
  const user = db.collection("users").doc(uid);
  const decisions = user.collection("consents");
  return db.runTransaction(async tx => {
    const profile = await tx.get(user);
    const previousId: unknown = profile.get("primaryCardId");
    if (previousId !== undefined && !id.safeParse(previousId).success) throw invalid();
    const existing = typeof previousId === "string";
    if (!existing && cmd.action === "load") return null;
    if (!existing && cmd.action !== "create") throw invalid();
    const card = existing ? db.collection("publicCards").doc(previousId) : db.collection("publicCards").doc();
    const priv = db.collection("privateContacts").doc(card.id);
    const now = FieldValue.serverTimestamp();
    const result = (fields: z.infer<typeof metadata>, contact: z.infer<typeof contactInput>,
      consents: z.infer<typeof choices>, verified: boolean, updatedAtIso = new Date().toISOString()) => ({
      cardId: card.id, ownerUid: uid, metadata: fields, contact, consents, verified, updatedAtIso,
    });

    if (!existing && cmd.action === "create") {
      const validated = contactInput.safeParse({
        email: token.email, phone: cmd.phone ?? "", website: cmd.website || null, address: cmd.address || null,
      });
      if (!validated.success) throw invalid();
      await claimMembership(tx, validated.data.email, uid);
      const fields = { name: cmd.name, alternateName: cmd.alternateName, company: cmd.company, title: cmd.title || null, department: cmd.department || null, locationTag: null };
      tx.create(card, { ...fields, verified: matched, ownerUid: uid, isPrimary: true, createdAt: now, updatedAt: now });
      tx.create(priv, { ...sealContact(validated.data, uid, card.id), createdAt: now, updatedAt: now });
      tx.set(user, {
        displayName: cmd.name, primaryCardId: card.id, consentsAccepted: true,
        signupMethod: cmd.scanProof ? "scan" : "manual",
        allowSecondDegreeUnlock: cmd.consents.SECOND_DEGREE_CONTACT_UNLOCK,
        ...(!profile.exists ? { createdAt: now } : {}), updatedAt: now,
      }, { merge: true });
      for (const type of types) tx.set(decisions.doc(type), decision(type, cmd.consents[type]));
      return result(fields, validated.data, cmd.consents, matched);
    }

    const [pub, secret, ...docs] = await tx.getAll(card, priv, ...types.map(type => decisions.doc(type)));
    if (pub.get("ownerUid") !== uid || pub.get("isPrimary") !== true || secret.get("ownerUid") !== uid) throw invalid();
    const current = choices.safeParse(Object.fromEntries(docs.map(doc => [
      doc.id, doc.get("consentType") === doc.id && doc.get("policyVersion") === CURRENT_POLICY_VERSION
        ? doc.get("accepted") : undefined,
    ])));
    const approved = current.success && profile.get("consentsAccepted") === true
      && profile.get("allowSecondDegreeUnlock") === current.data.SECOND_DEGREE_CONTACT_UNLOCK;
    if (!approved && cmd.action === "load") return null;
    if (!approved && cmd.action !== "create") throw invalid();
    const consents = approved && current.success ? current.data : cmd.action === "create" ? cmd.consents : null;
    if (!consents) throw invalid();
    const fields = metadata.safeParse({
      name: pub.get("name"), alternateName: pub.get("alternateName") ?? null,
      company: pub.get("company"), title: pub.get("title") ?? null,
      department: pub.get("department") ?? null, locationTag: consents.LOCATION_TAGGING ? pub.get("locationTag") ?? null : null,
    });
    if (!fields.success) throw invalid();
    // Even a save must not overwrite a record that cannot be authenticated.
    const contact = contactInput.parse(readOwnContact(secret.data()!, uid, card.id));
    if (cmd.action === "paperMatching") {
      if (cmd.cardId !== card.id || (cmd.enabled && secret.get("encryptionVersion") !== 1)) throw invalid();
      return matchPreference(db, tx, uid, card.id, contact, pub.get("verified") === true, token, cmd.enabled);
    }
    if (token.email_verified && token.email && Number.isSafeInteger(token.iat)) {
      await syncLogin(tx, uid, token.email, token.iat);
    }
    const verified = pub.get("verified") === true;
    if (cmd.action === "save") {
      if (cmd.cardId !== card.id) throw new HttpsError("permission-denied", "본인 대표 명함만 수정할 수 있습니다.");
      if (!consents.LOCATION_TAGGING && cmd.metadata.locationTag) throw invalid();
      // Older app versions do not send this key. Only explicit clearing removes it.
      if (!Object.prototype.hasOwnProperty.call(request.data.metadata, "alternateName")) {
        cmd.metadata.alternateName = fields.data.alternateName;
      }
      tx.update(user, { displayName: cmd.metadata.name, updatedAt: now });
      const retain = verified && contact.phone === cmd.contact.phone && contact.email === cmd.contact.email
        && fields.data.name === cmd.metadata.name;
      const nextVerified = cmd.scanProof ? matched : retain;
      if (contact.email !== cmd.contact.email || contact.phone !== cmd.contact.phone || (verified && !nextVerified)) {
        clearPaperMatch(db, tx, uid, contact);
      }
      tx.update(card, { ...cmd.metadata, verified: nextVerified, ...(!consents.LOCATION_TAGGING ? clearLocation : {}), updatedAt: now });
      // Replace the old contact document rather than merging any plaintext fields.
      tx.set(priv, { ...sealContact(cmd.contact, uid, card.id), createdAt: secret.get("createdAt"), updatedAt: now });
      return result(cmd.metadata, cmd.contact, consents, nextVerified);
    }
    if (cmd.action === "consent" || !approved) {
      if (cmd.action === "consent") {
        consents[cmd.type] = cmd.accepted;
        tx.set(decisions.doc(cmd.type), decision(cmd.type, cmd.accepted));
      } else {
        for (const type of types) tx.set(decisions.doc(type), decision(type, consents[type]));
      }
      tx.update(user, { consentsAccepted: true, allowSecondDegreeUnlock: consents.SECOND_DEGREE_CONTACT_UNLOCK, updatedAt: now });
      if (!consents.LOCATION_TAGGING) {
        fields.data.locationTag = null;
        tx.update(card, { ...clearLocation, updatedAt: now });
      }
    }
    return result(fields.data, contact, consents, verified, pub.get("updatedAt").toDate().toISOString());
  });
});
