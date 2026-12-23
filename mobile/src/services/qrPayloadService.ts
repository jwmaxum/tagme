import type { UserCard } from "../types/domain";

export interface LocalQrPayload {
  v: 1;
  cardId: string;
  ownerUid: string;
  name: string;
  company: string;
  title?: string;
  locationTag?: string;
  signedToken?: string;
}

/**
 * Generates a TagMe QR URI string.
 * Prefers server-signed token (`tagme://card?t=...`); falls back to structured
 * metadata URI for offline preview before syncing with Cloud Functions.
 */
export function buildCardQrUri(
  card: UserCard,
  signedToken?: string
): string {
  if (signedToken) {
    const loc = card.locationTag
      ? `&loc=${encodeURIComponent(card.locationTag)}`
      : "";
    return `tagme://card?t=${encodeURIComponent(signedToken)}${loc}`;
  }

  const params = new URLSearchParams({
    v: "1",
    cid: card.id,
    uid: card.ownerId,
    n: card.name,
    c: card.company,
  });
  if (card.title) params.set("ti", card.title);
  if (card.locationTag) params.set("loc", card.locationTag);

  return `tagme://card?${params.toString()}`;
}

/**
 * Parses a scanned TagMe QR code URI.
 */
export function parseCardQrUri(rawQr: string): LocalQrPayload | null {
  const trimmed = rawQr.trim();
  if (!trimmed.startsWith("tagme://card?")) {
    return null;
  }

  const queryString = trimmed.slice("tagme://card?".length);
  const params = new URLSearchParams(queryString);
  const signedToken = params.get("t") ?? undefined;
  const locationTag = params.get("loc") ?? undefined;

  if (signedToken) {
    return {
      v: 1,
      cardId: params.get("cid") ?? "",
      ownerUid: params.get("uid") ?? "",
      name: params.get("n") ?? "",
      company: params.get("c") ?? "",
      title: params.get("ti") ?? undefined,
      locationTag,
      signedToken,
    };
  }

  const cardId = params.get("cid");
  const ownerUid = params.get("uid");
  const name = params.get("n");
  const company = params.get("c");

  if (!cardId || !ownerUid || !name || !company) {
    return null;
  }

  return {
    v: 1,
    cardId,
    ownerUid,
    name,
    company,
    title: params.get("ti") ?? undefined,
    locationTag,
  };
}

export { buildVCard as buildVCard30 } from "./vcard.ts";
