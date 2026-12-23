import { createHash, randomBytes } from "node:crypto";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { GoogleAuth } from "google-auth-library";
import { z } from "zod";
import { requireAuthUid, requireMandatoryConsents } from "./auth";
import { CARD_RUNTIME, PLAY_POINTS, PLAY_PRODUCT } from "./config";
import { walletBalance } from "./contactNetworkPolicy";

const app = "tagme.bazier.stage";
const base = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" + app + "/purchases/";
const publisher = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/androidpublisher"] });
const unavailable = () => new HttpsError("unavailable", "Google Play 구매 상태를 다시 확인해 주세요.");
const invalid = () => new HttpsError("failed-precondition", "구매 정보를 확인할 수 없습니다.");
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("billingProfile") }).strict(),
  z.object({ action: z.literal("playCredit"), productId: z.literal(PLAY_PRODUCT),
    purchaseToken: z.string().regex(/^[A-Za-z0-9_.~+-]{8,4096}$/) }).strict(),
]);

// A per-member opaque random ID binds Play purchases without exposing Firebase IDs.
async function accountId(uid: string) {
  const db = getFirestore();
  const ref = db.doc("playAccounts/" + uid);
  return db.runTransaction(async tx => {
    const profile = await tx.get(ref);
    if (profile.exists) return z.string().regex(/^[a-f0-9]{64}$/).parse(profile.get("account"));
    const account = randomBytes(32).toString("hex");
    tx.create(ref, { account });
    return account;
  });
}

const receipt = z.object({
  purchaseStateContext: z.object({ purchaseState: z.literal("PURCHASED") }),
  obfuscatedExternalAccountId: z.string().length(64),
  productLineItem: z.array(z.object({
    productId: z.literal(PLAY_PRODUCT),
    productOfferDetails: z.object({
      quantity: z.literal(1), refundableQuantity: z.literal(1).optional(),
      consumptionState: z.enum(["CONSUMPTION_STATE_YET_TO_BE_CONSUMED","CONSUMPTION_STATE_CONSUMED"]),
    }),
  })).length(1),
  testPurchaseContext: z.object({}).optional(),
});

export function verifiedPlayOrder(data: unknown, expected: string, testOnly: boolean) {
  const checked = receipt.safeParse(data);
  if (!checked.success || checked.data.obfuscatedExternalAccountId !== expected ||
      (testOnly && !checked.data.testPurchaseContext)) throw invalid();
  return {
    consumed: checked.data.productLineItem[0].productOfferDetails.consumptionState === "CONSUMPTION_STATE_CONSUMED",
    test: !!checked.data.testPurchaseContext,
  };
}

// A single purchase token identifies a grant across all accounts, devices and retries.
// Only a digest is retained. Never log or return a receipt, bearer token or order URL.
export async function grantPlayPoints(uid: string, token: string, order: ReturnType<typeof verifiedPlayOrder>) {
  const db = getFirestore();
  const id = "play_" + createHash("sha256").update(token).digest("hex");
  const ref = db.doc("creditLedger/" + id);
  const wallet = db.doc("wallets/" + uid);
  return db.runTransaction(async tx => {
    const [entry, snapshot] = await tx.getAll(ref, wallet);
    const current = walletBalance(uid, snapshot.data());
    if (entry.exists) {
      if (entry.get("uid") !== uid || entry.get("productId") !== PLAY_PRODUCT) throw invalid();
      return { alreadyProcessed: true, grantedCredits: 0, balance: current };
    }
    const balance = current + PLAY_POINTS;
    if (order.consumed || !Number.isSafeInteger(balance)) throw invalid();
    tx.create(ref, { uid, entryType: "IAP_PURCHASE", storePlatform: "GOOGLE_PLAY",
      productId: PLAY_PRODUCT, test: order.test, delta: PLAY_POINTS, balanceAfter: balance,
      createdAt: FieldValue.serverTimestamp() });
    tx.set(wallet, { uid, balance, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { alreadyProcessed: false, grantedCredits: PLAY_POINTS, balance };
  });
}

export async function handleBilling(uid: string, data: unknown) {
  const checked = command.safeParse(data);
  if (!checked.success) throw new HttpsError("invalid-argument", "잘못된 구매 요청입니다.");
  const db = getFirestore();
  await requireMandatoryConsents(db, uid);
  const account = await accountId(uid);
  const request = checked.data;
  if (request.action === "billingProfile") {
    return { account, productId: PLAY_PRODUCT, points: PLAY_POINTS, currency: "KRW", price: 10000 };
  }
  // Local integration tests inject an order into grantPlayPoints directly.
  // There is no synthetic purchase token or test credit endpoint in deployed code.
  if (process.env.FUNCTIONS_EMULATOR === "true") throw invalid();
  const encoded = encodeURIComponent(request.purchaseToken);
  const result = await publisher.request({
    url: base + "productsv2/tokens/" + encoded, method: "GET", timeout: 10000, retry: false,
  }).catch(() => { throw unavailable(); });
  const order = verifiedPlayOrder(result.data, account, true); // staging accepts license tests only
  const grant = await grantPlayPoints(uid, request.purchaseToken, order);
  if (!order.consumed) {
    // After an interrupted acknowledgement Play returns the unconsumed token on
    // next launch. Replaying retries consumption without awarding points twice.
    await publisher.request({ method: "POST", retry: false, timeout: 10000,
      url: base + "products/" + PLAY_PRODUCT + "/tokens/" + encoded + ":consume",
    }).catch(() => { throw unavailable(); });
  }
  return grant;
}

export const verifyIapAndGrantCredits = onCall(CARD_RUNTIME, async request =>
  handleBilling(requireAuthUid(request), request.data));
