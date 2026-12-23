import AsyncStorage from "@react-native-async-storage/async-storage";
import type { FirebaseApp } from "firebase/app";
import { getAuth, initializeAuth } from "firebase/auth";
// @ts-expect-error The RN entry exports this helper. The generic browser typings omit it.
import { getReactNativePersistence } from "firebase/auth";

export function createAuthClient(app: FirebaseApp) {
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch (error) {
    // Metro Fast Refresh may keep a named Firebase app and its existing persistence.
    if ((error as {code?: string})?.code !== "auth/already-initialized") throw error;
    return getAuth(app);
  }
}
