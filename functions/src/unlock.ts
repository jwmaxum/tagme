import { HttpsError, onCall } from "firebase-functions/v2/https";
import { requireAuthUid } from "./auth";
import { CARD_RUNTIME } from "./config";

// Keep the old endpoint address stable for older installations. A point
// purchase never authorizes a contact read. Only explicit acceptance does.
export const unlockSecondDegreeContact = onCall(CARD_RUNTIME, request => {
  requireAuthUid(request);
  throw new HttpsError("failed-precondition", "새 앱에서 2촌에게 연락처 교환을 요청해 주세요.");
});
