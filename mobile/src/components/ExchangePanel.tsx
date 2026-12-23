import React, { useEffect, useState } from "react";
import { AppState, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, ImageDown, QrCode, ScanLine, UsersRound } from "lucide-react-native";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getTagMeAuth, getTagMeFirestore, getTagMeFunctions } from "../services/firebase";
import { orderedCards, type ExchangedCard } from "../services/exchange";
import { useI18n } from "../i18n/Language";
import { colors } from "../theme/tokens";
import { LinkButton, Submit } from "./AccountForm";
import { ExchangeCards, ExchangePreview } from "./ExchangeCards";
import { DeviceContactFeedback } from "./ExchangeDeviceContact";
import { ExchangeQr, ExchangeScanner } from "./ExchangeQr";
import type { UserCard } from "../types/domain";
import { ExchangePaper } from "./ExchangePaper";
import { ContactQrSheet } from "./ExchangePrint";
import { ContactNetwork } from "./ContactNetwork";

const titles = {
  qr: "회원 QR 보기", scan: "회원 QR 스캔", book: "나의 1촌", paper: "종이 명함 추가",
  complete: "저장 완료", network: "2촌 연락처 교환",
};
type Mode = keyof typeof titles;

interface Props {
  card: UserCard;
  original?: string;
  cardId: string;
  ownerId: string;
  disabled: boolean;
}

// Firestore supplies membership changes only. A callable checks consent and
// blocks before returning contact details. Never persist these to device storage.
function useBook(uid: string, active: boolean) {
  const [cards, setCards] = useState<ExchangedCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const reload = () => setAttempt(v => v + 1);

  useEffect(() => {
    const db = getTagMeFirestore();
    const functions = getTagMeFunctions();
    if (!active || !db || !functions || getTagMeAuth()?.currentUser?.uid !== uid) {
      setCards([]);
      return;
    }
    let current = true;
    let request = 0;
    const list = httpsCallable<Record<string, never>, { cards: ExchangedCard[] }>(functions, "listExchangedCards", { timeout: 30000 });
    const connections = query(collection(db, "connections"), where("participantUids", "array-contains", uid));
    const valid = () => current && getTagMeAuth()?.currentUser?.uid === uid;
    const unavailable = () => {
      if (!valid()) return;
      request++;
      setLoading(false);
      setCards([]);
      setError("받은 명함을 불러오지 못했습니다. 연결을 확인하고 새로고침해 주세요.");
    };
    setLoading(true);
    setError("");
    // A paper-only address book has no connection edges. Always fetch the
    // authoritative list even if the connection query is empty or unavailable.
    async function refresh() {
      if (!valid()) return;
      const sequence = ++request;
      setLoading(true);
      try {
        const rows = (await list({})).data.cards;
        if (!valid() || request !== sequence) return;
        setCards(orderedCards(rows));
        setError("");
        setLoading(false);
      } catch {
        if (request === sequence) unavailable();
      }
    }
    const fallback = setTimeout(refresh, 1500);
    const stop = onSnapshot(connections, { includeMetadataChanges: true }, snapshot => {
      if (snapshot.metadata.fromCache) return;
      clearTimeout(fallback);
      void refresh();
    }, () => {
      clearTimeout(fallback);
      void refresh();
    });
    return () => { current = false; clearTimeout(fallback); stop(); };
  }, [uid, active, attempt]);

  return { cards, loading, error, reload };
}

export function ExchangePanel({ card, original, cardId, ownerId, disabled }: Props) {
  const { t, rtl } = useI18n();
  const [mode, setMode] = useState<Mode>();
  const [contact, setContact] = useState<"preview" | "compose">();
  const [active, setActive] = useState(true);
  const book = useBook(ownerId, active);
  const [reciprocal, setReciprocal] = useState(false);
  const Chevron = rtl ? ChevronLeft : ChevronRight;

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => {
      if (state === "background") setActive(false);
      if (state === "active") setActive(true);
    });
    return () => subscription.remove();
  }, []);

  function registered(status: "PENDING" | "MUTUAL") {
    setReciprocal(status === "PENDING");
    setMode("complete");
    book.reload();
  }

  function close() { setMode(undefined); }

  return (
    <>
      <Text accessibilityRole="header" style={s.section}>{t("내 연락처 공유")}</Text>
      <Text style={s.networkHint}>{t("스마트폰 기본 카메라로 찍으면 연락처에 추가할 수 있습니다.")}</Text>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setContact("preview")}
          style={({ pressed }) => [s.action, s.primary, (pressed || disabled) && s.pressed]}>
          <QrCode aria-hidden color={colors.surface} size={20} />
          <Text style={[s.label, s.white]}>{t("연락처 QR")}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setContact("compose")}
          style={({ pressed }) => [s.action, (pressed || disabled) && s.pressed]}>
          <ImageDown aria-hidden color={colors.brand} size={20} />
          <Text style={s.label}>{t("명함에 QR 넣기")}</Text>
        </Pressable>
      </View>
      {contact && <ContactQrSheet card={card} original={original} initial={contact} onClose={() => setContact(undefined)} />}
      <Text accessibilityRole="header" style={s.section}>{t("TagMe 인맥")}</Text>
      <Text style={s.networkHint}>{t("상대방의 명함을 등록하면 나의 1촌에 추가됩니다.")}</Text>
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setMode("paper")}
        style={({ pressed }) => [s.paper, s.secondary, (pressed || disabled) && s.pressed]}>
        <Camera aria-hidden color={colors.textPrimary} size={20} />
        <Text style={[s.label, s.dark]}>{t(titles.paper)}</Text>
      </Pressable>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setMode("qr")}
          style={({ pressed }) => [s.action, s.secondary, (pressed || disabled) && s.pressed]}>
          <QrCode aria-hidden color={colors.textPrimary} size={20} />
          <Text style={[s.label, s.dark]}>{t(titles.qr)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setMode("scan")}
          style={({ pressed }) => [s.action, s.secondary, (pressed || disabled) && s.pressed]}>
          <ScanLine aria-hidden color={colors.textPrimary} size={20} />
          <Text style={[s.label, s.dark]}>{t(titles.scan)}</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setMode("network")}
        style={({ pressed }) => [s.network, (pressed || disabled) && s.pressed]}>
        <UsersRound aria-hidden color={colors.brand} size={23} />
        <View style={s.networkCopy}>
          <Text style={s.networkTitle}>{t(titles.network)}</Text>
          <Text style={s.networkHint}>{t("2촌 찾기")} · {t("받은 요청")} · {t("보낸 요청")}</Text>
        </View>
        <Chevron aria-hidden color={colors.textSecondary} size={20} />
      </Pressable>
      <DeviceContactFeedback active={active && !mode && !contact}>
        <ExchangePreview {...book} onOpen={() => setMode("book")} />
      </DeviceContactFeedback>
      {mode && (
        <Modal visible onRequestClose={close} animationType="none" presentationStyle="fullScreen">
          <SafeAreaView style={[s.page, Platform.OS !== "web" && { direction: rtl ? "rtl" : "ltr" }]}>
            <View style={s.frame} {...(Platform.OS === "web" ? { dir: rtl ? "rtl" : "ltr" } : {})}>
              <View style={s.header}>
                <Text accessibilityRole="header" style={s.title}>{t(titles[mode])}</Text>
                <LinkButton label={t("닫기")} quiet onPress={close} />
              </View>
              {active && mode === "network" && <ContactNetwork cardId={cardId} ownerId={ownerId}
                onOpenBook={() => { book.reload(); setMode("book"); }} />}
              {mode === "book" && <DeviceContactFeedback active={active}>
                {active && <ExchangeCards {...book} />}
              </DeviceContactFeedback>}
              {mode !== "network" && mode !== "book" && (active || mode === "paper") && (
                <ScrollView key={mode} contentContainerStyle={s.scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
                  {mode === "qr" && <ExchangeQr cardId={cardId} switchMode={() => setMode("scan")} />}
                  {mode === "scan" && <ExchangeScanner cardId={cardId} switchMode={() => setMode("qr")} onResult={registered} />}
                  {mode === "paper" && <ExchangePaper onSaved={book.reload} onOpen={() => setMode("book")} />}
                  {mode === "complete" && <>
                    <CheckCircle2 aria-hidden size={44} color={colors.emerald} />
                    <Text accessibilityLiveRegion="polite" style={s.result}>{t("1촌에 저장했습니다")}</Text>
                    <Text style={s.hint}>{t("나의 1촌에서 이름을 눌러 연락처를 확인하세요.")}</Text>
                    <Submit label={t("나의 1촌")} onPress={() => setMode("book")} />
                    {reciprocal && <LinkButton label={t(titles.qr)} onPress={() => setMode("qr")} />}
                  </>}
                </ScrollView>
              )}
            </View>
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}

const s = StyleSheet.create({
  section: { fontSize: 20, lineHeight: 28, fontWeight: "800", color: colors.textPrimary, marginTop: 12 },
  paper: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", minHeight: 54,
    padding: 12, borderRadius: 14, borderWidth: 1 },
  actions: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  action: { flexGrow: 1, flexBasis: 124, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 14, minHeight: 54,
    borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface },
  label: { flexShrink: 1, textAlign: "center", color: colors.brand, fontWeight: "700", fontSize: 16, lineHeight: 24 },
  primary: { backgroundColor: colors.brand },
  secondary: { borderColor: colors.border, backgroundColor: colors.bg },
  network: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, padding: 16,
    backgroundColor: colors.brandSoft, minHeight: 56 },
  networkCopy: { flex: 1, gap: 3 },
  networkTitle: { fontSize: 17, lineHeight: 25, color: colors.textPrimary, fontWeight: "700" },
  networkHint: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  dark: { color: colors.textPrimary },
  white: { color: colors.textOnDark },
  pressed: { opacity: 0.65 },
  page: { flex: 1, backgroundColor: colors.surface },
  frame: { flex: 1, alignSelf: "center", width: "100%", maxWidth: 564, paddingHorizontal: 22 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16 },
  title: { flex: 1, fontSize: 26, lineHeight: 36, fontWeight: "800", color: colors.textPrimary },
  scroll: { paddingBottom: 36, gap: 20 },
  result: { color: colors.textPrimary, fontWeight: "700", fontSize: 22, lineHeight: 30 },
  hint: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
});
