import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import sharp from "sharp";
import { GoogleAuth } from "google-auth-library";
import { recognizeCard, extractScan, scanCard } from "../cardOcr";
import { validVerdict, validateScan, checkDevice, makeProof } from "../deviceCheck";
import { accountCommand } from "../accountCard";

process.env.TAGME_CONTACT_ENCRYPTION_KEY = randomBytes(32).toString("hex");
const email="member@example.test";
const number="+821023456789";
test("OCR processes a synthetic business card in memory with local models",async()=>{
  const image = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1450" height="740"><rect width="1450" height="740" fill="white"/><g font-family="Arial, sans-serif" fill="#151820" font-size="62"><text x="90" y="140">Jina Park</text><text x="90" y="280">TagMe Studio</text><text x="90" y="420">member@example.test</text><text x="90" y="570">010-2345-6789</text></g></svg>`)).jpeg().toBuffer();
  const result=await recognizeCard(image,"ko");
  assert.equal(result.email,email);
  assert.equal(result.phone,number);
  assert.equal(validateScan(result.scanProof,email,number),number);
});
test("pre-auth scan rejects invalid format, URLs, unexpected keys and unknown locales",async()=>{
  for(const image of ["https://example.test/card.jpg"," ".repeat(100), "A".repeat(4000001)]) {
    await assert.rejects(scanCard({action:"scan",locale:"ko",image},""),{code:"invalid-argument"});
  }
  for (const extra of [{locale:"invalid"},{verified:true}]) {
    await assert.rejects(scanCard({action:"scan",locale:"ko",image:"/9j/"+"A".repeat(100),...extra},""),{code:"invalid-argument"});
  }
});
test("scan proof matches OCR email and mobile line only, expires, rejects changed fields",async()=>{
  const {scanProof:proof} = extractScan("02-123-4567\n010-2345-6789\n"+email,"KR");
  assert.equal(validateScan(proof,email.toUpperCase(),number),number);
  assert.equal(validateScan(proof,email,"01023456788"),"");
  assert.throws(()=>validateScan(proof,"other@example.test",number));
  assert.throws(()=>validateScan(proof+"x",email,number));
  assert.throws(()=>validateScan(proof,email,number,Date.now()+1800001));
  assert.throws(()=>validateScan(makeProof("",[number],"KR"),email,number));
  assert.equal(await checkDevice(proof,number),false);
  assert.equal(await checkDevice(proof,number,number),false);
  assert.equal(await checkDevice(proof,"",number),false);
  assert.equal(accountCommand.safeParse({action:"load",verified:true}).success,false);
});
test("only fresh device and recognized package with matching request hash qualify",()=>{
  const now=Date.now();
  const proof=makeProof(email,[number],"KR");
  const requestHash=createHash("sha256").update(["tagme-sim-v1",proof,number,"KR"].join("\n")).digest("base64url");
  const packageName="tagme.bazier.stage";
  const data={
    requestDetails:{requestPackageName:packageName,requestHash,timestampMillis:String(now)},
    appIntegrity:{appRecognitionVerdict:"PLAY_RECOGNIZED",packageName},
    deviceIntegrity:{deviceRecognitionVerdict:["MEETS_DEVICE_INTEGRITY"]},
  };
  assert.ok(validVerdict(data,proof,number,"KR",now));
  assert.ok(!validVerdict(data,proof,number,"KR",now+1800001));
  assert.ok(!validVerdict(data,proof,"+821023456788","KR",now));
  assert.ok(!validVerdict({...data,deviceIntegrity:{}},proof,number,"KR",now));
  assert.ok(!validVerdict({...data,appIntegrity:{...data.appIntegrity,packageName:"other"}},proof,number,"KR",now));
});

test("an OCR line gets verified only when device number, scan and Play verdict all agree", async t => {
  const scan = extractScan("010-2345-6789\n" + email, "KR");
  const matched = validateScan(scan.scanProof, email, "01023456789");
  const packageName = "tagme.bazier.stage";
  const line = "010-2345-6789";
  const device = { number: line, region:"KR", token: "test-only-integrity-response" };
  const requestHash = createHash("sha256")
    .update(["tagme-sim-v1", scan.scanProof, line, "KR"].join("\n")).digest("base64url");
  let recognition = "PLAY_RECOGNIZED";
  const decode = t.mock.fn(async () => ({
    data:{tokenPayloadExternal:{
      requestDetails:{requestPackageName:packageName, requestHash, timestampMillis:String(Date.now())},
      appIntegrity:{appRecognitionVerdict:recognition, packageName},
      deviceIntegrity:{deviceRecognitionVerdict:["MEETS_DEVICE_INTEGRITY"]},
    }},
  }));
  // Only the external Play response is simulated. No device number or
  // test-specific recognition setting is accepted by the deployed endpoint.
  t.mock.method(GoogleAuth.prototype,"getClient", async () => ({ request: decode }));
  assert.equal(matched, number);
  assert.equal(await checkDevice(scan.scanProof,matched,JSON.stringify({...device, number:"01023456788"})),false);
  assert.equal(decode.mock.callCount(),0);
  assert.ok(await checkDevice(scan.scanProof,matched,JSON.stringify(device)));
  assert.equal(await checkDevice(makeProof(email,[number],"KR"),matched,JSON.stringify(device)),false);
  recognition = "UNRECOGNIZED_VERSION";
  assert.equal(await checkDevice(scan.scanProof,matched,JSON.stringify(device)),false);
});
