import React, {createContext, useContext, useMemo, useState, useEffect} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocales } from "expo-localization";
import { detectLanguage, translator, validPreference, type Locale, type Preference } from "./catalog";
import { ocr } from "./ocr";
import { account } from "./account";
import { exchange } from "./exchange";
import { shell } from "./shell";
import { demo } from "./demo";
import { vcard } from "./vcard";
import { matching } from "./matching";
import { radar } from "./radar";
import { saveImprovements } from "./saveImprovements";
import { points } from "./points";

const dictionary = { ...demo, ...exchange, ...account, ...shell, ...ocr, ...vcard,
  ...matching, ...radar, ...saveImprovements, ...points };
const key = "tagme.locale.v1";
type Settings = {
  locale: Locale; preference: Preference; rtl: boolean; t: ReturnType<typeof translator>;
  choose: (value: Preference) => Promise<void>;
};
const LanguageContext = createContext<Settings>({
  locale:"ko", preference:"auto", rtl:false, t:translator("ko", dictionary), choose:async()=>{},
});

export function LanguageProvider({children}: React.PropsWithChildren) {
  const device = useLocales();
  const [preference, setPreference] = useState<Preference>();
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(key).then(value => {
      if (active) setPreference(validPreference(value) ? value : "auto");
    }, () => { if (active) setPreference("auto"); });
    return () => { active = false; };
  }, []);
  const locale = preference && preference !== "auto" ? preference : detectLanguage(device.map(l=>l.languageTag));
  const value = useMemo<Settings>(()=>({
    preference: preference ?? "auto", locale, rtl: locale === "ar", t: translator(locale, dictionary),
    choose: async (next) => { await AsyncStorage.setItem(key,next); setPreference(next); },
  }), [preference,locale]);
  return <LanguageContext.Provider value={value}>{preference && children}</LanguageContext.Provider>;
}
export const useI18n = () => useContext(LanguageContext);
