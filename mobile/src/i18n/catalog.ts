export const locales = ["ko", "en", "ja", "zh-Hans", "zh-Hant", "id", "es", "fr", "ar"] as const;
export type Locale = (typeof locales)[number];
export type Preference = Locale | "auto";
export type Dictionary = Record<string, readonly [string,string,string,string,string,string,string,string]>;
export type Values = Record<string, string | number>;
export const labels: Record<Locale, string> = {
  ko: "한국어", en: "English", ja: "日本語", "zh-Hans": "简体中文", "zh-Hant": "繁體中文",
  id: "Bahasa Indonesia", es: "Español", fr: "Français", ar: "العربية",
};

export function validPreference(value: unknown): value is Preference {
  return value === "auto" || locales.some(l => l === value);
}

export function detectLanguage(tags: readonly string[]): Locale {
  for (const tag of tags) {
    const [code, ...parts] = tag.toLowerCase().replace(/_/g, "-").split("-");
    if (code === "zh") {
      if (parts.includes("hans")) return "zh-Hans";
      return parts.some(p => ["hant", "tw", "hk", "mo"].includes(p)) ? "zh-Hant" : "zh-Hans";
    }
    if (code === "in") return "id";
    if (locales.some(l => l === code)) return code as Locale;
  }
  return "en";
}

export function translator(locale: Locale, dictionary: Dictionary) {
  const index = locales.indexOf(locale) - 1;
  return function t(key: string, values: Values = {}): string {
    if (!key) return "";
    // Model validation can run outside React. Localize its field and limit at render time.
    const limit = /^(.+) 항목은 줄바꿈 없이 (\d+)자 이내로 입력해 주세요\.$/.exec(key);
    if (limit) return t("{field} 항목은 줄바꿈 없이 {max}자 이내로 입력해 주세요.", {field:t(limit[1]), max:limit[2]});
    const required = /^(.+) 항목을 입력해 주세요\.$/.exec(key);
    if (required && required[1] !== "{field}") return t("{field} 항목을 입력해 주세요.", {field:t(required[1])});
    const row = Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key] : undefined;
    const message = row?.[index] ?? key;
    return message.replace(/\{([A-Za-z0-9_]+)\}/g, (token, field: string) =>
      Object.prototype.hasOwnProperty.call(values, field) ? String(values[field]) : token);
  };
}
