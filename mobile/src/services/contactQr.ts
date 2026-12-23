import QRCode from "qrcode";
import { buildVCard, type VCardOptions } from "./vcard.ts";
import type { PaperCard } from "./exchange.ts";

export const levels = ["L","M","Q","H"] as const;
export type Level = (typeof levels)[number];

export function contactQr(card: PaperCard, options: VCardOptions, level: Level) {
  const vcard = buildVCard(card, options);
  if (!/^TEL[;:]|^EMAIL[;:]/m.test(vcard)) {
    return { error: "QR에는 전화번호나 이메일을 하나 이상 포함해 주세요." };
  }
  try {
    const { size, data } = QRCode.create(vcard, { errorCorrectionLevel: level }).modules;
    // All exports use this matrix. A white border is added at render time.
    const qr = Array.from({ length: size }, (_, row) =>
      Array.from({ length: size }, (_, col) => data[row * size + col] === 1));
    return { vcard, qr };
  } catch {
    // Do not truncate a contact or retain a previous image if encoding fails.
    return { error: "QR에 담기에는 정보가 너무 많습니다. 항목을 줄여 주세요." };
  }
}
