import assert from "node:assert/strict";
import test from "node:test";
import jsQR from "jsqr";
import { contactQr, levels } from "../contactQr.ts";
import { exchangeToken } from "../exchange.ts";

const card = {
  name:"김지수", alternateName:"Jisoo Kim", phone:"010-0000-0000", email:"jisoo@example.test",
  department:"연구소", title:"디자이너", company:"Studio", website:"https://example.test", address:"서울 중구",
};

test("a public QR is the exact selected vCard at each error correction level", () => {
  for (const level of levels) {
    const {qr,vcard} = contactQr(card,{email:false,department:false},level);
    assert.ok(qr && vcard);
    assert.doesNotMatch(vcard, /EMAIL|jisoo@|연구소|tagme:\/\//i);
    const size = (qr.length + 8) * 5;
    const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
    qr.forEach((row,y) => row.forEach((black,x) => {
      if (black) for(let j=0;j<5;j++)for(let i=0;i<5;i++) {
        const n=(((y+4)*5+j)*size+(x+4)*5+i)*4;
        pixels.fill(0,n,n+3);
      }
    }));
    const decoded = jsQR(pixels, size, size);
    assert.equal(decoded?.data,vcard);
    assert.equal(exchangeToken(decoded!.data),null);
  }
});

test("insufficient or oversized data never generates a stale or incomplete contact", () => {
  assert.ok(contactQr(card,{phone:false,email:false},"L").error);
  assert.ok(contactQr({...card,address:"한".repeat(500)},{},"H").error);
  assert.ok(contactQr({...card,address:"한".repeat(500)},{address:false},"H").qr);
});
