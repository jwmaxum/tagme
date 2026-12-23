// Use integral modules and a four-module quiet zone in the exported PNG.
// The QR and the source are laid out in output pixels, independent of screen DPI.
export const quiet = 4;
export const home = { x: 1, y: 1, ratio: 0.26, turns: 0 };
export type Placement = typeof home;
export type Picture = { uri: string; width: number; height: number };

export function localPicture(uri: string, web: boolean) {
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(uri)) return uri.length <= 36_000_000;
  return web ? /^blob:/.test(uri) : /^(?:file|content):\/\//.test(uri);
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

export function composition(photo: Picture, count: number, at: Placement, limit: number) {
  const { width, height } = photo;
  if (![width, height, count].every(n => Number.isSafeInteger(n) && n > 0)
      || count > 177 || Math.max(width / height, height / width) > 4) throw Error("Invalid dimensions");
  const modules = count + 2 * quiet;
  const scale = Math.min(limit / Math.max(width, height), Math.max(1, modules * 4 / Math.min(width, height)));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const [outWidth, outHeight] = at.turns % 2 ? [h, w] : [w, h];
  const margin = Math.round(0.025 * Math.min(w, h));
  const max = Math.floor(Math.min(outHeight - margin * 2, outWidth * 0.5) / modules);
  if (max < 2) throw Error("QR too dense");
  const min = Math.min(max, Math.max(2, Math.ceil(outWidth * 0.1 / modules)));
  const unit = clamp(Math.round(at.ratio * outWidth / modules), min, max);
  const side = modules * unit;
  const moveX = outWidth - margin * 2 - side;
  const moveY = outHeight - margin * 2 - side;
  return {
    w, h, outWidth, outHeight, min, max, unit, side, moveX, moveY,
    left: margin + Math.round(moveX * clamp(at.x, 0, 1)),
    top: margin + Math.round(moveY * clamp(at.y, 0, 1)),
    transform: [
      undefined, `translate(${h} 0) rotate(90)`, `translate(${w} ${h}) rotate(180)`,
      `translate(0 ${w}) rotate(270)`,
    ][at.turns],
  };
}

export function moveQr(at: Placement, dx: number, dy: number, width: number, frame: ReturnType<typeof composition>) {
  const scale = frame.outWidth / width;
  return {
    ...at,
    x: frame.moveX ? clamp(at.x + dx * scale / frame.moveX, 0, 1) : at.x,
    y: frame.moveY ? clamp(at.y + dy * scale / frame.moveY, 0, 1) : at.y,
  };
}

// Horizontal runs keep the SVG small even with long, multilingual vCards.
export function qrPath(rows: boolean[][]) {
  let path = "";
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      if (!row[x]) { x++; continue; }
      const first = x;
      while (x < row.length && row[x]) x++;
      path += `M${quiet + first} ${quiet + y}h${x - first}v1H${quiet + first}Z`;
    }
  });
  return path;
}
