import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ActivityIndicator, PanResponder, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowDownLeft, ArrowDownRight, ArrowUpLeft, ArrowUpRight, Minus, Plus,
  RotateCcw, RotateCw, type LucideIcon } from "lucide-react-native";
import Svg, { G, Image as SvgImage, Path, Rect } from "react-native-svg";
import * as Picker from "expo-image-picker";
import { useI18n } from "../i18n/Language";
import { composition, home, moveQr, qrPath, quiet } from "../services/cardComposition";
import { exportPng, limit, preparePhoto, type Photo } from "../services/cardCompositionExport";
import { colors } from "../theme/tokens";
import { LinkButton, Notice, Submit } from "./AccountForm";

export type ContactQrHandle = { save: () => Promise<void> };
type QrProps = { qr: boolean[][]; size: number };

export const ContactQrPreview = forwardRef<ContactQrHandle, QrProps>(function ContactQrPreview({ qr, size }, ref) {
  const svg = useRef<Svg>(null);
  const path = useMemo(() => qrPath(qr), [qr]);
  const grid = qr.length + quiet * 2;
  useImperativeHandle(ref, () => ({
    async save() {
      if (!svg.current) throw Error("Missing QR");
      const unit = Math.ceil(1200 / grid);
      await exportPng(svg.current, path, grid * unit, grid * unit, unit);
    },
  }), [grid, path]);
  return <Svg ref={svg} width={size} height={size} viewBox={`0 0 ${grid} ${grid}`}>
    <Rect width={grid} height={grid} fill="white" />
    <Path d={path} fill="black" />
  </Svg>;
});

const corners = [
  [0, 0, "왼쪽 위", ArrowUpLeft], [1, 0, "오른쪽 위", ArrowUpRight],
  [0, 1, "왼쪽 아래", ArrowDownLeft], [1, 1, "오른쪽 아래", ArrowDownRight],
] as const;
const loadError = "명함 사진을 불러오지 못했습니다. 다른 사진을 선택해 주세요.";
type Work = "load" | "save";
type ToolProps = { label: string; icon: LucideIcon; disabled: boolean; onPress: () => void; selected?: boolean };

function Tool({ label, icon: Icon, disabled, onPress, selected }: ToolProps) {
  const { t } = useI18n();
  return <Pressable accessibilityRole="button" accessibilityLabel={t(label)} disabled={disabled}
    accessibilityState={{ disabled, selected }} onPress={onPress}
    style={({ pressed }) => [s.tool, selected && s.selected, (pressed || disabled) && s.muted]}>
    <Icon aria-hidden size={20} color={selected ? colors.brand : colors.textPrimary} />
  </Pressable>;
}

export function CardComposer({ qr, original }: { qr: boolean[][]; original?: string }) {
  const { t } = useI18n();
  const svg = useRef<Svg>(null);
  const [photo, setPhoto] = useState<Photo>();
  const [at, setAt] = useState(home);
  const [width, setWidth] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [work, setWork] = useState<Work>();
  const revision = useRef(0);
  const locked = useRef(false);
  const path = useMemo(() => qrPath(qr), [qr]);
  const grid = qr.length + quiet * 2;
  const frame = photo && composition(photo, qr.length, at, limit);

  useEffect(() => {
    if (original) void run("load", original);
    return () => { revision.current++; locked.current = false; };
  }, [original]);
  useEffect(() => () => photo?.dispose(), [photo]);
  useEffect(() => setNotice(""), [path, at]);
  useEffect(() => {
    if (!photo || ready) return;
    const timer = setTimeout(() => setError(loadError), 15000);
    return () => clearTimeout(timer);
  }, [photo, ready]);

  async function run(action: Work, source?: string, camera = false) {
    if (locked.current) return;
    locked.current = true;
    const current = ++revision.current;
    setWork(action);
    setError("");
    setNotice("");
    try {
      if (action === "save") {
        if (!photo || !frame || !ready || !svg.current) throw Error("Not ready");
        await exportPng(svg.current, path, frame.outWidth, frame.outHeight, frame.unit,
          { photo, frame, turns: at.turns });
        if (Platform.OS !== "web" && current === revision.current) setNotice("사진에 저장했습니다. 사진 앱에서 명함을 공유하세요.");
        return;
      }

      let uri = source;
      if (!uri) {
        if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
          if (current === revision.current) setError("카메라 사용을 허용해 주세요.");
          return;
        }
        const pick = camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync;
        const selection = await pick({ mediaTypes: ["images"], quality: 1, exif: false });
        if (selection.canceled) return;
        uri = selection.assets[0].uri;
      }
      const next = await preparePhoto(uri, !source);
      if (current !== revision.current) { next.dispose(); return; }
      try {
        // Validate both orientations for every standard QR size before rendering.
        composition(next, 177, home, limit);
        composition(next, 177, { ...home, turns: 1 }, limit);
      } catch (error) { next.dispose(); throw error; }
      setReady(Platform.OS === "web");
      setPhoto(next);
      setAt(home);
    } catch {
      if (current === revision.current) setError(action === "save"
        ? "이미지를 저장하지 못했습니다. 사진 권한과 저장 공간을 확인하세요." : loadError);
    } finally {
      if (current === revision.current) { locked.current = false; setWork(undefined); }
    }
  }

  // Keep one responder for the entire drag, including React renders on move.
  const latest = useRef({ at, frame, width });
  useEffect(() => { latest.current = { at, frame, width }; }, [at, frame, width]);
  const start = useRef(latest.current);
  const drag = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !!latest.current.width && !locked.current,
    onPanResponderGrant: () => { start.current = latest.current; },
    onPanResponderMove: (_, { dx, dy }) => {
      const { at, frame, width } = start.current;
      if (width && frame && !locked.current) setAt(moveQr(at, dx, dy, width, frame));
    },
    onPanResponderTerminationRequest: () => false,
  }), []);

  const busy = !!work;
  const rotate = (delta: number) => setAt({ ...at, turns: (at.turns + delta + 4) % 4 });
  const resize = (unit: number) => { if (frame) setAt({ ...at, ratio: unit * grid / frame.outWidth }); };
  const scale = frame ? width / frame.outWidth : 0;
  const handle = frame ? Math.max(44, frame.side * scale) : 44;
  return <View style={s.editor}>
    <LinkButton label={t(photo ? "다른 사진 선택" : "명함 사진 불러오기")} disabled={busy}
      onPress={() => void run("load")} />
    {Platform.OS !== "web" && <LinkButton label={t("명함 사진 촬영")} quiet disabled={busy}
      onPress={() => void run("load", undefined, true)} />}
    {work === "load" && <ActivityIndicator color={colors.brand} />}
    {photo && frame && <>
      <Text style={s.help}>{t("QR을 끌어 빈 곳에 놓으세요. 원본 사진의 글자도 함께 저장됩니다.")}</Text>
      <View style={[s.preview, { aspectRatio: frame.outWidth / frame.outHeight,
        maxWidth: Math.min(520, 440 * frame.outWidth / frame.outHeight) }]}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        <Svg ref={svg} width="100%" height="100%" viewBox={`0 0 ${frame.outWidth} ${frame.outHeight}`}>
          <Rect width={frame.outWidth} height={frame.outHeight} fill="white" />
          <SvgImage href={photo.uri} width={frame.w} height={frame.h} transform={frame.transform}
            onLoad={() => setReady(true)} />
          <G transform={`translate(${frame.left} ${frame.top}) scale(${frame.unit})`}>
            <Rect width={grid} height={grid} fill="white" />
            <Path d={path} fill="black" />
          </G>
        </Svg>
        {!!width && <View style={[s.drag, {
          left: (frame.left + frame.side / 2) * scale - handle / 2,
          top: (frame.top + frame.side / 2) * scale - handle / 2,
          width: handle, height: handle,
        }]} {...drag.panHandlers} />}
      </View>
      <View style={s.row}>
        <Tool label="왼쪽으로 90도 회전" icon={RotateCcw} disabled={busy} onPress={() => rotate(-1)} />
        <Text style={s.measure}>{frame.outWidth} × {frame.outHeight} px</Text>
        <Tool label="오른쪽으로 90도 회전" icon={RotateCw} disabled={busy} onPress={() => rotate(1)} />
      </View>
      <View style={s.row}>
        <Tool label="QR 축소" icon={Minus} disabled={busy || frame.unit <= frame.min} onPress={() => resize(frame.unit - 1)} />
        <Text style={s.measure}>{t("QR 크기")} · {Math.round(frame.side / frame.outWidth * 100)}%</Text>
        <Tool label="QR 확대" icon={Plus} disabled={busy || frame.unit >= frame.max} onPress={() => resize(frame.unit + 1)} />
      </View>
      <View style={s.row}>
        {corners.map(([x, y, label, icon]) => <Tool key={label} icon={icon} label={label} disabled={busy}
          selected={at.x === x && at.y === y} onPress={() => setAt({ ...at, x, y })} />)}
      </View>
      <Submit label={t(Platform.OS === "web" ? "명함 이미지 다운로드" : "사진에 명함 저장")}
        disabled={busy || !ready} busy={work === "save"} onPress={() => void run("save")} />
    </>}
    {!!notice && <Notice>{t(notice)}</Notice>}
    {!!error && <Notice error>{t(error)}</Notice>}
  </View>;
}

const s = StyleSheet.create({
  editor: { gap: 12 },
  help: { fontSize: 15, lineHeight: 23, color: colors.textSecondary },
  preview: { width: "100%", alignSelf: "center", backgroundColor: colors.bg, direction: "ltr" },
  drag: { position: "absolute", cursor: "pointer", ...(Platform.OS === "web" ? { touchAction: "none" } : {}) },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10, justifyContent: "center", direction: "ltr" },
  measure: { fontSize: 15, lineHeight: 23, fontWeight: "600", color: colors.textPrimary, textAlign: "center", flex: 1 },
  tool: { minWidth: 48, minHeight: 48, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: 12, alignItems: "center", justifyContent: "center", flexGrow: 1, maxWidth: 78, cursor: "pointer" },
  selected: { borderColor: colors.brand, backgroundColor: colors.brandSoft },
  muted: { opacity: 0.55 },
});
