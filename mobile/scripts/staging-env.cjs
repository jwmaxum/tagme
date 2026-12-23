// Use only the verified web config for this staging project. No .env fallback.
const { existsSync, readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { parseEnv } = require("node:util");

const root = resolve(__dirname, "..");
const project = JSON.parse(readFileSync(resolve(root, "../.firebaserc"), "utf8")).projects.staging;
if (!project || project.startsWith("demo-") || project !== require("../app.json").expo.extra.firebaseProjectId) {
  throw new Error(".firebaserc의 staging과 app.json의 Firebase 프로젝트를 확인해 주세요.");
}
const file = resolve(root, ".env.staging.local");
if (!existsSync(file)) throw new Error("docs/AUTH_FIRESTORE.md에 따라 mobile/.env.staging.local을 설정해 주세요.");
const values = parseEnv(readFileSync(file, "utf8"));
const fields = ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"];
const config = Object.fromEntries(fields.map(field => {
  const key = "EXPO_PUBLIC_FIREBASE_" + field;
  if (!values[key] || values[key].startsWith("your_")) throw new Error(key + " 설정이 필요합니다.");
  return [key, values[key]];
}));
// A named device check keeps its login separate from normal staging on each phone.
const session = process.env.TAGME_QR_TEST_SESSION || "";
if (session && !/^[a-z0-9][a-z0-9-]{0,31}$/.test(session)) {
  throw new Error("QR 시험 이름은 소문자와 숫자로 시작하고, 소문자·숫자·하이픈만 32자까지 입력해 주세요.");
}
if (session) config.EXPO_PUBLIC_QR_TEST_SESSION = session;
if (config.EXPO_PUBLIC_FIREBASE_PROJECT_ID !== project
    || config.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN !== project + ".firebaseapp.com"
    || !config.EXPO_PUBLIC_FIREBASE_APP_ID.startsWith("1:" + config.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID + ":web:")) {
  throw new Error("스테이징 프로젝트와 Firebase 웹 앱 설정이 일치하지 않습니다.");
}

const env = { ...process.env };
for (const key of Object.keys(env)) {
  if (/^(EXPO_PUBLIC_|EXPO_PACKAGER_PROXY_URL|EXPO_NO_CLIENT_ENV_VARS|FIREBASE_AUTH_EMULATOR_HOST|FIRESTORE_EMULATOR_HOST)/i.test(key)) {
    delete env[key];
  }
}
module.exports = {
  root, project, session,
  stagingEnv: { ...env, ...config, EXPO_NO_DOTENV: "1", EXPO_PUBLIC_APP_ENV: "staging", EXPO_PUBLIC_USE_FIREBASE_EMULATORS: "0" },
};
