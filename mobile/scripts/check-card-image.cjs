// Local, offline readability check. Never print the QR, the file path or image data.
const { createRequire } = require("node:module");
const path = require("node:path");
const jsQR = require("jsqr");
const server = createRequire(path.resolve(__dirname, "../../functions/package.json"));

async function check(file) {
  const sharp = server("sharp");
  const { exchangeToken } = await import("../src/services/exchange.ts");
  const { data, info } = await sharp(file, { limitInputPixels: 18000000 })
    .resize({width: 2400, height: 3600, fit:"inside", withoutEnlargement:true})
    .toColourspace("srgb").ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const decoded = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  if (decoded?.data.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n")) {
    const content = decoded.data.replace(/\r\n[ \t]/g, "");
    if (!content.endsWith("\r\nEND:VCARD\r\n") || !/^FN:.+/m.test(content) ||
        !/^N:.+/m.test(content) || !/^(TEL|EMAIL)[;:].+/m.test(content) ||
        /^(?:NOTE|UID|GEO|PHOTO):|tagme:\/\//im.test(content)) throw Error();
    console.log("기본 카메라용 vCard 3.0 연락처 QR 판독 성공");
    return;
  }
  const token = decoded && exchangeToken(decoded.data);
  if (!token) throw new Error();
  const claims = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString("utf8"));
  if (claims.v !== 2 || typeof claims.tokenId !== "string" ||
      Object.keys(claims).sort().join(",") !== "tokenId,v") throw new Error();
  console.log("인쇄용 QR 판독 성공. 서명과 철회 상태는 서버에서 확인하세요.");
}

check(process.argv[2]).catch(() => {
  console.error("인쇄용 QR을 읽지 못했습니다. 명함 이미지와 설치된 패키지를 확인하세요.");
  process.exitCode = 1;
});
