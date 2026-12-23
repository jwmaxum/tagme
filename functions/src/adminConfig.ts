import { FieldValue, Firestore, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { requireAuthUid } from "./auth";
import {
  DEFAULT_REQUEST_CREDITS,
  MAX_REQUEST_CREDITS,
  MIN_REQUEST_CREDITS,
  CARD_RUNTIME,
} from "./config";

export const PRICING_DOC_PATH = "appConfig/pricing";

const updatePricingSchema = z.object({
  requestCreditCost: z
    .number()
    .int()
    .min(MIN_REQUEST_CREDITS)
    .max(MAX_REQUEST_CREDITS),
});

export interface PricingConfigSnapshot {
  requestCreditCost: number;
  krwPerPoint: number;
  currency: "KRW";
}

export function clampAndValidateRequestCredits(rawCost: unknown): number {
  if (
    typeof rawCost !== "number" ||
    !Number.isInteger(rawCost) ||
    rawCost < MIN_REQUEST_CREDITS ||
    rawCost > MAX_REQUEST_CREDITS
  ) {
    throw new Error(
      `requestCreditCost must be an integer between ${MIN_REQUEST_CREDITS} and ${MAX_REQUEST_CREDITS}.`
    );
  }
  return rawCost;
}

export function formatPointsKrw(points: number): string {
  return "₩" + points.toLocaleString("ko-KR");
}

export async function getEffectivePricingConfig(
  db: Firestore
): Promise<PricingConfigSnapshot> {
  const snap = await db.doc(PRICING_DOC_PATH).get();
  const rawCost = snap.get("requestCreditCost") === DEFAULT_REQUEST_CREDITS ? DEFAULT_REQUEST_CREDITS : undefined;
  const cost =
    typeof rawCost === "number" &&
    Number.isInteger(rawCost) &&
    rawCost >= MIN_REQUEST_CREDITS &&
    rawCost <= MAX_REQUEST_CREDITS
      ? rawCost
      : DEFAULT_REQUEST_CREDITS;

  return {
    requestCreditCost: cost,
    krwPerPoint: 1,
    currency: "KRW",
  };
}

/**
 * Admin-only callable to configure the credit cost per 2nd-degree contact request.
 * Only the fixed active price may be written.
 * Strictly requires Firebase Auth custom claim `admin === true`.
 */
export const updateAdminPricingConfig = onCall(
  CARD_RUNTIME,
  async (request) => {
    const uid = requireAuthUid(request);
    if (request.auth?.token?.admin !== true) {
      throw new HttpsError(
        "permission-denied",
        "관리자 권한(admin claim)이 있는 계정만 요청 크레딧 단가를 변경할 수 있습니다."
      );
    }

    const parsed = updatePricingSchema.safeParse(request.data);
    if (!parsed.success || parsed.data.requestCreditCost !== DEFAULT_REQUEST_CREDITS) {
      throw new HttpsError(
        "invalid-argument",
        "현재 요청 단가는 500포인트로 고정됩니다."
      );
    }

    const db = getFirestore();
    const requestCreditCost = parsed.data.requestCreditCost;

    await db.doc(PRICING_DOC_PATH).set(
      {
        requestCreditCost,
        krwPerPoint: 1,
        updatedByUid: uid,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return {
      requestCreditCost,
      krwPerPoint: 1,
      currency: "KRW",
    };
  }
);
