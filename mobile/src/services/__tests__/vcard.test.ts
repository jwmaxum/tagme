import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import jsQR from "jsqr";
import { exchangeToken } from "../exchange.ts";
import { buildVCard } from "../vcard.ts";

const card = {
  name: "陳怡君", alternateName: "Alice Chen", company: "Studio, Inc.", department: "제품;디자인",
  title: "디렉터", phone: "+82 10 0000 1234", email: "alice@example.test",
  website: "https://example.test/card?a=1,2;b=3", address: "서울시 중구, 101호",
  id: "hidden-id", ownerId: "hidden-uid", verified: true, locationTag: "hidden-place",
  locationLat: 37.123, originalImagePath: "private.png", scanProof: "hidden-proof",
};
const unfold = (value: string) => value.replace(/\r\n[ \t]/g, "");

test("vCard 3.0 contains only contact fields, never TagMe identity, place or verification data", () => {
  const result = buildVCard(card);
  assert.equal(result, [
    "BEGIN:VCARD", "VERSION:3.0", "N:;陳怡君;;;", "FN:陳怡君", "NICKNAME:Alice Chen",
    "ORG:Studio\\, Inc.;제품\\;디자인", "TITLE:디렉터", "TEL;TYPE=CELL:+82 10 0000 1234",
    "EMAIL;TYPE=INTERNET,WORK:alice@example.test", "URL:https://example.test/card?a=1,2;b=3",
    "ADR;TYPE=WORK:;;서울시 중구\\, 101호;;;;", "END:VCARD", "",
  ].join("\r\n"));
  assert.equal(exchangeToken(result), null);
});

test("optional values are independent, and concealed values never leak into a different field", () => {
  const nameOnly = buildVCard(card, {
    alternateName: false, phone: false, email: false, company: false,
    title: false, department: false, address: false, website: false,
  });
  assert.equal(nameOnly, "BEGIN:VCARD\r\nVERSION:3.0\r\nN:;陳怡君;;;\r\nFN:陳怡君\r\nEND:VCARD\r\n");
  assert.match(buildVCard(card, { company: false }), /\r\nORG:;제품\\;디자인\r\n/);
  assert.match(buildVCard(card, { department: false }), /\r\nORG:Studio\\, Inc\.\r\n/);
  const sparse = buildVCard({ name: " 山田 太郎 ", company: " ", phone: "", email: "t@example.test" });
  assert.match(sparse, /FN:山田 太郎\r\nEMAIL;TYPE=INTERNET,WORK:t@example\.test\r\nEND:VCARD/);
});

test("escaped delimiters and embedded newlines cannot inject new vCard properties", () => {
  const result = unfold(buildVCard({
    ...card, name: "A\\B;C,D", title: "대표\r\nNOTE:spoof", address: "A\rB\nC\u2028D\u0000E",
    email: "test@example.test\nEMAIL:fake", phone: "010\rTEL:fake", website: "https://x.test\r\nEND:VCARD",
  }));
  assert.ok(result.includes("FN:A\\\\B\\;C\\,D\r\n"));
  assert.ok(result.includes("TITLE:대표\\nNOTE:spoof\r\n"));
  assert.ok(result.includes("ADR;TYPE=WORK:;;A\\nB\\nC\\nD E;;;;\r\n"));
  assert.doesNotMatch(result, /\r\n(?:NOTE|TEL|EMAIL|URL)[:;]/);
  assert.equal(result.match(/\r\nEND:VCARD/g)?.length, 1);
  for (const website of ["javascript:alert(1)", "tagme://card?t=t", "https://user@x.test"]) {
    assert.doesNotMatch(buildVCard({ ...card, website }), /\r\nURL:/);
  }
});

test("line folding keeps Unicode names and addresses intact up to 75 UTF-8 bytes per line", () => {
  const address = "서초구 中山區 𠮷田 القاهرة ".repeat(12).trim();
  const result = buildVCard({ ...card, address });
  assert.match(result, /\r\n /);
  for (const line of result.split("\r\n")) {
    assert.ok(Buffer.byteLength(line) <= 75);
    assert.equal(Buffer.from(line).toString("utf8"), line);
  }
  assert.ok(unfold(result).includes("ADR;TYPE=WORK:;;" + address + ";;;;\r\n"));
});

test("the mobile QR encoder round-trips international vCard contact bytes through jsQR", () => {
  // react-native-qrcode-svg delegates its matrix to this encoder.
  const qr = createRequire(import.meta.url)("qrcode");
  const contact = buildVCard({ ...card, name: "佐藤 蓮", alternateName: "Ren Sato", title: "مدير التصميم" });
  const { modules } = qr.create(contact, { errorCorrectionLevel: "M" });
  const scale = 6;
  const width = (modules.size + 8) * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (!modules.get(y, x)) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const pixel = (((y + 4) * scale + dy) * width + (x + 4) * scale + dx) * 4;
          pixels.fill(0, pixel, pixel + 3);
        }
      }
    }
  }
  const scanned = jsQR(pixels, width, width);
  assert.equal(scanned?.data, contact);
});
