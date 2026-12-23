import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { parsePhoneNumberFromString, isSupportedCountry, type CountryCode } from "libphonenumber-js/max";
import { GoogleAuth } from "google-auth-library";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { TAGME_CONTACT_ENCRYPTION_KEY } from "./config";

const packageName = "tagme.bazier.stage";
const digest = (secret: string, value: string) => createHmac("sha256", secret).update(value).digest("base64url");
function key() {
  const secret = TAGME_CONTACT_ENCRYPTION_KEY.value()?.trim();
  if (!secret || secret.length < 32) throw new HttpsError("internal", "Unavailable");
  return digest(secret, "tagme/ocr/v1");
}

export function normalizeNumber(input: string, country = "KR") {
  const region = isSupportedCountry(country) ? country as CountryCode : "KR";
  const result = parsePhoneNumberFromString(input, { defaultCountry: region, extract: false });
  return result?.isValid() ? result.number : "";
}

const claims = z.object({
  v:z.literal(1), nonce:z.string().uuid(), until:z.number().int(), country:z.string().length(2),
  mail:z.string(), numbers:z.array(z.string()).max(8),
}).strict();

// No OCR text, email or number is encoded in the proof. Its nonce also binds
// the device verdict to this individual scan.
export function makeProof(email: string, phones: string[], country: string, now = Date.now()) {
  const secret = key();
  const nonce = randomUUID();
  const fingerprint = (item:string) => digest(secret, nonce + ":" + item);
  const data = {
    v:1, nonce, until:now+1800000, country,
    mail:email ? fingerprint(email.trim().toLowerCase()) : "",
    numbers: phones.slice(0,8).map(p=>normalizeNumber(p,country)).filter(Boolean).map(fingerprint),
  };
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return body + "." + digest(secret,body);
}

export function validateScan(proof:string,email:string,phone:string,now=Date.now()){
  const [body,mac,extra] = proof.split(".");
  const secret = key();
  const invalid = () => new HttpsError("invalid-argument","Check scanned information");
  if(!body || !mac || extra!==undefined || !/^[\w-]{43}$/.test(mac) ||
    !timingSafeEqual(Buffer.from(mac),Buffer.from(digest(secret,body)))) throw invalid();
  const data=claims.parse(JSON.parse(Buffer.from(body,"base64url").toString("utf8")));
  if(data.until <= now || !data.mail ||
     digest(secret,data.nonce+":"+email.trim().toLowerCase())!==data.mail) throw invalid();
  const number=normalizeNumber(phone,data.country);
  return number && data.numbers.includes(digest(secret,data.nonce+":"+number)) ? number : "";
}

const deviceSchema=z.object({
  number:z.string().min(4).max(64).regex(/^[+0-9 ().-]+$/),
  region:z.string().regex(/^[A-Z]{2}$/), token:z.string().min(20).max(16000),
}).strict();
const payload=z.object({
  requestDetails:z.object({requestPackageName:z.string(),requestHash:z.string(),timestampMillis:z.coerce.number()}),
  appIntegrity:z.object({appRecognitionVerdict:z.string(),packageName:z.string()}),
  deviceIntegrity:z.object({deviceRecognitionVerdict:z.array(z.string())}),
});
export function validVerdict(value:unknown,proof:string,number:string,region:string,now=Date.now()){
  const result=payload.safeParse(value);
  if(!result.success)return false;
  const {requestDetails:req,appIntegrity:app,deviceIntegrity:device}=result.data;
  const hash=createHash("sha256").update(["tagme-sim-v1",proof,number,region].join("\n")).digest("base64url");
  return req.requestHash===hash && req.requestPackageName===packageName &&
    req.timestampMillis<=now+30000 && now-req.timestampMillis<=1800000 &&
    app.packageName===packageName && app.appRecognitionVerdict==="PLAY_RECOGNIZED" &&
    device.deviceRecognitionVerdict.includes("MEETS_DEVICE_INTEGRITY");
}

export async function checkDevice(proof:string,matched:string,devicePhone?:string){
  if(!matched || !devicePhone) return false;
  try {
    const {number,region,token}=deviceSchema.parse(JSON.parse(devicePhone));
    if(normalizeNumber(number,region)!==matched) return false;
    const auth=new GoogleAuth({scopes:["https://www.googleapis.com/auth/playintegrity"]});
    const client=await auth.getClient();
    const response=await client.request<{tokenPayloadExternal?:unknown}>({
      url:"https://playintegrity.googleapis.com/v1/"+packageName+":decodeIntegrityToken",
      method:"POST",data:{integrity_token:token},timeout:7000,retry:false,
    });
    return validVerdict(response.data.tokenPayloadExternal,proof,number,region);
  } catch {
    // Missing device number, unavailable attestation or bad token must never award a badge.
    return false;
  }
}
