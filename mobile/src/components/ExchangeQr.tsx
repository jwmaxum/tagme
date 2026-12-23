import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Linking, Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { doc, onSnapshot } from "firebase/firestore";
import { CheckCircle2, ScanLine, Timer } from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import { LinkButton, Notice, Submit } from "./AccountForm";
import { exchangeError, exchangeToken } from "../services/exchange";
import { callIssueCardQrToken, callRegisterMutualCardTag, revokePrintCardQr, getTagMeAuth, getTagMeFirestore } from "../services/firebase";
import { useI18n } from "../i18n/Language";
import { colors } from "../theme/tokens";

interface Props {
  cardId: string;
  switchMode: () => void;
}

const sharing = "이 QR을 스캔한 회원은 내 이름, 소속, 직책, 전화번호, 이메일, 웹사이트, 주소를 1촌에 저장할 수 있습니다.";
const receiving = "상대방의 명함만 내 1촌에 저장합니다. 내 명함도 공유하려면 저장 후 내 QR을 보여 주세요.";
const saveFirst = "명함 수정에서 ‘명함 저장’을 한 번 눌러 연락처를 암호화한 뒤 다시 시도해 주세요.";

export function ExchangeQr({ cardId, switchMode }: Props) {
  const { t, locale } = useI18n();
  const { width } = useWindowDimensions();
  const [code, setCode] = useState<{ id: string; uri: string; expires: number }>();
  const [used, setUsed] = useState(false);
  const [legacy, setLegacy] = useState<"closed" | "confirm" | "busy" | "done" | "failed">("closed");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let active = true;
    async function issue() {
      try {
        const result = await callIssueCardQrToken({ cardId, purpose: "share" });
        if (!result || !result.tokenId || !exchangeToken(result.qrUri) || !Number.isFinite(result.expiresAtMs)
          || result.expiresAtMs <= Date.now()) throw new Error();
        if (active) {
          setNow(Date.now());
          setCode({ id: result.tokenId, uri: result.qrUri, expires: result.expiresAtMs });
        }
      } catch (e) {
        if (active) setError((e as { code?: string })?.code === "functions/failed-precondition"
          ? saveFirst : exchangeError(e));
      }
    }
    void issue();
    return () => { active = false; };
  }, [cardId, attempt]);

  useEffect(() => {
    const db = getTagMeFirestore();
    if (!code || !db) return;
    // Match the specific one-use QR. An unrelated card arriving in the
    // background must not mark this exchange as complete.
    return onSnapshot(doc(db, "qrSessions", code.id), snapshot => {
      const data = snapshot.data();
      if (!data?.consumedBy || data.ownerUid !== getTagMeAuth()?.currentUser?.uid || data.cardId !== cardId) return;
      setUsed(true);
      setCode(undefined);
    }, () => {
      setCode(undefined);
      setError("QR 상태를 확인하지 못했습니다. 새 QR을 발급해 주세요.");
    });
  }, [cardId, code]);

  useEffect(() => {
    if (!code) return;
    const timer = setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      if (tick >= code.expires) {
        setCode(undefined);
        setError("QR이 만료됐습니다. 새 QR을 발급해 주세요.");
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [code]);

  const seconds = code ? Math.max(0, Math.ceil((code.expires - now) / 1000)) : 0;
  return (
    <View style={s.body}>
      <Text style={s.hint}>{t("회원끼리만 사용하는 1촌 등록용 QR입니다.")}</Text>
      {used ? <Notice>{t("상대방이 내 명함을 저장했습니다. 원하면 상대방의 QR도 스캔하세요.")}</Notice>
        : <Text style={s.hint}>{t("상대방에게 보여 주세요. 이 QR은 한 사람과 10분 동안만 사용할 수 있습니다.")}</Text>}
      {code ? (
        <View style={s.center}>
          <View accessible accessibilityRole="image" accessibilityLabel={t("10분간 유효한 내 명함 QR")}>
            <QRCode value={code.uri} size={Math.min(340, width - 64)} quietZone={24} ecl="M" />
          </View>
          <View style={s.timer}>
            <Timer aria-hidden size={18} color={colors.brand} />
            <Text style={s.clock}>{t("남은 시간 {minutes}분 {seconds}초", {
              minutes: Math.floor(seconds / 60).toLocaleString(locale),
              seconds: (seconds % 60).toLocaleString(locale, { minimumIntegerDigits: 2 }),
            })}</Text>
          </View>
        </View>
      ) : used ? null : error ? <Notice error>{t(error)}</Notice> :
        <ActivityIndicator color={colors.brand} size="large" accessibilityLabel={t("QR 발급 중")} />}
      {(!!code || !!error || used) && <LinkButton label={t("새 QR 발급")} onPress={() => {
        setUsed(false); setError(""); setCode(undefined); setAttempt(v => v + 1);
      }} />}
      {!used && <Text style={s.hint}>{t(sharing)}</Text>}
      <Submit label={t("회원 QR 스캔")} onPress={switchMode} />
      {legacy === "done" ? <Notice>{t("인쇄용 QR을 철회했습니다.")}</Notice> :
        legacy === "closed" ? <LinkButton label={t("이전 인쇄용 QR 중지")} quiet onPress={() => setLegacy("confirm")} /> : <>
          <Text style={s.hint}>{t("기존 TagMe 전용 QR만 중지됩니다. 연락처 QR은 계속 사용할 수 있습니다.")}</Text>
          {legacy === "failed" && <Notice error>{t("명함 교환 서비스에 연결되지 않았습니다. 잠시 후 다시 시도해 주세요.")}</Notice>}
          <Submit label={t("철회 확인")} busy={legacy === "busy"} onPress={async () => {
            setLegacy("busy");
            try { await revokePrintCardQr(cardId); setLegacy("done"); } catch { setLegacy("failed"); }
          }} />
          <LinkButton label={t("취소")} disabled={legacy === "busy"} onPress={() => setLegacy("closed")} />
        </>}
    </View>
  );
}

interface ScannerProps extends Props {
  onResult: (status: "MUTUAL" | "PENDING", pairId: string) => void;
}

export function ExchangeScanner({ cardId, onResult, switchMode }: ScannerProps) {
  const { t } = useI18n();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [token, setToken] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const captured = useRef(false);
  const submitting = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void getPermission().catch(() => setError("카메라 권한을 확인해 주세요."));
    });
    return () => {
      mounted.current = false;
      subscription.remove();
    };
  }, [getPermission]);

  const openSettings = permission?.canAskAgain === false && Platform.OS !== "web";
  async function askPermission() {
    setError("");
    try {
      if (openSettings) await Linking.openSettings();
      else await requestPermission();
    } catch {
      setError("설정에서 카메라 접근을 허용한 뒤 다시 시도해 주세요.");
    }
  }

  function capture({ data }: { data: string }) {
    if (captured.current || !mounted.current) return;
    captured.current = true;
    const scanned = exchangeToken(data);
    if (scanned) setToken(scanned);
    else setError(/^\s*BEGIN:VCARD/i.test(data)
      ? "연락처 QR은 휴대폰 기본 카메라로 스캔해 주세요."
      : "상대방의 회원 QR을 스캔해 주세요.");
  }

  async function exchange() {
    if (!token || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const result = await callRegisterMutualCardTag({ scannerCardId: cardId, qrToken: token });
      if (!result || !result.pairId || !["MUTUAL", "PENDING"].includes(result.status)) throw new Error();
      if (mounted.current) onResult(result.status, result.pairId);
    } catch (e) {
      if (mounted.current) {
        setToken(undefined);
        setBusy(false);
        setError(exchangeError(e));
      }
    } finally {
      submitting.current = false;
    }
  }

  function reset() {
    captured.current = false;
    setError("");
    setToken(undefined);
  }

  if (!permission?.granted) {
    return (
      <View style={s.body}>
        <ScanLine size={44} color={colors.brand} aria-hidden />
        <Text style={s.title}>{t("회원 QR 스캔")}</Text>
        <Text style={s.hint}>{t("상대방의 QR을 스캔할 때만 카메라를 사용합니다. 사진이나 영상은 저장하지 않습니다.")}</Text>
        {!!error && <Notice error>{t(error)}</Notice>}
        {permission?.canAskAgain === false &&
          <Text style={s.hint}>{t(Platform.OS === "web" ? "브라우저에서 카메라 권한을 허용해 주세요." : "기기 설정에서 Expo Go의 카메라 접근을 허용해 주세요.")}</Text>}
        <Submit label={t(openSettings ? "설정 열기" : "카메라 허용하기")} disabled={!permission} onPress={askPermission} />
        <LinkButton label={t("회원 QR 보기")} onPress={switchMode} />
      </View>
    );
  }

  if (error || token) {
    return (
      <View style={s.body}>
        {error ? <Notice error>{t(error)}</Notice> : <>
          <CheckCircle2 color={colors.brand} size={44} aria-hidden />
          <Text style={s.title}>{t("명함 QR을 읽었습니다")}</Text>
          <Text style={s.hint}>{t(receiving)}</Text>
          <Submit label={t("1촌에 저장")} busy={busy} onPress={exchange} />
        </>}
        <LinkButton label={t("다시 스캔")} disabled={busy} onPress={reset} />
      </View>
    );
  }

  return (
    <View style={s.body}>
      <Text style={s.hint}>{t("상대방의 회원 QR을 스캔해 주세요.")}</Text>
      <View style={s.camera}>
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onMountError={() => setError("카메라를 시작하지 못했습니다. 다른 카메라 앱을 닫고 다시 시도해 주세요.")}
          onBarcodeScanned={capture} />
        <View pointerEvents="none" style={s.guide} />
      </View>
      <Text style={s.hint}>{t(receiving)}</Text>
      <LinkButton label={t("회원 QR 보기")} onPress={switchMode} />
    </View>
  );
}

const s = StyleSheet.create({
  body: { gap: 20 },
  hint: { fontSize: 16, lineHeight: 24, color: colors.textSecondary },
  title: { fontSize: 21, lineHeight: 30, color: colors.textPrimary, fontWeight: "700" },
  center: { alignItems: "center", gap: 12 },
  timer: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap", justifyContent: "center" },
  clock: { textAlign: "center", flexShrink: 1, color: colors.brand, fontSize: 16, lineHeight: 24, fontWeight: "700", fontVariant: ["tabular-nums"] },
  camera: { width: "100%", maxWidth: 420, alignSelf: "center", aspectRatio: 1, borderRadius: 20,
    backgroundColor: colors.navy, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  guide: { width: "80%", aspectRatio: 1, borderWidth: 2, borderRadius: 16, borderColor: colors.surface },
});
