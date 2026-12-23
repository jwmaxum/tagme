import assert from "node:assert/strict";
import test from "node:test";
import { composition, home, localPicture, moveQr, qrPath, quiet } from "../cardComposition.ts";

const photo = { uri: "file:///card.png", width: 1750, height: 1000 };

test("card PNG geometry preserves source size, quarter turns and integer QR modules", () => {
  for (let turns = 0; turns < 4; turns++) {
    const frame = composition(photo, 61, { ...home, turns }, 2200);
    assert.deepEqual([frame.outWidth, frame.outHeight], turns % 2 ? [1000, 1750] : [1750, 1000]);
    assert.equal(frame.side, (61 + 8) * frame.unit);
    assert.ok(Number.isInteger(frame.unit) && frame.unit >= 2);
    assert.equal(frame.outWidth - frame.left - frame.side, 25);
    assert.equal(frame.outHeight - frame.top - frame.side, 25);
  }
});

test("resizing, moving and clamping the QR never clips dense card contacts", () => {
  for (const count of [21, 45, 89, 177]) {
    for (const ratio of [0.01, 0.5, 1]) {
      const frame = composition(photo, count, { ...home, ratio }, 2200);
      const dragged = moveQr(home, -1e5, -1e5, 320, frame);
      assert.equal(dragged.x, 0);
      assert.equal(dragged.y, 0);
      const middle = moveQr(dragged, frame.moveX / 10, frame.moveY / 10, 350, frame);
      assert.equal(middle.x, 0.5);
      assert.equal(middle.y, 0.5);
      const moved = moveQr(middle, 1e5, 1e5, 320, frame);
      assert.deepEqual(moved, home);
      assert.ok(frame.left + frame.side < frame.outWidth);
      assert.ok(frame.top + frame.side < frame.outHeight);
    }
  }
});

test("card photo import uses local sources only, with bounded output resolution", () => {
  assert.ok(localPicture("data:image/jpeg;base64,A", true));
  assert.ok(localPicture("blob:https://localhost/abc", true));
  assert.ok(localPicture(photo.uri, false));
  assert.ok(localPicture("content://photos/12", false));
  for (const source of ["https://example.org/a.png", "data:image/svg+xml;base64,A", "javascript:alert(1)"]) {
    assert.equal(localPicture(source, true), false);
    assert.equal(localPicture(source, false), false);
  }
  assert.equal(composition({ ...photo, width: 4000, height: 2000 }, 69, home, 2200).outWidth, 2200);
  assert.throws(() => composition({ ...photo, height: 0 }, 69, home, 2200));
});

test("dark SVG runs preserve module order with a four-module white border", () => {
  assert.equal(quiet, 4);
  assert.equal(qrPath([
    [true, true, false],
    [false, true, true],
    [true, false, true],
  ]), "M4 4h2v1H4ZM5 5h2v1H5ZM4 6h1v1H4ZM6 6h1v1H6Z");
});
