import { ref, uploadBytes } from "firebase/storage";
import { OcrParsedCard } from "../types/domain";
import { parseBusinessCardText } from "./cardOcrParser";
import { getTagMeStorage } from "./firebase";

export interface MlKitRecognitionResult {
  parsed: OcrParsedCard;
  engine: "ML_KIT_V2_ON_DEVICE" | "SIMULATED_FALLBACK";
}

interface NativeMlKitModule {
  recognize: (imageUri: string, script?: string) => Promise<{ text: string }>;
}

declare global {
  // Optional native bridge registered in Expo Dev Client / EAS builds
  // when @react-native-ml-kit/text-recognition is linked.
  // eslint-disable-next-line no-var
  var __TAGME_MLKIT_RECOGNIZER__: NativeMlKitModule | undefined;
}

/**
 * Resolves the on-device ML Kit Text Recognition v2 bridge when running in a
 * native Expo Dev Client / EAS build. Falls back cleanly on Web & Expo Go.
 */
function loadNativeMlKit(): NativeMlKitModule | null {
  const bridge = globalThis.__TAGME_MLKIT_RECOGNIZER__;
  if (bridge && typeof bridge.recognize === "function") {
    return bridge;
  }
  return null;
}

/**
 * Extracts structured business card data from a captured image URI using
 * ML Kit Text Recognition v2 (Korean + Latin scripts).
 */
export async function recognizeBusinessCardImage(
  imageUri: string,
  fallbackSampleText?: string
): Promise<MlKitRecognitionResult> {
  const nativeMlKit = loadNativeMlKit();
  if (nativeMlKit) {
    const result = await nativeMlKit.recognize(imageUri, "korean");
    return {
      parsed: parseBusinessCardText(result.text ?? ""),
      engine: "ML_KIT_V2_ON_DEVICE",
    };
  }

  const sampleText =
    fallbackSampleText ??
    [
      "넥스트웨이브 AI (주)",
      "한지훈 | CTO / AI 플랫폼 본부",
      "M. 010-4821-9034",
      "E. jihoon.han@nextwave-ai.kr",
      "www.nextwave-ai.kr",
      "서울특별시 강남구 테헤란로 427 위워크타워 12층",
    ].join("\n");

  return {
    parsed: parseBusinessCardText(sampleText),
    engine: "SIMULATED_FALLBACK",
  };
}

/**
 * Uploads the original photographed business card image to Cloud Storage for Firebase
 * under the owner-private path `cards/{uid}/{cardId}/original/card.jpg`.
 */
export async function uploadOriginalCardImage(params: {
  uid: string;
  cardId: string;
  imageUri: string;
}): Promise<string | null> {
  const storage = getTagMeStorage();
  if (!storage) {
    return null;
  }

  const storagePath = `cards/${params.uid}/${params.cardId}/original/${Date.now()}.jpg`;
  const response = await fetch(params.imageUri);
  const blob = await response.blob();
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, blob, {
    contentType: "image/jpeg",
    customMetadata: {
      ownerUid: params.uid,
      cardId: params.cardId,
    },
  });

  return storagePath;
}
