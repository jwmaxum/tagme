import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, LocateFixed, Users } from "lucide-react-native";
import { httpsCallable } from "firebase/functions";
import { useI18n } from "../i18n/Language";
import { getTagMeAuth, getTagMeFunctions } from "../services/firebase";
import {
  coarseShare, compassPoints, radarRadii, readRadar, type CompassPoint, type RadarOperation,
  type RadarResponse, type Radius,
} from "../services/radar";
import { colors } from "../theme/tokens";
import { LinkButton, Notice } from "./AccountForm";

const directions = {
  N: [ArrowUp, "북쪽"], E: [ArrowRight, "동쪽"], S: [ArrowDown, "남쪽"], W: [ArrowLeft, "서쪽"], C: [LocateFixed, "같은 구역"],
} as const;
const gpsError = "위치 권한과 GPS를 확인하고 다시 시도해 주세요.";
const readError = "위치 공유 상태를 확인하지 못했습니다. 연결을 확인해 주세요.";
const stopError = "공유 중지를 확인하지 못했습니다. 다시 시도해 주세요.";

async function currentCell() {
  const location = await import("expo-location");
  if (!(await location.requestForegroundPermissionsAsync()).granted ||
      !(await location.hasServicesEnabledAsync()) || AppState.currentState !== "active") throw new Error();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const fix = await Promise.race([
      location.getCurrentPositionAsync({ accuracy: location.Accuracy.High }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error()), 25_000); }),
    ]);
    return coarseShare(fix, Date.now());
  } finally { clearTimeout(timer); }
}

export function MemberRadar({ ownerId }: { ownerId: string }) {
  const { t, locale } = useI18n();
  const { fontScale } = useWindowDimensions();
  const [radius, setRadius] = useState<Radius>(1000);
  const [radar, setRadar] = useState<RadarResponse | null>();
  const [busy, setBusy] = useState<RadarOperation["op"]>();
  const [error, setError] = useState("");
  const [clock, setClock] = useState(Date.now);
  const inFlight = useRef(false);
  const generation = useRef(0);
  const active = useRef(AppState.currentState !== "background");

  const run = useCallback(async (op: RadarOperation["op"]) => {
    if (inFlight.current || !active.current) return;
    inFlight.current = true;
    const request = ++generation.current;
    setBusy(op);
    setError("");
    let gps = op === "share";
    try {
      const command = op === "share" ? await currentCell() : { op };
      gps = false;
      const functions = getTagMeFunctions();
      if (request !== generation.current || !active.current || getTagMeAuth()?.currentUser?.uid !== ownerId ||
          !functions || (op === "share" && AppState.currentState !== "active")) throw new Error();
      const started = Date.now();
      const { data } = await httpsCallable(functions, "listExchangedCards", { timeout: 35_000 })({
        action: "radar", ...command,
      });
      if (request !== generation.current || getTagMeAuth()?.currentUser?.uid !== ownerId) return;
      const result = readRadar(data, started);
      setClock(Date.now());
      setRadar(result);
    } catch (reason) {
      if (request !== generation.current) return;
      const limited = (reason as {code?: string})?.code === "functions/resource-exhausted";
      if (!gps && !limited) setRadar(undefined);
      setError(gps ? gpsError : limited ? "위치는 1분에 한 번 갱신할 수 있습니다." : op === "withdraw" ? stopError : readError);
    } finally {
      if (request === generation.current) { inFlight.current = false; setBusy(undefined); }
    }
  }, [ownerId]);

  useEffect(() => {
    // Reopening the screen reads the previous opt-in; it never renews it.
    setRadar(undefined);
    void run("read");
    const listener = AppState.addEventListener("change", state => {
      active.current = state === "active";
      if (active.current) { setClock(Date.now()); void run("read"); }
    });
    return () => { generation.current++; inFlight.current = false; listener.remove(); };
  }, [run]);

  useEffect(() => {
    if (!radar) return;
    const expire = setTimeout(() => setRadar(null), Math.max(0, radar.deadline - Date.now()));
    const tick = setInterval(() => setClock(Date.now()), 15_000);
    const poll = setInterval(() => void run("read"), 60_000);
    return () => { clearTimeout(expire); clearInterval(tick); clearInterval(poll); };
  }, [run, radar]);

  const current = radar && radar.deadline > clock ? radar : null;
  const group = current?.counts[radius];
  const total = group && compassPoints.reduce((n, dir) => n + group[dir].first + group[dir].second, 0);
  const format = (n: number) => n.toLocaleString(locale);
  const point = (dir: CompassPoint) => {
    if (!group) return null;
    const [Icon, label] = directions[dir];
    const { first, second } = group[dir];
    const stats = t("1촌 {first} · 2촌 {second}", { first: format(first), second: format(second) });
    return <View accessible accessibilityLabel={t(label) + ", " + stats} style={[s.point, !!(first + second) && s.near]}>
      <View style={s.row}>
        <Icon size={16} color={colors.brand} aria-hidden />
        <Text style={s.label}>{t(label)}</Text>
      </View>
      <Text style={s.stats}>{stats}</Text>
    </View>;
  };
  return <View style={s.box}>
    <View style={s.title}>
      <View style={s.row}>
        <Compass aria-hidden size={20} color={colors.brand} />
        <Text style={s.heading} accessibilityRole="header">{t("주변 인맥 레이더")}</Text>
      </View>
      {total !== undefined && <View style={s.row}>
        <Users aria-hidden size={15} color={colors.blueThread} />
        <Text accessibilityLiveRegion="polite" style={s.stats}>{t("총 {count}명", { count: format(total) })}</Text>
      </View>}
    </View>
    {current && <>
      <View style={s.radii}>
        {radarRadii.map(value => {
          const label = value < 1000 ? format(value) + " m" : format(value / 1000) + " km";
          return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: radius === value }}
            accessibilityLabel={t("반경 {radius}", { radius: label })} onPress={() => setRadius(value)}
            style={({ pressed }) => [s.choice, radius === value && s.selected, pressed && s.press]}>
            <Text style={[s.label, radius === value && s.selectedText]}>{label}</Text>
          </Pressable>;
        })}
      </View>
      <View style={s.compass}>
        {point("N")}
        <View style={[s.middle, fontScale > 1.2 && s.vertical]}>{point("W")}{point("E")}</View>
        {point("S")}
        {group && group.C.first + group.C.second > 0 && point("C")}
      </View>
      <Text style={s.copy}>{t("내 위치 공유 종료까지 약 {minutes}분", {
        minutes: format(Math.ceil((current.deadline - clock) / 60_000)),
      })}</Text>
      <LinkButton label={t("위치 공유 중지")} onPress={() => void run("withdraw")} disabled={!!busy} />
      <LinkButton label={t("새로고침")} onPress={() => void run("read")} disabled={!!busy} quiet />
    </>}
    <Text style={s.copy}>{t("동의하면 지금의 대략적인 위치를 15분간 공유합니다. 1촌과 2촌에게 방향별 인원수만 보입니다.")}</Text>
    {!!error && <Notice error>{t(error)}</Notice>}
    {radar === undefined && !!error &&
      <LinkButton label={t("위치 공유 중지")} onPress={() => void run("withdraw")} disabled={!!busy} />}
    <LinkButton label={t(busy === "share" ? "현재 위치 확인 중" : current
      ? "내 위치 갱신 및 15분 연장" : "동의하고 15분간 위치 공유")}
      disabled={!!busy} onPress={() => void run("share")} />
  </View>;
}

const s = StyleSheet.create({
  box: { padding: 14, gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface },
  title: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, flexShrink: 1 },
  heading: { fontSize: 17, lineHeight: 26, color: colors.textPrimary, fontWeight: "700", flexShrink: 1 },
  copy: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  stats: { fontSize: 14, lineHeight: 21, color: colors.blueThread, fontWeight: "600", textAlign: "center", flexShrink: 1 },
  label: { fontSize: 14, lineHeight: 21, color: colors.textPrimary, fontWeight: "600", textAlign: "center", flexShrink: 1 },
  radii: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { flexGrow: 1, minHeight: 44, minWidth: 58, padding: 4, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 10, cursor: "pointer" },
  selected: { backgroundColor: colors.blueThread, borderColor: colors.blueThread },
  selectedText: { color: colors.surface },
  press: { opacity: 0.7 },
  compass: { direction: "ltr", gap: 8, alignItems: "center" },
  point: { backgroundColor: colors.bg, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 7, minWidth: "42%",
    maxWidth: "100%", flexShrink: 1, alignItems: "center" },
  near: { backgroundColor: colors.blueSoft },
  middle: { direction: "ltr", width: "100%", flexDirection: "row", justifyContent: "space-between", gap: 8 },
  vertical: { flexDirection: "column", alignItems: "center" },
});
