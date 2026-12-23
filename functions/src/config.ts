import { defineSecret } from "firebase-functions/params";

export const TAGME_CONTACT_ENCRYPTION_KEY = defineSecret("TAGME_CONTACT_ENCRYPTION_KEY");
export const TAGME_QR_HMAC_SECRET = defineSecret("TAGME_QR_HMAC_SECRET");

export const REGION = "asia-northeast3";
// Secret Manager IAM bindings need the full identity, including the project ID.
export const CARD_RUNTIME = {
  region: REGION,
  ...(process.env.GCLOUD_PROJECT && !process.env.FUNCTIONS_EMULATOR
    ? { serviceAccount: `tagme-cards@${process.env.GCLOUD_PROJECT}.iam.gserviceaccount.com` } : {}),
};
export const MIN_REQUEST_CREDITS = 0;
export const MAX_REQUEST_CREDITS = 1000;
export const DEFAULT_REQUEST_CREDITS = 500;
export const REQUEST_POLICY = "KRW_500_FINAL_V1";
export const PLAY_PRODUCT = "tagme_points_10000";
export const PLAY_POINTS = 10_000;

export const QR_TOKEN_TTL_SECONDS = 10 * 60;
export const CURRENT_POLICY_VERSION = "2026.1";


export const MANDATORY_CONSENTS = [
  "TERMS_OF_SERVICE",
  "PRIVACY_POLICY",
  "NETWORK_SHARING",
] as const;

export function isEmulatorRuntime(): boolean {
  return process.env.FUNCTIONS_EMULATOR === "true" || process.env.NODE_ENV === "test";
}

export function resolveSecretValue(
  secretParam: ReturnType<typeof defineSecret>,
  devFallback: string
): string {
  try {
    const val = secretParam.value();
    if (val && val.trim().length >= 32) {
      return val.trim();
    }
  } catch {
    // Secret unavailable outside deployed runtime
  }
  if (isEmulatorRuntime()) {
    return devFallback;
  }
  throw new Error("Required production secret is not configured in Firebase Secret Manager.");
}
