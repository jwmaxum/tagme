// Build only the staging Android app. Nothing is uploaded to a store.
const { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } = require("node:fs");
const { resolve, join } = require("node:path");
const { spawnSync } = require("node:child_process");
const { root, project, stagingEnv } = require("./staging-env.cjs");
const app = require("../app.json").expo;
const native = require("../../google-services.json");
const windows = process.platform === "win32";
const android = join(root, "android");
const env = { ...stagingEnv, CI:"1", EXPO_NO_GIT_STATUS:"1", NODE_ENV:"production" };
delete env.EXPO_PUBLIC_QR_TEST_SESSION;
for (const name of Object.keys(env)) if (/^(TAGME_ANDROID_|TAGME_QR_TEST_SESSION|ORG_GRADLE_PROJECT_.*(password|secret))/i.test(name)) delete env[name];
const expected = "tagme.bazier.stage";
if (project !== "tagme-fe380" || native.project_info.project_id !== project ||
    native.project_info.project_number !== env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
    app.android.package !== expected ||
    !native.client.some(c => c.client_info.android_client_info.package_name === expected)) {
  throw Error("Android 앱 또는 Firebase 스테이징 구성이 일치하지 않습니다.");
}

function run(executable, args, cwd = root, variables = env) {
  const result = spawnSync(executable,args,{env:variables,cwd,stdio:"inherit",windowsHide:true});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const mode = process.argv[2] || "release";
if (!["prebuild","release","bundle-js"].includes(mode)) throw Error("Invalid build mode");
const cli = require.resolve("expo/bin/cli");
if (mode === "bundle-js") {
  run(process.execPath,[cli,"export","--platform","android","--max-workers","2","--output-dir",".expo/staging-android"]);
  process.exit(0);
}
if (mode === "prebuild" || !existsSync(join(android,"gradlew"))) {
  run(process.execPath,[cli,"prebuild","--platform","android","--no-install","--template","./node_modules/expo/template.tgz"]);
}
const properties = join(android,"gradle/wrapper/gradle-wrapper.properties");
const distribution = readFileSync(properties,"utf8");
if (!distribution.includes("services.gradle.org/distributions/gradle-9.4.1-bin.zip")) throw Error("Review Gradle checksum");
const checksum = "2ab2958f2a1e51120c326cad6f385153bb11ee93b3c216c5fccebfdfbb7ec6cb";
const pinned = distribution.replace(/^distributionSha256Sum=.*\r?\n?/gm,"")
  .replace(/^networkTimeout=\d+/m,"networkTimeout=120000").trimEnd()+"\ndistributionSha256Sum="+checksum+"\n";
if (distribution !== pinned) writeFileSync(properties,pinned);
if (mode === "prebuild") process.exit(0);

const sdk = env.ANDROID_HOME || env.ANDROID_SDK_ROOT;
if (!env.JAVA_HOME || !sdk) throw Error("JAVA_HOME 및 ANDROID_HOME을 확인하세요.");
const java = tool => join(env.JAVA_HOME,"bin",tool+(windows ? ".exe":""));
const wrapper = join(android,"gradle/wrapper/gradle-wrapper.jar");
env.ANDROID_HOME = sdk;
env.TAGME_BUILD_NUMBER = env.TAGME_BUILD_NUMBER || "1";
if (!/^[1-9]\d{0,9}$/.test(env.TAGME_BUILD_NUMBER) || Number(env.TAGME_BUILD_NUMBER) > 2100000000) throw Error("Invalid version code");
const store = process.env.TAGME_ANDROID_STORE;
const alias = process.env.TAGME_ANDROID_ALIAS;
const password = process.env.TAGME_ANDROID_PASSWORD;
if (!(store && existsSync(store) && alias && password)) throw Error("스테이징 서명 설정이 필요합니다.");
const signEnv = { ...env, TAGME_ANDROID_PASSWORD: password };
const tools = join(sdk,"build-tools","37.0.0");
const apksigner = join(tools,"lib","apksigner.jar");
run(java("keytool"),["-list","-alias",alias,"-keystore",resolve(store),"-storepass:env","TAGME_ANDROID_PASSWORD"],android,signEnv);
run(java("java"),["-classpath",wrapper,"org.gradle.wrapper.GradleWrapperMain",
  "--no-parallel","--max-workers=2","--no-daemon","--console=plain",
  "-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=640m -XX:ActiveProcessorCount=2 -Dfile.encoding=UTF-8",
  "-Pkotlin.compiler.execution.strategy=in-process","-Pandroid.enableMinifyInReleaseBuilds=false",
  "-PreactNativeArchitectures=arm64-v8a","--init-script",join(__dirname,"internal-android.gradle"),
  ":app:assembleRelease",":app:bundleRelease"],android);
const dir=join(root,"build","internal");
mkdirSync(dir,{recursive:true});
const base=join(dir,"TagMe-stage-"+env.TAGME_BUILD_NUMBER);
const apk=base+".apk", aab=base+".aab";
const unsigned=join(android,"app/build/outputs/apk/release/app-release-unsigned.apk");
const bundle=join(android,"app/build/outputs/bundle/release/app-release.aab");
if (!existsSync(unsigned) || !existsSync(bundle)) throw Error("Unsigned outputs are missing.");
run(java("java"),["-jar",apksigner,"sign","--ks",resolve(store),"--ks-key-alias",alias,
  "--ks-pass","env:TAGME_ANDROID_PASSWORD","--out",apk,unsigned],android,signEnv);
run(java("java"),["-jar",apksigner,"verify",apk],android);
copyFileSync(bundle,aab);
run(java("jarsigner"),["-keystore",resolve(store),"-storepass:env","TAGME_ANDROID_PASSWORD",aab,alias],android,signEnv);
run(java("jarsigner"),["-verify",aab],android);
console.log("TagMe staging build ready",apk,aab);
