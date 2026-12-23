import { getApps, initializeApp, FirebaseApp } from "firebase/app";
import { createAuthClient } from "./authClient";
import {
  connectAuthEmulator,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  Auth,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, Firestore } from "firebase/firestore";
import { getStorage, FirebaseStorage } from "firebase/storage";
import { connectFunctionsEmulator, getFunctions, httpsCallable, Functions } from "firebase/functions";

// Metro defines this in React Native. The Node integration runner has no RN globals.
declare const __DEV__: boolean;

export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

// An isolated project and cache key keep emulator credentials out of live sessions.
export const usingEmulators = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === "1";
export const usingStaging = !usingEmulators && process.env.EXPO_PUBLIC_APP_ENV === "staging";
const envConfig: FirebaseRuntimeConfig = usingEmulators ? {
  projectId: "demo-tagme",
  apiKey: "demo-tagme",
  appId: "1:123456789:web:demo",
  authDomain: "localhost",
  storageBucket: "",
  messagingSenderId: "",
} : {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "",
};

export const FUNCTIONS_REGION = "asia-northeast3";

export function isFirebaseConfigured(): boolean {
  return Boolean(
    envConfig.apiKey &&
      !envConfig.apiKey.startsWith("your_") &&
      envConfig.projectId &&
      envConfig.appId &&
      !envConfig.appId.startsWith("your_")
  );
}

let cachedApp: FirebaseApp | null = null;
let authClient: Auth | null = null;
let firestoreClient: Firestore | null = null;
let functionsClient: Functions | null = null;

export function getTagMeFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (!cachedApp) {
    const testSession = usingStaging && typeof __DEV__ !== "undefined" && __DEV__
      ? process.env.EXPO_PUBLIC_QR_TEST_SESSION : undefined;
    const name = testSession && /^[a-z0-9][a-z0-9-]{0,31}$/.test(testSession)
      ? `tagme-${testSession}-phones` : usingEmulators ? "tagme-local"
      : usingStaging ? `tagme-staging-${envConfig.projectId}` : "[DEFAULT]";
    cachedApp = getApps().find((item) => item.name === name) ?? initializeApp(envConfig, name);
  }
  return cachedApp;
}

export function getTagMeAuth(): Auth | null {
  const app = getTagMeFirebaseApp();
  if (app && !authClient) {
    const auth = createAuthClient(app);
    if (usingEmulators) connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    authClient = auth;
  }
  return authClient;
}

export function getTagMeFirestore(): Firestore | null {
  const app = getTagMeFirebaseApp();
  if (app && !firestoreClient) {
    const db = getFirestore(app);
    if (usingEmulators) connectFirestoreEmulator(db, "127.0.0.1", 8080);
    firestoreClient = db;
  }
  return firestoreClient;
}

export function getTagMeStorage(): FirebaseStorage | null {
  const app = getTagMeFirebaseApp();
  return app && !usingEmulators ? getStorage(app) : null;
}

export function getTagMeFunctions(): Functions | null {
  const app = getTagMeFirebaseApp();
  if (app && !functionsClient) {
    const client = getFunctions(app, FUNCTIONS_REGION);
    if (usingEmulators) connectFunctionsEmulator(client, "127.0.0.1", 5001);
    functionsClient = client;
  }
  return functionsClient;
}

export async function signInWithEmail(email: string, password: string) {
  const auth = getTagMeAuth();
  if (!auth) {
    throw new Error("Firebase Auth가 아직 설정되지 않았습니다. 데모 모드를 이용해 주세요.");
  }
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithEmail(email: string, password: string) {
  const auth = getTagMeAuth();
  const functions = getTagMeFunctions();
  if (!auth || !functions) {
    throw new Error("Firebase Auth가 아직 설정되지 않았습니다. 데모 모드를 이용해 주세요.");
  }
  const normalized = email.trim().toLowerCase();
  const reserve = httpsCallable<{action: "reserveSignup"; email: string}, {reserved: boolean}>(functions, "accountCard");
  const { data } = await reserve({action: "reserveSignup", email: normalized});
  if (data?.reserved !== true || auth.currentUser) throw new Error("Registration unavailable");
  return createUserWithEmailAndPassword(auth, normalized, password);
}

export async function resetPassword(email: string) {
  const auth = getTagMeAuth();
  if (!auth) throw new Error("Authentication unavailable");
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
  }
}

export async function signOutTagMe() {
  const auth = getTagMeAuth();
  if (auth) {
    await signOut(auth);
  }
}

export async function callIssueCardQrToken(payload: {
  cardId: string;
  purpose?: "share";
}) {
  const functions = getTagMeFunctions();
  if (!functions) return null;
  const fn = httpsCallable<
    typeof payload,
    { tokenId: string; token: string; qrUri: string; expiresAtMs: number }
  >(functions, "issueCardQrToken");
  const res = await fn(payload);
  return res.data;
}

export async function callPrintCardQr(cardId: string): Promise<{ qrUri: string }> {
  const fn = getTagMeFunctions();
  if (!fn) throw new Error("Unavailable");
  const { data } = await httpsCallable<{cardId:string;purpose:"print"}, {qrUri:string}>(fn,"issueCardQrToken")({cardId, purpose:"print"});
  if (!data?.qrUri?.startsWith("tagme://card?t=")) throw new Error("Invalid card");
  return {qrUri:data.qrUri};
}

export async function revokePrintCardQr(cardId: string): Promise<void> {
  const fn = getTagMeFunctions();
  if (!fn) throw new Error("Unavailable");
  const { data } = await httpsCallable<{cardId:string;purpose:"revokePrint"}, {revoked:boolean}>(fn,"issueCardQrToken")({cardId, purpose:"revokePrint"});
  if (data.revoked !== true) throw new Error("Unavailable");
}

export async function callRegisterMutualCardTag(payload: {
  qrToken: string;
  scannerCardId?: string;
}) {
  const functions = getTagMeFunctions();
  if (!functions) return null;
  const fn = httpsCallable<
    typeof payload,
    { pairId: string; status: "PENDING" | "MUTUAL"; targetUid: string; targetCardId: string }
  >(functions, "registerMutualCardTag");
  const res = await fn(payload);
  return res.data;
}

export async function callVerifyIapAndGrantCredits(payload: {
  platform: "GOOGLE_PLAY" | "APPLE_APP_STORE";
  productId: string;
  transactionId: string;
  purchaseToken: string;
}) {
  const functions = getTagMeFunctions();
  if (!functions) return null;
  const fn = httpsCallable<
    typeof payload,
    { alreadyProcessed: boolean; grantedCredits: number; balance: number; idempotencyKey: string }
  >(functions, "verifyIapAndGrantCredits");
  const res = await fn(payload);
  return res.data;
}

export async function callUpdateAdminPricingConfig(payload: {
  requestCreditCost: number;
}) {
  const functions = getTagMeFunctions();
  if (!functions) return null;
  const fn = httpsCallable<
    typeof payload,
    { requestCreditCost: number; usdCentsPerCredit: number; usdPriceFormatted: string }
  >(functions, "updateAdminPricingConfig");
  const res = await fn(payload);
  return res.data;
}

export async function callRequestSecondDegreeContact(payload: {
  targetUid: string;
  targetCardId: string;
  requesterCardId: string;
  message?: string;
}) {
  const functions = getTagMeFunctions();
  if (!functions) return null;
  const fn = httpsCallable<
    typeof payload,
    {
      requestId: string;
      status: "PENDING" | "APPROVED";
      alreadyRequested: boolean;
      creditsCharged: number;
      balanceAfter: number;
      bridgeUids: string[];
    }
  >(functions, "requestSecondDegreeContact");
  const res = await fn(payload);
  return res.data;
}

export async function callRespondToContactRequest(payload: {
  requestId: string;
  decision: "APPROVE" | "REJECT";
}) {
  const functions = getTagMeFunctions();
  if (!functions) return null;
  const fn = httpsCallable<
    typeof payload,
    {
      requestId: string;
      status: "APPROVED" | "REJECTED";
      refundedCredits?: number;
      pairId?: string;
      exchangedContacts?: {
        requester: { phone: string; email: string };
        target: { phone: string; email: string };
      };
    }
  >(functions, "respondToContactRequest");
  const res = await fn(payload);
  return res.data;
}
