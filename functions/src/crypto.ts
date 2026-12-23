import crypto from "crypto";

export interface SensitiveContactPayload {
  phone: string;
  email: string;
  website?: string | null;
  address?: string | null;
}

export interface QrTokenClaims {
  v: 1;
  tokenId: string;
  cardId?: string;
  ownerUid?: string;
  locationTag?: string;
  iat: number;
  exp: number;
}

function deriveAesKey(secretHexOrPassphrase: string): Buffer {
  if (/^[0-9a-fA-F]{64}$/.test(secretHexOrPassphrase)) {
    return Buffer.from(secretHexOrPassphrase, "hex");
  }
  return crypto.createHash("sha256").update(secretHexOrPassphrase, "utf8").digest();
}

/**
 * Encrypts sensitive business card contact fields using AES-256-GCM.
 * Output format: base64url(iv[12] || authTag[16] || ciphertext)
 */
export function encryptContactPayload(
  payload: SensitiveContactPayload,
  secret: string,
  context?: string
): string {
  const key = deriveAesKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  if (context) cipher.setAAD(Buffer.from(context, "utf8"));
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString("base64url");
}

/**
 * Decrypts AES-256-GCM encrypted contact payload with authentication tag verification.
 */
export function decryptContactPayload(
  encoded: string,
  secret: string,
  context?: string
): SensitiveContactPayload {
  const raw = Buffer.from(encoded, "base64url");
  if (raw.length < 29) {
    throw new Error("Invalid encrypted contact payload.");
  }
  const iv = raw.subarray(0, 12);
  const authTag = raw.subarray(12, 28);
  const ciphertext = raw.subarray(28);

  const key = deriveAesKey(secret);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  if (context) decipher.setAAD(Buffer.from(context, "utf8"));
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  return JSON.parse(plaintext) as SensitiveContactPayload;
}

/**
 * Signs a TagMe QR token using HMAC-SHA256.
 * Format: base64url(jsonPayload).base64url(hmacSignature)
 */
export function signQrToken(claims: QrTokenClaims | { v: 2; tokenId: string }, secret: string): string {
  const encodedBody = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(encodedBody)
    .digest("base64url");
  return `${encodedBody}.${signature}`;
}

/**
 * Verifies a signed TagMe QR token with timing-safe comparison and expiration check.
 */
export function verifyQrToken(
  token: string,
  secret: string,
  nowEpochSec: number = Math.floor(Date.now() / 1000)
): QrTokenClaims {
  const parts = token.split(".");
  if (parts.length !== 2) {
    throw new Error("Malformed QR token.");
  }
  const [encodedBody, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(encodedBody)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new Error("Invalid QR token signature.");
  }

  const claims = JSON.parse(
    Buffer.from(encodedBody, "base64url").toString("utf8")
  ) as QrTokenClaims;

  if (claims.v !== 1 || typeof claims.tokenId !== "string" || !claims.tokenId) {
    throw new Error("Incomplete QR token claims.");
  }
  if (!Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp)
      || claims.iat > nowEpochSec + 5 || claims.exp <= claims.iat || claims.exp <= nowEpochSec) {
    throw new Error("QR token has expired.");
  }

  return claims;
}
