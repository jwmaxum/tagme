import React, { useMemo, useRef, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, ChevronDown, ChevronUp, Download, FileDown, SlidersHorizontal } from "lucide-react-native";
import { useI18n } from "../i18n/Language";
import { contactQr, levels, type Level } from "../services/contactQr";
import { paperCardFrom, paperError, paperFields, type PaperCard } from "../services/exchange";
import type { VCardOptions } from "../services/vcard";
import type { UserCard } from "../types/domain";
import { colors } from "../theme/tokens";
import { FormInput, LinkButton, Notice, Submit } from "./AccountForm";
import { CardComposer, ContactQrPreview, type ContactQrHandle } from "./CardComposer";
import { OcrInput } from "./OcrInput";

type Step = "edit" | "preview" | "compose";
type Props = {
  card?: UserCard;
  original?: string;
  initial?: Exclude<Step, "edit">;
  onClose: () => void;
};

async function exportVcf(content: string) {
  if (Platform.OS === "web") {
    const blob = new Blob([content], { type: "text/vcard;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = "TagMe.vcf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
    return;
  }
  const { Directory } = await import("expo-file-system");
  const directory = await Directory.pickDirectoryAsync();
  const file = directory.createFile("TagMe-" + Date.now() + ".vcf", "text/vcard");
  await file.write(content);
}

function initialCard(card?: UserCard) {
  // Metadata, verification, login ID, coordinates and photo never enter the QR.
  return paperCardFrom({
    name: card?.name ?? "", alternateName: card?.alternateName ?? "", phone: card?.phone ?? "",
    email: card?.email ?? "", company: card?.company ?? "", title: card?.title ?? "",
    department: card?.department ?? "", address: card?.address ?? "", website: card?.website ?? "",
  });
}

export function ContactQrSheet({ card, original, initial = "preview", onClose }: Props) {
  const { t, rtl } = useI18n();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState<Step>(card ? initial : "edit");
  const [details, setDetails] = useState(() => initialCard(card));
  const [draft, setDraft] = useState(details);
  const [source, setSource] = useState(original);
  const [opened, setOpened] = useState(!!card && initial === "compose");
  const [options, setOptions] = useState<VCardOptions>({});
  const [level, setLevel] = useState<Level>("L");
  const [settings, setSettings] = useState(false);
  const [busy, setBusy] = useState<"qr" | "vcf">();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const preview = useRef<ContactQrHandle>(null);
  const saving = useRef(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const result = useMemo(() => contactQr(details, options, level), [details, options, level]);
  const editing = step === "edit";
  const composing = step === "compose" && !!result.qr;
  const Chevron = settings ? ChevronUp : ChevronDown;
  const dir = rtl ? "rtl" : "ltr";
  const title = composing ? "명함에 QR 넣기" : editing ? "명함 정보 입력" : "연락처 QR";

  function clear() { setError(""); setNotice(""); }
  function go(next: Step) {
    clear();
    if (next === "compose") setOpened(true);
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function back() {
    if (composing || (editing && details.name)) {
      if (editing) setDraft(details);
      go("preview");
    } else onClose();
  }
  function review() {
    const contact = paperCardFrom(draft);
    const issue = paperError(contact);
    if (issue) return setError(issue);
    setDraft(contact);
    setDetails(contact);
    setSettings(false);
    go("preview");
  }

  async function save(kind: "qr" | "vcf") {
    if (!result.qr || !preview.current || saving.current) return;
    saving.current = true;
    setBusy(kind);
    clear();
    try {
      if (kind === "vcf") await exportVcf(result.vcard);
      else await preview.current.save();
      setNotice(kind === "vcf" ? "연락처 파일을 저장했습니다." : "QR 이미지를 저장했습니다.");
    } catch (e) {
      if (!/cancel/i.test(String((e as Error)?.message))) {
        setError(kind === "vcf" ? "연락처 파일을 저장하지 못했습니다. 저장 위치와 권한을 확인해 주세요."
          : "QR 이미지를 저장하지 못했습니다. 사진 권한을 확인해 주세요.");
      }
    } finally { saving.current = false; setBusy(undefined); }
  }

  return <Modal visible onRequestClose={back} animationType="none" presentationStyle="fullScreen">
    <SafeAreaView style={[s.page, Platform.OS !== "web" && { direction: dir }]}>
      <View style={s.frame} {...(Platform.OS === "web" ? { dir } : {})}>
        <View style={s.row}>
          <Text accessibilityRole="header" style={s.heading}>{t(title)}</Text>
          <LinkButton label={t("닫기")} onPress={onClose} disabled={!!busy} quiet />
        </View>
        <ScrollView ref={scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.body}>
          {opened && result.qr && <View style={composing ? s.composer : s.hidden}>
            <View style={s.privacy}>
              <Text style={s.hint}>{t("QR을 받은 사람은 누구나 선택한 정보를 읽고 저장할 수 있습니다. 공유한 이미지는 회수할 수 없습니다.")}</Text>
              <LinkButton label={t("QR에 담을 정보")} onPress={back} />
            </View>
            <CardComposer qr={result.qr} original={source} />
            <LinkButton label={t("QR 표시")} onPress={back} />
          </View>}
          {editing ? <>
            {!card && <OcrInput forComposition onScanned={(scan, image) => {
              setSource(image);
              setDraft(paperCardFrom(scan));
              clear();
              setNotice("명함 정보를 불러왔습니다. 수정한 내용은 이번 QR에만 적용됩니다.");
            }} />}
            <Text style={s.hint}>{t("QR에 표시할 정보를 확인해 주세요.")}</Text>
            {!!notice && <Notice>{t(notice)}</Notice>}
            {paperFields.map(([key, label, maxLength]) => <FormInput key={key} label={t(label)}
              maxLength={maxLength} value={draft[key]} autoCapitalize="none" autoCorrect={false}
              keyboardType={key === "phone" ? "phone-pad" : key === "email" ? "email-address" : key === "website" ? "url" : "default"}
              onChangeText={value => { clear(); setDraft(prev => ({ ...prev, [key]: value })); }} />)}
            {!!error && <Notice error>{t(error)}</Notice>}
            <Submit label={t("연락처 QR 만들기")} onPress={review} />
            {!!details.name && <LinkButton quiet label={t("취소")} onPress={back} />}
          </> : !composing && <>
            <Text style={s.hint}>{t("스마트폰 기본 카메라로 찍으면 연락처에 추가할 수 있습니다.")}</Text>
            {result.qr ? <>
              <View style={s.screen} accessible accessibilityRole="image" accessibilityLabel={t("연락처 QR")}>
                <ContactQrPreview ref={preview} qr={result.qr} size={Math.min(316, Math.max(144, width - 76))} />
                <Text style={s.name}>{details.name}</Text>
                {options.alternateName !== false && !!details.alternateName && <Text style={s.hint}>{details.alternateName}</Text>}
              </View>
            </> : <Notice error>{t(result.error!)}</Notice>}
            <View style={s.settings}>
              <View style={s.row}>
                <Text style={s.section}>{t("QR에 담을 정보")}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={t("QR 공유 설정")}
                  accessibilityState={{ expanded: settings }} style={s.row} disabled={!!busy}
                  onPress={() => setSettings(!settings)}>
                  <SlidersHorizontal size={19} aria-hidden color={colors.brand} />
                  <Chevron size={18} aria-hidden color={colors.textPrimary} />
                </Pressable>
              </View>
              {paperFields.map(([key, label]) => {
                if (key === "name" || !details[key]) return null;
                const enabled = options[key] !== false;
                return <Pressable key={key} accessibilityRole="checkbox" accessibilityState={{ checked: enabled }}
                  accessibilityLabel={t(label) + " " + details[key]} style={s.option} disabled={!!busy}
                  onPress={() => { clear(); setOptions(prev => ({ ...prev, [key]: !enabled })); }}>
                  <View style={[s.box, enabled && s.checked]}>{enabled && <Check color="white" size={16} aria-hidden />}</View>
                  <View style={s.value}>
                    {settings && <Text style={s.field}>{t(label)}</Text>}
                    <Text style={[s.info, !enabled && s.excluded]}>{details[key]}</Text>
                  </View>
                </Pressable>;
              })}
              {settings && <>
                <Text style={s.hint}>{t("QR 오류 정정 수준")}</Text>
                <View style={s.row}>
                  {levels.map(item => <Pressable key={item} accessibilityRole="radio" disabled={!!busy}
                    accessibilityState={{ checked: item === level }} style={[s.choice, item === level && s.active]}
                    onPress={() => { clear(); setLevel(item); }}>
                    <Text style={s.link}>{item}</Text>
                  </Pressable>)}
                </View>
              </>}
              <LinkButton label={t("QR 정보 수정")} disabled={!!busy} onPress={() => go("edit")} />
            </View>
            <Text style={s.hint}>{t("QR을 받은 사람은 누구나 선택한 정보를 읽고 저장할 수 있습니다. 공유한 이미지는 회수할 수 없습니다.")}</Text>
            {!!error && <Notice error>{t(error)}</Notice>}
            {!!notice && <Notice>{t(notice)}</Notice>}
            <Submit label={t("명함에 QR 넣기")} disabled={!result.qr || !!busy} onPress={() => go("compose")} />
            <View style={s.exports}>
              {(["qr","vcf"] as const).map(kind => {
                const Icon = kind === "qr" ? Download : FileDown;
                return <Pressable key={kind} disabled={!result.qr || !!busy} accessibilityRole="button"
                  onPress={() => void save(kind)} style={({ pressed }) => [s.choice, (pressed || !result.qr || !!busy) && s.dim]}>
                  <Icon aria-hidden size={18} color={colors.brand} />
                  <Text style={s.link}>{t(kind === "qr" ? "QR 이미지 저장" : "연락처 파일 저장")}</Text>
                </Pressable>;
              })}
            </View>
          </>}
        </ScrollView>
      </View>
    </SafeAreaView>
  </Modal>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.surface },
  frame: { flex: 1, width: "100%", maxWidth: 576, alignSelf: "center", paddingHorizontal: 20, paddingTop: 10, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
  heading: { flex: 1, color: colors.textPrimary, fontSize: 25, lineHeight: 35, fontWeight: "800" },
  body: { gap: 16, paddingBottom: 42 },
  composer: { gap: 12 },
  privacy: { padding: 12, paddingBottom: 0, borderRadius: 12, backgroundColor: colors.bg },
  hidden: { display: "none" },
  hint: { fontSize: 15, lineHeight: 23, color: colors.textSecondary },
  screen: { alignItems: "center", paddingVertical: 14, backgroundColor: colors.surface, borderRadius: 20, borderColor: colors.border, borderWidth: 1 },
  name: { fontSize: 20, fontWeight: "800", lineHeight: 30, color: colors.textPrimary, paddingHorizontal: 16, textAlign: "center" },
  settings: { paddingHorizontal: 16, borderRadius: 16, paddingVertical: 4, backgroundColor: colors.bg },
  section: { flex: 1, color: colors.textPrimary, fontSize: 17, lineHeight: 25, fontWeight: "700" },
  option: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48, paddingVertical: 8 },
  value: { flex: 1 },
  info: { color: colors.textPrimary, fontSize: 16, lineHeight: 24 },
  field: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
  excluded: { color: colors.textMuted, textDecorationLine: "line-through" },
  box: { justifyContent: "center", alignItems: "center", width: 22, height: 22, borderRadius: 6,
    borderWidth: 1.5, backgroundColor: colors.surface, borderColor: colors.textMuted },
  checked: { borderColor: colors.brand, backgroundColor: colors.brand },
  exports: { flexWrap: "wrap", flexDirection: "row", gap: 10 },
  choice: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 8,
    minHeight: 52, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brandBorder },
  active: { backgroundColor: colors.brandSoft, borderColor: colors.brand },
  link: { color: colors.brand, textAlign: "center", fontWeight: "700", fontSize: 15, lineHeight: 23, flexShrink: 1 },
  dim: { opacity: 0.55 },
});
