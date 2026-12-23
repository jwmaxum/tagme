import React, { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Building2, Globe, LockKeyhole, Mail, MapPin, Phone } from "lucide-react-native";
import { ExchangePanel } from "../components/ExchangePanel";
import { FormInput, FormTitle, LinkButton, Notice, Submit } from "../components/AccountForm";
import { OcrInput, type ScannedCard } from "../components/OcrInput";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { PaperMatchingSetting } from "../components/PaperMatchingSetting";
import { PlayWallet } from "../components/PlayWallet";
import { MemberRadar } from "../components/MemberRadar";
import { Wordmark } from "../components/TagMeBrand";
import { AccountInputError, requestLoginEmailChange, saveAccountCard, saveAccountConsent, type Account } from "../services/accountStore";
import { accountErrorMessage, scanEmailError, scanFields, type ScanVerification } from "../services/authForm";
import { getTagMeAuth } from "../services/firebase";
import { colors } from "../theme/tokens";
import { useI18n } from "../i18n/Language";
import type { UserCard } from "../types/domain";

interface Props {
  account: Account;
  original?: string;
  onChange: (value: Account) => void;
  onLogout: () => Promise<void>;
}

const choices = [
  ["LOCATION_TAGGING", "만난 장소 저장"],
  ["SECOND_DEGREE_CONTACT_UNLOCK", "2촌의 연락처 교환 요청 받기"],
] as const;

const contactDirection = Platform.OS === "web" ? { dir: "ltr" } : {};
type Page = "home" | "edit" | "scan" | "loginEmail" | "sent";

export function AccountScreen({ account, onChange, onLogout, original }: Props) {
  const { t, rtl } = useI18n();
  const submitting = useRef(false);
  const { card, consents } = account;
  const user = getTagMeAuth()?.currentUser;
  const loginEmail = user?.uid === card.ownerId ? user.email : null;
  const affiliation = [card.company, card.department, card.title].filter(Boolean).join(" · ");
  const [page, setPage] = useState<Page>("home");
  const [draft, setDraft] = useState<UserCard | null>(null);
  const [scan, setScan] = useState<ScanVerification>();
  const [source, setSource] = useState(original);
  const draftImage = useRef<string | undefined>(undefined);
  const [nextEmail, setNextEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function run(task: () => Promise<void>) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof AccountInputError ? e.message : accountErrorMessage(e));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function open(next: Page) {
    setError("");
    setNotice("");
    setDraft(next === "edit" ? card : null);
    setScan(undefined);
    draftImage.current = undefined;
    setPassword("");
    setNextEmail("");
    setPage(next);
  }

  function scanned(result: ScannedCard, image?: string) {
    const issue = scanEmailError(result.email, card.email);
    if (issue) return setError(issue);
    setError("");
    setScan(scanFields(result));
    draftImage.current = image;
    // Keep existing details when OCR misses a field. Review the proposed phone before submitting.
    setDraft({
      ...card,
      name: result.name || card.name, alternateName: result.alternateName || card.alternateName,
      company: result.company || card.company, title: result.title || card.title,
      department: result.department || card.department, phone: result.phone || card.phone,
      website: result.website || card.website, address: result.address || card.address,
    });
    setPage("edit");
  }

  function changeLoginEmail() {
    void run(async () => {
      try {
        await requestLoginEmailChange(card.ownerId, nextEmail, password);
        setPage("sent");
      } finally {
        setPassword("");
      }
    });
  }

  function save() {
    if (!draft) return;
    void run(async () => {
      const updated = await saveAccountCard(draft, scan);
      if (scan) setSource(draftImage.current);
      onChange(updated);
      open("home");
      setNotice(scan && !updated.card.verified ? "명함을 저장했지만 번호를 확인하지 못했습니다." : "명함을 저장했습니다.");
    });
  }

  function toggle(key: typeof choices[number][0], checked: boolean) {
    void run(async () => {
      const updated = await saveAccountConsent(key, checked);
      onChange(updated);
      setNotice("설정을 저장했습니다.");
    });
  }

  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView key={page} keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
        <View style={s.inner}>
          <View style={s.row}>
            <Wordmark />
            <LinkButton label={t(page === "home" ? "로그아웃" : page === "sent" ? "내 명함" : "취소")} quiet disabled={busy}
              onPress={() => page === "home" ? void run(onLogout) : open("home")} />
          </View>
          {page === "loginEmail" ? (
            <View style={s.fields}>
              <FormTitle title={t("로그인 이메일 변경")} hint={t("개인 이메일로 로그인할 수 있어요. 명함 이메일은 그대로 유지됩니다.")} />
              <FormInput label={t("로그인 이메일")} keyboardType="email-address" value={loginEmail ?? ""} editable={false} />
              <FormInput label={t("새 개인 이메일")} icon={Mail} keyboardType="email-address" value={nextEmail}
                autoCorrect={false} autoCapitalize="none" autoComplete="email" maxLength={255} editable={!busy}
                placeholder="name@example.com" onChangeText={setNextEmail} />
              <FormInput label={t("현재 비밀번호")} icon={LockKeyhole} secret value={password} autoComplete="current-password"
                autoCorrect={false} autoCapitalize="none" onChangeText={setPassword} editable={!busy} onSubmitEditing={changeLoginEmail} />
              {!!error && <Notice error>{t(error)}</Notice>}
              <Submit label={t("확인 링크 받기")} onPress={changeLoginEmail} busy={busy} disabled={!loginEmail} />
            </View>
          ) : page === "sent" ? (
            <View style={s.fields}>
              <FormTitle title={t("이메일을 확인해 주세요")}
                hint={t("새 이메일의 링크를 열어 변경을 완료한 뒤 로그아웃하고 새 주소로 로그인해 주세요.")} />
              <Text {...contactDirection} style={[s.label, rtl && s.contact]}>{nextEmail.trim()}</Text>
              {!!error && <Notice error>{t(error)}</Notice>}
              <Submit label={t("로그아웃")} onPress={() => void run(onLogout)} busy={busy} />
            </View>
          ) : page === "scan" ? (
            <View>
              <FormTitle title={t("내 명함 스캔")} hint={t("명함 전화번호와 기기 번호가 일치할 때만 인증됩니다.")} />
              <OcrInput own onScanned={scanned} />
              {!!error && <Notice error>{t(error)}</Notice>}
            </View>
          ) : draft ? (
            <>
              <FormTitle title={t("명함 수정")} hint={t(scan ? "이름과 명함 정보를 확인해 주세요." : "이름과 명함 이메일은 필수입니다. 로그인 이메일은 바뀌지 않습니다.")} />
              <View style={s.fields}>
                <FormInput label={t("이름")} value={draft.name} maxLength={120} editable={!busy}
                  onChangeText={(name) => setDraft({ ...draft, name })} />
                <FormInput label={t("추가 이름 (선택)")} placeholder={t("영문 또는 다른 언어로 입력")} autoCorrect={false}
                  value={draft.alternateName ?? ""} maxLength={120} editable={!busy} clearButtonMode="while-editing"
                  onChangeText={(alternateName) => setDraft({ ...draft, alternateName })} />
                <FormInput label={t("회사 또는 소속")} value={draft.company} maxLength={160} editable={!busy}
                  onChangeText={(company) => setDraft({ ...draft, company })} />
                <FormInput label={t("부서")} value={draft.department ?? ""} maxLength={120} editable={!busy}
                  onChangeText={(department) => setDraft({ ...draft, department })} />
                <FormInput label={t("직책")} value={draft.title ?? ""} maxLength={120} editable={!busy}
                  onChangeText={(title) => setDraft({ ...draft, title })} />
                <FormInput label={t("전화번호")} value={draft.phone} maxLength={64} keyboardType="phone-pad" editable={!busy}
                  onChangeText={(phone) => setDraft({ ...draft, phone })} />
                <FormInput label={t("명함 이메일")} value={draft.email} maxLength={255} keyboardType="email-address"
                  autoCapitalize="none" autoCorrect={false} editable={!busy && !scan}
                  onChangeText={(email) => setDraft({ ...draft, email })} />
                <FormInput label={t("주소")} value={draft.address ?? ""} maxLength={500} editable={!busy}
                  onChangeText={(address) => setDraft({ ...draft, address })} />
                <FormInput label={t("웹사이트")} value={draft.website ?? ""} maxLength={255} editable={!busy}
                  keyboardType="url" autoCapitalize="none" autoCorrect={false} placeholder="https://"
                  onChangeText={(website) => setDraft({ ...draft, website })} />
                {consents.LOCATION_TAGGING && (
                  <FormInput label={t("만난 장소")} value={draft.locationTag ?? ""} maxLength={160} editable={!busy}
                    onChangeText={(locationTag) => setDraft({ ...draft, locationTag })} />
                )}
                {!!error && <Notice error>{t(error)}</Notice>}
                <Submit label={t("명함 저장")} onPress={save} busy={busy} />
              </View>
            </>
          ) : (
            <View style={s.fields}>
              <View style={s.row}>
                <Text accessibilityRole="header" style={s.heading}>{t("내 명함")}</Text>
                <LinkButton label={t("명함 수정")} disabled={busy} onPress={() => open("edit")} />
              </View>
              <View style={s.card}>
                <View>
                  <View style={s.nameRow}>
                    <Text style={s.name}>{card.name}</Text>
                    <VerifiedBadge verified={card.verified === true} />
                  </View>
                  {!!card.alternateName && <Text style={s.alternate}>{card.alternateName}</Text>}
                </View>
                {!!affiliation && <View style={s.line}><Building2 color="white" size={17} /><Text style={s.value}>{affiliation}</Text></View>}
                <View style={s.rule} />
                <View style={s.line}><Mail color="white" size={17} /><Text {...contactDirection} style={[s.value, rtl && s.contact]}>{card.email}</Text></View>
                {!!card.phone && <View style={s.line}><Phone color="white" size={17} /><Text {...contactDirection} style={[s.value, rtl && s.contact]}>{card.phone}</Text></View>}
                {!!card.address && <View style={s.line}><MapPin color="white" size={17} /><Text style={s.value}>{card.address}</Text></View>}
                {!!card.website && <View style={s.line}><Globe color="white" size={17} /><Text {...contactDirection} style={[s.value, rtl && s.contact]}>{card.website}</Text></View>}
                {!!card.locationTag && <View style={s.line}><MapPin color="white" size={17} /><Text style={s.value}>{card.locationTag}</Text></View>}
              </View>
              {!!error && <Notice error>{t(error)}</Notice>}
              {!!notice && <Notice>{t(notice)}</Notice>}
              {card.verified !== true && (
                <View style={s.verify}>
                  <Text style={s.help}>{t("명함 전화번호와 기기 번호가 일치할 때만 인증됩니다.")}</Text>
                  <LinkButton label={t("내 명함 스캔 및 번호 확인")} onPress={() => open("scan")} disabled={busy} />
                </View>
              )}
              <PlayWallet key={card.ownerId} ownerId={card.ownerId}>
                <ExchangePanel cardId={card.id} card={card} original={source} ownerId={card.ownerId} disabled={busy} />
              </PlayWallet>
              <MemberRadar ownerId={card.ownerId} />
              {!!loginEmail && <View style={s.loginPanel}>
                <Text style={s.subheading}>{t("로그인 이메일")}</Text>
                <Text {...contactDirection} style={[s.label, rtl && s.contact]}>{loginEmail}</Text>
                <LinkButton label={t("로그인 이메일 변경")} disabled={busy} onPress={() => open("loginEmail")} />
              </View>}
              <Text style={s.subheading}>{t("개인정보 설정")}</Text>
              <PaperMatchingSetting key={card.ownerId} card={card} disabled={busy} />
              {choices.map(([key, label]) => (
                <View style={s.row} key={key}>
                  <View style={s.choice}>
                    <Text style={s.label}>{t(label)}</Text>
                    {key === "LOCATION_TAGGING" && <Text style={s.help}>{t("끄면 명함에 저장한 장소가 삭제됩니다.")}</Text>}
                  </View>
                  <Switch accessibilityLabel={t(label)} value={consents[key]} disabled={busy}
                    trackColor={{ true: colors.brand, false: colors.borderStrong }}
                    onValueChange={(checked) => toggle(key, checked)} />
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "white" },
  scroll: { alignItems: "center", paddingHorizontal: 22, paddingTop: 14, paddingBottom: 40 },
  inner: { width: "100%", maxWidth: 520, gap: 20 },
  row: { flexDirection: "row", gap: 12, justifyContent: "space-between", alignItems: "center", minHeight: 48 },
  choice: { flex: 1, gap: 4 },
  label: { fontSize: 16, lineHeight: 24, color: colors.textPrimary },
  help: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  fields: { gap: 16 },
  heading: { fontWeight: "800", fontSize: 26, color: colors.textPrimary, flexShrink: 1 },
  subheading: { fontWeight: "700", fontSize: 19, color: colors.textPrimary, marginTop: 14 },
  card: { borderRadius: 18, borderStartWidth: 7, borderColor: colors.brand, backgroundColor: colors.navy, padding: 24, gap: 12 },
  nameRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  name: { color: "white", fontSize: 26, fontWeight: "700", lineHeight: 36, flexShrink: 1 },
  verify: { backgroundColor: colors.bg, padding: 14, borderRadius: 14, gap: 8 },
  loginPanel: { borderTopColor: colors.border, borderTopWidth: 1, gap: 8 },
  alternate: { color: colors.border, fontSize: 17, lineHeight: 26, marginTop: 2 },
  contact: { ...(Platform.OS !== "web" && { direction: "ltr", writingDirection: "ltr" }), textAlign: "right" },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  value: { color: "white", fontSize: 16, lineHeight: 24, flex: 1 },
  rule: { height: 1, marginVertical: 6, backgroundColor: colors.textSecondary },
});
