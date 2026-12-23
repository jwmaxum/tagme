import assert from "node:assert/strict";
import test from "node:test";
import { locales, translator } from "../../i18n/catalog.ts";
import { exchange } from "../../i18n/exchange.ts";
import { exchangeError, exchangeToken, orderedCards, paperCardFrom, paperError, type ExchangedCard } from "../exchange.ts";

test("live exchange only accepts the bounded signed TagMe URI shape", () => {
  const body = "y_D3-6";
  const signature = "S".repeat(43);
  const token = body + "." + signature;
  const uri = "tagme://card?t=" + token;
  assert.equal(exchangeToken(uri), token);
  for (const invalid of [
    "", token, "tagme://card?uid=demo", "https://tagme.app?t=" + token,
    "tagme://card?t=a.b", "tagme://card?t=" + "x".repeat(2005) + "." + signature,
    uri + "\n", " " + uri, uri + "&t=other", uri + "&loc=Seoul", uri + "#suffix",
    uri.replace(".", "%2E"), uri.replace("?", "/?"), uri.slice(0, -1), uri + "a",
  ]) assert.equal(exchangeToken(invalid), null);
});

const card = (id: string, name: string, addedAtMs: number): ExchangedCard => ({
  pairId: id, cardId: id, name, company: "TagMe", title: null, department: null, verified: false, source: "member",
  phone: "", email: "member@example.test", address: null, website: null, addedAtMs,
});

test("paper uploads use only edited contact fields, never an OCR proof or identity claims", () => {
  const scan = {
    ...card("a", "  陳怡君  ", 3), alternateName: " Yi ", address: "서울", website: "example.test",
    phone: "", title: "", department: "", scanProof: "untrusted", verified: true, ownerUid: "other",
  };
  const draft = paperCardFrom(scan);
  assert.deepEqual(draft, {
    name: "陳怡君", alternateName: "Yi", company: "TagMe", address: "서울", website: "https://example.test",
    phone: "", title: "", department: "", email: "member@example.test",
  });
  assert.equal(paperError(draft), "");
  for (const phone of ["٠١٢", "۰۱۲", "１２３", "010 0000 0000"]) {
    assert.equal(paperError({ ...draft, phone, email: "" }), "");
  }
  for (const values of [
    { name: "" }, { email: "" }, { phone: "01" }, { email: "invalid" }, { website: "javascript:foo" },
    { name: "a\nb" }, { company: "a".repeat(161) }, { website: "", title: "a".repeat(121) },
  ]) assert.ok(paperError(paperCardFrom({ ...draft, ...values })));
});

test("new paper and one-way member saves share a single recent-first order", () => {
  const member = { ...card("b", "Sam", 2), verified: true };
  const scan = { ...card("a", "李", 3), source: "paper" as const, company: "" };
  assert.deepEqual(orderedCards([member, scan]), [scan, member]);
});

test("received cards show newest first, break ties consistently and preserve the source order", () => {
  const cards = [card("b", "김영희", 2), card("a", "박지원", 2), card("c", "이예원", 3)];
  assert.deepEqual(orderedCards(cards).map(c => c.pairId), ["c", "a", "b"]);
  assert.deepEqual(orderedCards(cards, "name").map(c => c.name), ["김영희", "박지원", "이예원"]);
  assert.deepEqual(cards.map(c => c.pairId), ["b", "a", "c"]);
});

test("contacts search matches profile text, not private fields", () => {
  const cards = [card("a", "박지원", 1), { ...card("b", "강유나", 2), title: "Lead", department: "영업" }];
  assert.equal(orderedCards(cards, "recent", " TAGme ").length, 2);
  for (const query of ["강유".normalize("NFD"), "lead", "영업"]) {
    assert.deepEqual(orderedCards(cards, "recent", query), [cards[1]]);
  }
  assert.deepEqual(orderedCards(cards, "name", "example.test"), []);
});

test("callable errors omit untrusted details", () => {
  const message = "sensitive QR contents";
  for (const code of ["functions/invalid-argument", "functions/unauthenticated", "functions/internal"]) {
    assert.ok(!exchangeError({ code, message }).includes(message));
  }
  assert.ok(exchangeError(null).length > 0);
});

test("a gateway 401 cannot establish that the Firebase session expired", () => {
  const hint = exchangeError({ code: "functions/unauthenticated" });
  assert.match(hint, /다시 시도/);
  assert.doesNotMatch(hint, /만료|다시 로그인|로그아웃/);
});

test("alternate names are searchable across scripts without changing the public name", () => {
  const cards = [
    { ...card("a", "김민서", 1), alternateName: "Minseo Kim" },
    { ...card("b", "小林", 2), alternateName: "コバヤシ" },
    { ...card("c", "Nour", 3), alternateName: "نُور" },
    { ...card("d", "Lee", 4), alternateName: null },
  ];
  assert.deepEqual(orderedCards(cards, "recent", "MINSEO", "en"), [cards[0]]);
  assert.deepEqual(orderedCards(cards, "name", "ｺﾊﾞﾔｼ", "ja"), [cards[1]]);
  assert.deepEqual(orderedCards(cards, "name", "نور", "ar"), [cards[2]]);
  assert.deepEqual(orderedCards(cards, "recent", "김", "ko"), [cards[0]]);
  assert.equal(cards[0].name, "김민서");
});

test("name collation follows the selected language while recent order remains stable", () => {
  const rows = [card("a", "Ona", 2), card("b", "Ñina", 1), card("c", "Nuria", 3)];
  assert.deepEqual(orderedCards(rows, "name", "", "es").map(c => c.name), ["Nuria", "Ñina", "Ona"]);
  assert.deepEqual(orderedCards(rows, "name", "", "en").map(c => c.name), ["Ñina", "Nuria", "Ona"]);
  for (const locale of locales) {
    assert.deepEqual(orderedCards(rows, "recent", "", locale).map(c => c.pairId), ["c", "a", "b"]);
  }
});

test("exchange copy, time placeholders and safe error messages cover all supported languages", () => {
  for (const locale of locales) {
    const t = translator(locale, exchange);
    for (const key of Object.keys(exchange)) {
      const translated = t(key, { date: "DAY", minutes: "MIN", seconds: "SEC" });
      assert.ok(translated.trim());
      assert.doesNotMatch(translated, /\{\w+\}/);
      if (locale !== "ko") assert.doesNotMatch(translated, /[가-힣]/);
      if (key.includes("{date}")) assert.match(translated, /DAY/);
      if (key.includes("{minutes}")) assert.match(translated, /MIN.*SEC/);
    }
    for (const code of ["invalid-argument", "failed-precondition", "already-exists", "permission-denied",
      "unauthenticated", "resource-exhausted", "internal"]) {
      const key = exchangeError({ code: "functions/" + code });
      assert.ok(Object.hasOwn(exchange, key));
    }
  }
});
