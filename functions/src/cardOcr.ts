import { copyFile, mkdtemp, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { createHmac } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { findPhoneNumbersInText, type CountryCode } from "libphonenumber-js/max";
import { z } from "zod";
import { TAGME_CONTACT_ENCRYPTION_KEY } from "./config";
import { makeProof } from "./deviceCheck";

const models = {
  ko:["kor","KR"], en:["eng","US"], ja:["jpn","JP"], "zh-Hans":["chi_sim","CN"],
  "zh-Hant":["chi_tra","TW"], id:["ind","ID"], es:["spa","ES"], fr:["fra","FR"], ar:["ara","SA"],
} as const;
const input = z.object({
  action:z.literal("scan"),
  image:z.string().min(40).max(4_000_000),
  locale:z.enum(["ko","en","ja","zh-Hans","zh-Hant","id","es","fr","ar"]),
}).strict();
const invalid = () => new HttpsError("invalid-argument", "Invalid card image");

// Pre-registration requests are anonymous. Store only counters in a bounded
// set of keyed buckets. Never persist the source address, photo or OCR text.
async function throttle(ip:string) {
  const secret = TAGME_CONTACT_ENCRYPTION_KEY.value()?.trim();
  if (!secret || secret.length < 32) throw new HttpsError("internal","Unavailable");
  const bucket = createHmac("sha256",secret).update("tagme/ocr/limit/v1\0"+ip).digest("hex").slice(0,4);
  const db = getFirestore();
  const ref = db.collection("ocrWindows").doc(bucket);
  await db.runTransaction(async tx => {
    const previous = await tx.get(ref);
    const window = Math.floor(Date.now()/600_000);
    const count = previous.get("window")===window ? Number(previous.get("count")) : 0;
    if (count>=20) throw new HttpsError("resource-exhausted","Please retry later");
    tx.set(ref,{window,count:count+1});
  });
}

export function extractScan(text:string, country:CountryCode) {
  const email = text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0].toLowerCase() ?? "";
  if (/\b010[ .-]?\d{4}[ .-]?\d{4}\b/.test(text)) country="KR";
  const matches = findPhoneNumbersInText(text,country);
  const mobile = matches.find(m=>m.number.getType()==="MOBILE") ?? matches[0];
  const numbers = matches.map(m=>m.number.number);
  return { text, email, phone: mobile?.number.number ?? "", scanProof: makeProof(email,numbers,country) };
}

export async function recognizeCard(bytes: Buffer, locale:keyof typeof models) {
  const [language,country]=models[locale];
  const { default: sharp } = await import("sharp");
  const image = sharp(bytes, {limitInputPixels: 5_000_000, failOn:"warning"});
  const meta = await image.metadata();
  if (!["jpeg","png"].includes(meta.format) || (meta.pages ?? 1)!==1 ||
      Math.min(meta.width,meta.height)<120 || Math.max(meta.width,meta.height)>4096) throw invalid();
  const pixels = await image.autoOrient().resize(1800,1800,{fit:"inside",withoutEnlargement:true})
    .removeAlpha().greyscale().normalize().png().toBuffer();
  // The worker requires one directory for all languages. Only model files
  // are staged there, never input images, OCR output or verification data.
  const languages = [...new Set([language,"eng"])];
  const dir = await mkdtemp(join(tmpdir(),"tagme-models-"));
  const paths = languages.map(code=>join(dir,code+".traineddata.gz"));
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let timer: NodeJS.Timeout | undefined;
  try {
    for (const [index,code] of languages.entries()) {
      await copyFile(join(dirname(require.resolve("@tesseract.js-data/"+code)),
        "4.0.0_best_int",code+".traineddata.gz"), paths[index]);
    }
    worker = await createWorker(languages.join("+"),OEM.LSTM_ONLY,{
      langPath: process.platform === "win32" ? relative(process.cwd(),dir) : dir,
      cacheMethod:"none",errorHandler:()=>{},
    });
    await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT, user_defined_dpi:"300"});
    const {data} = await Promise.race([
      worker.recognize(pixels),
      new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(invalid()),45_000);}),
    ]);
    const text = data.text.trim().slice(0,6000);
    if (!text) throw invalid();
    return extractScan(text,country);
  } finally {
    clearTimeout(timer);
    await worker?.terminate();
    await Promise.allSettled(paths.map(path=>unlink(path)));
    await rmdir(dir);
  }
}

export async function scanCard(request:unknown,ip:string) {
  const parsed = input.safeParse(request);
  if (!parsed.success || !/^(?:\/9j\/|iVBORw0KGgo)[a-zA-Z0-9+/]*={0,2}$/.test(parsed.data.image)) throw invalid();
  await throttle(ip);
  try {
    return await recognizeCard(Buffer.from(parsed.data.image,"base64"),parsed.data.locale);
  } catch {
    throw invalid();
  }
}
