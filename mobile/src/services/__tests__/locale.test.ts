import test from "node:test";
import assert from "node:assert/strict";
import { account } from "../../i18n/account.ts";
import { ocr } from "../../i18n/ocr.ts";
import { demo } from "../../i18n/demo.ts";
import { exchange } from "../../i18n/exchange.ts";
import { shell } from "../../i18n/shell.ts";
import { vcard } from "../../i18n/vcard.ts";
import { matching } from "../../i18n/matching.ts";
import { saveImprovements } from "../../i18n/saveImprovements.ts";
import { radar } from "../../i18n/radar.ts";
import { points } from "../../i18n/points.ts";
import { detectLanguage, locales, translator, validPreference } from "../../i18n/catalog.ts";

test("auto follows platform preferences, Chinese scripts and regional variants", () => {
  for (const [language, expected] of [
    ["ko-KR","ko"],["en_GB","en"],["zh-TW","zh-Hant"],["zh-HK","zh-Hant"],["zh-MO","zh-Hant"],
    ["zh-SG","zh-Hans"],["zh-Hans-HK","zh-Hans"],["zh-Hant-CN","zh-Hant"],["ja-JP","ja"],
    ["in-ID","id"],["id-ID","id"],["es-MX","es"],["fr-CA","fr"],["ar-EG","ar"],
  ]) assert.equal(detectLanguage([language]),expected);
  assert.equal(detectLanguage(["de-DE","fr-CH","en"]), "fr");
  assert.equal(detectLanguage(["de"]), "en");
  assert.equal(detectLanguage([]), "en");
  assert.ok([...locales,"auto"].every(validPreference));
  for (const bad of ["zh", "", null, "constructor", "AUTO"]) assert.ok(!validPreference(bad));
});

test("all dictionaries provide every translation with intact placeholders", () => {
  const vars=(s:string)=>s.match(/\{[\w]+\}/g)?.sort()??[];
  for (const dict of [account,exchange,shell,demo,ocr,vcard,matching,saveImprovements,radar,points]) {
    for(const [key,entries] of Object.entries(dict)) {
      assert.equal(entries.length,locales.length-1);
      for(const entry of entries){
        assert.ok(entry.trim(),key);
        assert.deepEqual(vars(entry),vars(key),key);
      }
    }
  }
});
test("contact and member QR actions remain distinct in every locale", () => {
  const keys = ["연락처 QR", "회원 QR 보기", "회원 QR 스캔", "명함에 QR 넣기"];
  for (const key of keys) assert.ok(Object.hasOwn(vcard, key), key);
  for (const locale of locales) {
    const t = translator(locale, vcard);
    const actions = keys.map(key => t(key));
    assert.equal(new Set(actions).size, actions.length, locale);
    if (locale !== "ko") {
      for (const key of Object.keys(vcard)) assert.doesNotMatch(t(key), /[가-힣]/, locale);
    }
  }
});

test("validation fields localize at display time without changing names", () => {
  const dictionary={...demo,...exchange,...account,...shell,...ocr,...vcard};
  for(const locale of locales.slice(1)){
    const t=translator(locale,dictionary);
    const message=t("추가 이름 항목은 줄바꿈 없이 120자 이내로 입력해 주세요.");
    assert.ok(message.includes("120"));
    assert.doesNotMatch(message,/[가-힣]|\{.*\}/);
    assert.doesNotMatch(t("이름 항목을 입력해 주세요."),/[가-힣]|\{.*\}/);
    assert.equal(t("陳美玲"),"陳美玲");
    assert.equal(t("constructor"),"constructor");
  }
});
