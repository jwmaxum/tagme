import React, { useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { CheckCircle2 } from "lucide-react-native";
import { httpsCallable } from "firebase/functions";
import { useI18n } from "../i18n/Language";
import { paperCardFrom, paperError, paperFields, type PaperCard } from "../services/exchange";
import { getTagMeAuth, getTagMeFunctions } from "../services/firebase";
import { saveDeviceContact, type SaveOutcome } from "../services/deviceContact";
import { colors } from "../theme/tokens";
import { FormInput, LinkButton, Notice, Submit } from "./AccountForm";
import { ExchangeDeviceContact } from "./ExchangeDeviceContact";
import { OcrInput, type ScannedCard } from "./OcrInput";

const empty: PaperCard = {
  name: "", alternateName: "", phone: "", email: "", company: "", department: "", title: "", website: "", address: "",
};

type Command = { action: "savePaper"; card: PaperCard; overwrite: boolean; scanProof?: string };
type Result = { pairId: string; status: "SAVED" };

export function ExchangePaper({ onSaved, onOpen }: { onSaved: () => void; onOpen: () => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<PaperCard>();
  const [saved, setSaved] = useState<PaperCard>();
  const [duplicate, setDuplicate] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deviceResult, setDeviceResult] = useState<SaveOutcome>();
  const scanProof = useRef<string | undefined>(undefined);
  const submitting = useRef(false);

  function update(next?: PaperCard) {
    setDraft(next);
    setDuplicate(false);
    setError("");
  }

  async function save(withDevice: boolean) {
    if (!draft || submitting.current) return;
    const card = paperCardFrom(draft);
    const issue = paperError(card);
    if (issue) return setError(issue);
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const functions = getTagMeFunctions();
      const user = getTagMeAuth()?.currentUser;
      if (!functions || !user) throw new Error();
      const submit = httpsCallable<Command, Result>(functions, "listExchangedCards", { timeout: 30000 });
      const { data } = await submit({ action: "savePaper", card, overwrite: duplicate,
        ...(scanProof.current && { scanProof: scanProof.current }) });
      if (data.status !== "SAVED" || !data.pairId || getTagMeAuth()?.currentUser !== user) throw new Error();
      scanProof.current = undefined;
      // The cloud save has committed. Contact permission errors must never
      // retry this request or replace a valid TagMe record.
      if (withDevice) setDeviceResult(await saveDeviceContact(card));
      setSaved(card);
      onSaved();
    } catch (e) {
      const code = (e as { code?: string })?.code;
      setDuplicate(code === "functions/already-exists");
      if (code !== "functions/already-exists") setError(code === "functions/failed-precondition"
        ? "전화번호와 이메일이 서로 다른 명함에 등록되어 있습니다. 두 항목을 확인해 주세요."
        : "명함을 저장하지 못했습니다. 입력 내용과 연결을 확인해 주세요.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (saved) return <>
    <CheckCircle2 aria-hidden size={44} color={colors.emerald} />
    <Text style={s.title} accessibilityLiveRegion="polite">{t("1촌에 저장했습니다")}</Text>
    <Text style={s.copy}>{[saved.name, saved.alternateName, saved.company].filter(Boolean).join(" · ")}</Text>
    <ExchangeDeviceContact card={saved} initial={deviceResult} />
    <Submit label={t("나의 1촌")} onPress={onOpen} />
  </>;

  if (!draft) return <>
    <OcrInput onScanned={(card: ScannedCard) => {
      scanProof.current = card.scanProof;
      update(paperCardFrom(card));
    }} />
    <LinkButton label={t("직접 입력")} onPress={() => { scanProof.current = undefined; update(empty); }} />
  </>;

  return <View style={s.form}>
    <Text style={s.copy}>{t("내용을 확인하고 수정하세요. 이름과 전화번호 또는 이메일이 필요합니다.")}</Text>
    {paperFields.map(([field, label, limit]) => (
      <FormInput key={field} label={t(label)} value={draft[field]} editable={!busy}
        maxLength={limit} autoCorrect={false} autoCapitalize="none"
        keyboardType={field === "phone" ? "phone-pad" : field === "email" ? "email-address" : field === "website" ? "url" : "default"}
        onChangeText={value => update({ ...draft, [field]: value })} />
    ))}
    {!!error && <Notice error>{t(error)}</Notice>}
    {duplicate && <Notice error>{t("같은 전화번호나 이메일이 있습니다. 기존 명함 전체를 이 내용으로 바꿀까요?")}</Notice>}
    {Platform.OS === "web"
      ? <Submit label={t(duplicate ? "기존 명함 덮어쓰기" : "1촌에 저장")} busy={busy} onPress={() => save(false)} />
      : <>
        <Text style={s.copy}>{t("기기에서 전화번호와 이메일을 대조합니다. 기존 연락처는 변경하지 않습니다.")}</Text>
        <Submit label={t(duplicate ? "명함 교체 및 기기 연락처 저장" : "1촌과 기기 연락처에 저장")}
          busy={busy} onPress={() => save(true)} />
        <LinkButton label={t(duplicate ? "기존 명함 덮어쓰기" : "1촌에만 저장")}
          disabled={busy} onPress={() => save(false)} />
      </>}
    {duplicate && <LinkButton label={t("다시 확인")} disabled={busy} onPress={() => update(draft)} />}
    <LinkButton label={t("다시 촬영")} quiet disabled={busy} onPress={() => { scanProof.current = undefined; update(); }} />
  </View>;
}

const s = StyleSheet.create({
  form: { gap: 16 },
  title: { fontSize: 22, lineHeight: 32, color: colors.textPrimary, fontWeight: "700" },
  copy: { fontSize: 16, lineHeight: 24, color: colors.textSecondary },
});
