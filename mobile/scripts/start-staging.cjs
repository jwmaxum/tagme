const { spawnSync } = require("node:child_process");
const { root, project, session, stagingEnv } = require("./staging-env.cjs");

if (process.argv.length > 2) throw new Error("스테이징은 npm run start:staging으로 같은 Wi-Fi에서만 실행해 주세요.");
console.log("TagMe staging · " + project + " · LAN" + (session ? " · QR test" : ""));
const result = spawnSync(process.execPath, [
  require.resolve("expo/bin/cli"), "start", "--go", "--lan", "--port", "8081", "--max-workers", "2",
], {
  cwd: root, stdio: "inherit",
  env: stagingEnv,
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
