import { PixelRatio, Platform } from "react-native";
import type Svg from "react-native-svg";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { localPicture, type Picture, type composition } from "./cardComposition";

export const limit = Platform.OS === "web" ? 4096 : 2200;
type Frame = ReturnType<typeof composition>;
export type Photo = Picture & { dispose: () => void };

function webImage(uri: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(Error("Image unavailable"));
    image.src = uri;
  });
}

function discardCache(uri: string) {
  if (!uri.startsWith(Paths.cache.uri + (Paths.cache.uri.endsWith("/") ? "" : "/"))) return;
  try { new File(uri).delete(); } catch { /* The OS can evict cache entries. */ }
}

export async function preparePhoto(uri: string, picked: boolean): Promise<Photo> {
  const web = Platform.OS === "web";
  if (!localPicture(uri, web)) throw Error("Expected a local picture");
  if (web) {
    const dispose = () => { if (picked && uri.startsWith("blob:")) URL.revokeObjectURL(uri); };
    try {
      const image = await webImage(uri);
      return { uri, width: image.naturalWidth, height: image.naturalHeight, dispose };
    } catch (error) { dispose(); throw error; }
  }

  // Normalize camera orientation and cap decoding memory before loading into SVG.
  // The caller's supplied original is never modified or deleted.
  const context = ImageManipulator.manipulate(uri, { maxWidth: limit, maxHeight: limit });
  try {
    const image = await context.renderAsync();
    try {
      const normalized = await image.saveAsync({ format: SaveFormat.PNG });
      return { ...normalized, dispose: () => discardCache(normalized.uri) };
    } finally { image.release(); }
  } finally {
    context.release();
    if (picked) discardCache(uri);
  }
}

async function savePng(svg: Svg, width: number, height: number) {
  const media = await import("expo-media-library/legacy");
  if (Platform.OS === "ios" || (Platform.OS === "android" && Platform.Version < 33)) {
    if (!(await media.requestPermissionsAsync(true, [])).granted) throw Error("Photo permission required");
  }
  // iOS UIGraphicsImageRenderer takes points, Android Bitmap takes pixels.
  const scale = Platform.OS === "ios" ? PixelRatio.get() : 1;
  const base64 = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Image export timed out")), 20000);
    svg.toDataURL(value => {
      clearTimeout(timer);
      if (value?.startsWith("iVBOR")) resolve(value);
      else reject(Error("No PNG data"));
    }, { width: Math.round(width / scale), height: Math.round(height / scale) });
  });
  const file = new File(Paths.cache, `TagMe-${Date.now()}.png`);
  file.create();
  try {
    await file.write(base64, { encoding: "base64" });
    await media.saveToLibraryAsync(file.uri);
  } finally { discardCache(file.uri); }
}

// Browser SVG-to-data-URL serialization cannot reliably include a local blob.
// Draw the photo and the same vector path directly at the desired resolution.
export async function exportPng(svg: Svg, path: string, width: number, height: number, unit: number,
  card?: { photo: Picture; frame: Frame; turns: number }) {
  if (Platform.OS !== "web") return savePng(svg, width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);
  if (card) {
    const { photo, frame, turns } = card;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(turns * Math.PI / 2);
    ctx.drawImage(await webImage(photo.uri), -frame.w / 2, -frame.h / 2, frame.w, frame.h);
    ctx.restore();
    ctx.translate(frame.left, frame.top);
    ctx.fillRect(0, 0, frame.side, frame.side);
  }
  ctx.scale(unit, unit);
  ctx.fillStyle = "black";
  ctx.fill(new Path2D(path));
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(image => image ? resolve(image) : reject(Error("No PNG data")), "image/png"));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = card ? "TagMe-card.png" : "TagMe-QR.png";
  try { link.click(); } finally { setTimeout(() => URL.revokeObjectURL(link.href), 30000); }
}
