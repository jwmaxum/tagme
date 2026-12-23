import assert from "node:assert/strict";
import test from "node:test";
import { parseBusinessCardText } from "../cardOcrParser.ts";
import { deviceFields, saveDeviceContact, type DeviceBook } from "../deviceContact.ts";
import { saveImprovements } from "../../i18n/saveImprovements.ts";
import { locales, translator } from "../../i18n/catalog.ts";

const card = {
  name: "테스트", alternateName: "Test", phone: "+82 10 0000 1234", email: "user@example.test",
  company: "테스트 회사", department: "설계팀", title: "CTO",
  website: "https://www.example.co.kr/studio?q=5#contact", address: "서울시 중구 가상로 125",
};

test("OCR preserves multi-label domains, paths and query strings alongside email and phone", () => {
  for (const [line, website] of [
    ["www.example.co.kr", "https://www.example.co.kr"],
    ["M.010-0000-1234 W.www.example.co.kr", "https://www.example.co.kr"],
    ["010-0000-1234 www.example.co.kr/lab", "https://www.example.co.kr/lab"],
    ["user@example.test http://en.example.co.uk/contact", "http://en.example.co.uk/contact"],
    ["W: HTTPS://www.example.co.kr/studio?q=5#contact", card.website],
    ["Website: api.example.test:8443/lab", "https://api.example.test:8443/lab"],
    ["hello.world@www.example.co.kr", ""],
    ["ftp://example.test/path", ""],
    ["https://person@example.test", ""],
  ]) assert.equal(parseBusinessCardText(line).website, website);
});

test("OCR separates a street address and all three contact channels on one line", () => {
  const parsed = parseBusinessCardText(
    "주소: 서울시 중구 가상로 125 | M. +82 (0)10-0000-1234 | Email: User@example.test | W. " + card.website);
  assert.equal(parsed.address, card.address);
  assert.equal(parsed.phone, "010-0000-1234");
  assert.equal(parsed.email, card.email);
  assert.equal(parsed.website, card.website);
  assert.equal(parseBusinessCardText("住所：東京都港区芝1-2-3").address, "東京都港区芝1-2-3");
  assert.equal(parseBusinessCardText("Address: 13 Example Road").address, "13 Example Road");
});

function device(overrides: Partial<DeviceBook> = {}): DeviceBook {
  return {
    requestAccess: async () => true,
    count: async () => 0, read: async () => [],
    create: async () => ({id:"contact"}),
    ...overrides,
  };
}

test("native contact allowlist preserves all fields, without sending proof, location or unsupported URL", () => {
  const scanned = {...card, scanProof: "secret", locationTag: "private", ownerId: "private"};
  assert.deepEqual(deviceFields(scanned), {
    givenName: card.name, nickname: card.alternateName, company: card.company, department: card.department,
    jobTitle: card.title, phones: [{label:"work",number:card.phone}], emails:[{label:"work",address:card.email}],
    addresses:[{label:"work",street:card.address}], urlAddresses:[{label:"work",url:card.website}],
  });
  assert.deepEqual(deviceFields({...scanned, website:"javascript:alert()"}).urlAddresses, []);
});

test("a denied, incomplete or failed lookup creates no contact and allows a device-only retry", async () => {
  let created = 0;
  const book = device({
    requestAccess:async () => false,
    create:async () => {created++;return {id:"contact"};},
  });
  const retry = () => saveDeviceContact(card, async () => book);
  assert.equal(await retry(), "permission");
  book.requestAccess = async () => true;
  book.count = async () => 1;
  assert.equal(await retry(), "error");
  book.read = async () => { throw Error("unavailable"); };
  assert.equal(await retry(), "error");
  assert.equal(created, 0);
  book.count = async () => 0;
  assert.equal(await retry(), "done");
  assert.equal(created, 1);
});

test("device duplicate check covers later pages, Korean local numbers and email after card edits", async () => {
  for (const identity of [{phones:[{number:"010-0000-1234"}]}, {emails:[{address:"USER@EXAMPLE.TEST"}]}]) {
    const book = device({
      count: async () => 251,
      read: async (offset, limit) => offset === 0 ? Array.from({length:limit},()=>({})) : [identity],
    });
    assert.equal(await saveDeviceContact({...card,company:"수정"}, async () => book), "existing");
  }
});

test("near-simultaneous device saves are serialized to prevent duplicates", async () => {
  const contacts: ReturnType<typeof deviceFields>[] = [];
  const book = device({
    count: async () => contacts.length,
    read: async () => [...contacts],
    create: async contact => {contacts.push(contact);return {id:"contact"};},
  });
  const insert = () => saveDeviceContact(card, async () => book);
  assert.deepEqual(await Promise.all([insert(),insert()]), ["done","existing"]);
  assert.equal(contacts.length, 1);
});

test("device save statuses are translated for all nine locales", () => {
  for (const locale of locales) {
    const t = translator(locale, saveImprovements);
    for (const key of Object.keys(saveImprovements)) {
      assert.ok(t(key).trim());
      if (locale !== "ko") assert.doesNotMatch(t(key),/[가-힣]/);
    }
  }
});
