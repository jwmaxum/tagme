import React, { useRef, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { Building2, Check, ChevronDown, Eye, LockKeyhole, Mail, PenLine, ScanLine, UserRound } from "lucide-react-native";
import { AuthLayout, FormInput, FormTitle, LinkButton, Notice, Submit } from "../components/AccountForm";
import { OcrInput, type ScannedCard } from "../components/OcrInput";
import { ContactQrSheet } from "../components/ExchangePrint";
import { accountErrorMessage, agreements, canEnroll, enrollmentError, initialConsents, scanEmailError, scanFields,
  validEmail, type Enrollment, type ScanVerification } from "../services/authForm";
import { isFirebaseConfigured, resetPassword, signInWithEmail } from "../services/firebase";
import { colors } from "../theme/tokens";
import { useI18n } from "../i18n/Language";
import type { ConsentType } from "../types/domain";

interface Props {
  existingEmail?: string;
  onEnroll: (info: Enrollment, email: string, password: string, original?: string) => Promise<void>;
  onPreview?: () => void;
  onExit?: () => Promise<void>;
}

type Step = "login" | "method" | "scan" | "profile" | "consents" | "reset" | "sent";

const emptyFields = {
  name: "", alternateName: "", company: "", title: "", department: "", phone: "", website: "", address: "",
};
const methods = [
  { step: "scan", icon: ScanLine, title: "내 명함 스캔", hint: "명함을 찍고 내용을 확인하세요." },
  { step: "profile", icon: PenLine, title: "직접 입력", hint: "명함 없이 이메일로 가입해요." },
] as const;

export function AuthConsentScreen({ existingEmail, onEnroll, onPreview, onExit }: Props) {
  const { t } = useI18n();
  const submitting = useRef(false);
  const [step, setStep] = useState<Step>(existingEmail ? "method" : "login");
  const [showQr, setShowQr] = useState(false);
  const original = useRef<string | undefined>(undefined);
  const [fields, setFields] = useState(emptyFields);
  const [scan, setScan] = useState<ScanVerification & { email: string }>();
  const [more, setMore] = useState(false);
  const [email, setEmail] = useState(existingEmail ?? "");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [choices, setChoices] = useState(initialConsents);
  const [expanded, setExpanded] = useState<ConsentType | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const login = step === "login";
  const profile = step === "profile";
  const consent = step === "consents";
  const configured = isFirebaseConfigured();

  function go(next: Step) {
    Keyboard.dismiss();
    setError("");
    if (next === "login" || next === "reset" || next === "method") {
      setPassword("");
      setConfirmation("");
      setChoices(initialConsents);
      setExpanded(null);
      setFields(emptyFields);
      setScan(undefined);
      original.current = undefined;
      setMore(false);
      if (scan) setEmail(existingEmail ?? "");
    }
    setStep(next);
  }

  function scanned(card: ScannedCard, source?: string) {
    const issue = scanEmailError(card.email, existingEmail ?? card.email);
    if (issue) return setError(issue);
    original.current = source;
    setScan({ ...scanFields(card), email: card.email });
    setFields({
      name: card.name, alternateName: card.alternateName, company: card.company, title: card.title,
      department: card.department, phone: card.phone, website: card.website, address: card.address,
    });
    setEmail(existingEmail ?? card.email);
    setMore(true);
    go("profile");
  }

  function change(key: keyof typeof fields) {
    return (value: string) => setFields((prev) => ({ ...prev, [key]: value }));
  }

  async function submit() {
    if (submitting.current || !configured) return;
    Keyboard.dismiss();
    setError("");
    if (profile || consent) {
      const issue = (scan && scanEmailError(scan.email, email))
        || enrollmentError(fields, email, existingEmail ? undefined : { password, confirmation });
      if (issue) {
        setStep("profile");
        return setError(issue);
      }
      if (profile) return go("consents");
      if (!canEnroll(choices)) return setError("필수 항목을 모두 확인해 주세요.");
    } else {
      if (!validEmail(email)) return setError("올바른 이메일 주소를 입력해 주세요.");
      if (login && !password) return setError("비밀번호를 입력해 주세요.");
    }
    submitting.current = true;
    setBusy(true);
    try {
      if (login) {
        await signInWithEmail(email.trim(), password);
      } else if (step === "reset") {
        await resetPassword(email.trim());
        go("sent");
      } else if (consent) {
        await onEnroll({ ...fields, ...scanFields(scan), consents: choices }, email.trim(), password, original.current);
      }
    } catch (e) {
      if (consent && !existingEmail) setStep("profile");
      setError(accountErrorMessage(e));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function exit() {
    if (submitting.current || !onExit) return;
    submitting.current = true;
    setBusy(true);
    try {
      await onExit();
    } catch (e) {
      setError(accountErrorMessage(e));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const titles: Record<Step, [string, string, string]> = {
    login: ["로그인", "이메일로 나의 명함과 인맥을 관리하세요.", "로그인"],
    method: [existingEmail ? "내 명함 만들기" : "회원가입", "명함을 만드는 방법을 선택해 주세요.", ""],
    scan: ["내 명함 스캔", "본인 명함만 촬영하거나 선택해 주세요.", ""],
    profile: existingEmail
      ? ["내 명함 만들기", "이름과 명함 정보를 확인해 주세요.", "다음"]
      : ["회원가입", scan ? "인식된 내용을 확인해 주세요. 명함 이메일이 로그인 ID가 됩니다."
        : "이름과 이메일, 비밀번호를 입력해 주세요.", "다음"],
    consents: ["약관 동의", "내용을 확인하고 동의할 항목을 선택해 주세요.", existingEmail ? "가입 완료" : "동의하고 가입하기"],
    reset: ["비밀번호 재설정", "가입한 이메일로 재설정 링크를 보내 드립니다.", "재설정 링크 받기"],
    sent: ["이메일을 확인해 주세요", "가입된 이메일이라면 비밀번호 재설정 링크가 발송됩니다. 스팸함도 확인해 주세요.", "로그인으로 돌아가기"],
  };
  const [title, hint, action] = titles[step];

  return (
    <AuthLayout key={step}>
      {(profile || consent) && (
        <View style={s.progress}>
          <Text style={s.step}>{t(profile ? "1 / 2   기본 정보" : "2 / 2   이용 동의")}</Text>
          <View style={s.track}><View style={s.segment} /><View style={[s.segment, profile && s.later]} /></View>
        </View>
      )}
      <FormTitle title={t(title)} hint={t(hint)} />
      <View style={s.fields}>
        {step === "method" && methods.map(({ step: next, icon: Icon, title: label, hint: detail }) => (
          <Pressable key={next} accessibilityRole="button" accessibilityLabel={t(label)} accessibilityHint={t(detail)}
            onPress={() => go(next)} disabled={busy || !configured}
            style={({ pressed }) => [s.method, next === "scan" && s.primaryMethod, pressed && s.press]}>
            <Icon size={24} color={colors.brand} aria-hidden />
            <View style={s.methodCopy}>
              <Text style={s.methodLabel}>{t(label)}</Text>
              <Text style={s.captionInline}>{t(detail)}</Text>
            </View>
          </Pressable>
        ))}
        {step === "scan" && <OcrInput own onScanned={scanned} />}
        {profile && (
          <FormInput label={t("이름")} icon={UserRound} placeholder={t("이름 입력")} maxLength={120}
            autoComplete="name" value={fields.name} onChangeText={change("name")} editable={!busy} />
        )}
        {(profile || login || step === "reset") && (
          <FormInput label={t("이메일")} icon={Mail} value={email} onChangeText={setEmail} keyboardType="email-address"
            autoComplete="email" maxLength={255} autoCapitalize="none" autoCorrect={false} placeholder="name@example.com"
            editable={!busy && !existingEmail && !scan} onSubmitEditing={step === "reset" ? submit : undefined} />
        )}
        {(profile || login) && !existingEmail && (
          <FormInput label={t("비밀번호")} icon={LockKeyhole} value={password} onChangeText={setPassword} secret
            autoComplete={profile ? "new-password" : "current-password"} autoCapitalize="none" autoCorrect={false}
            placeholder={t(profile ? "8자 이상 입력" : "비밀번호 입력")} returnKeyType={profile ? "next" : "done"}
            onSubmitEditing={login ? submit : undefined} editable={!busy} />
        )}
        {profile && !existingEmail && (
          <FormInput label={t("비밀번호 확인")} icon={LockKeyhole} value={confirmation} onChangeText={setConfirmation}
            secret autoComplete="new-password" autoCapitalize="none" autoCorrect={false}
            returnKeyType="done" editable={!busy} />
        )}
        {profile && <>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} aria-expanded={more}
            disabled={busy} style={s.more} onPress={() => setMore(!more)}>
            <Text style={s.agreementText}>{t("소속 및 연락처 (선택)")}</Text>
            <ChevronDown size={18} color={colors.textMuted} style={more && s.flipped} />
          </Pressable>
          {more && <>
            <FormInput label={t("추가 이름 (선택)")} icon={UserRound} placeholder={t("영문 또는 다른 언어로 입력")} maxLength={120}
              autoCorrect={false} value={fields.alternateName} onChangeText={change("alternateName")} editable={!busy} />
            <FormInput label={t("회사 또는 소속")} icon={Building2} placeholder={t("회사, 단체 또는 개인")} maxLength={160}
              value={fields.company} onChangeText={change("company")} editable={!busy} />
            <FormInput label={t("부서")} value={fields.department} maxLength={120} editable={!busy} onChangeText={change("department")} />
            <FormInput label={t("직책")} value={fields.title} maxLength={120} editable={!busy} onChangeText={change("title")} />
            <FormInput label={t("전화번호")} value={fields.phone} maxLength={64} keyboardType="phone-pad"
              editable={!busy} onChangeText={change("phone")} />
            <FormInput label={t("주소")} value={fields.address} maxLength={500} editable={!busy} onChangeText={change("address")} />
            <FormInput label={t("웹사이트")} value={fields.website} maxLength={255} keyboardType="url" placeholder="https://"
              autoCorrect={false} autoCapitalize="none" editable={!busy} onChangeText={change("website")} />
          </>}
        </>}
        {consent && (
          <View>
            {agreements.map(({ key, label, description, required }) => (
              <View key={key} style={s.agreement}>
                <View style={s.row}>
                  <Pressable accessibilityRole="checkbox" aria-checked={choices[key]} accessibilityState={{ checked: choices[key] }}
                    accessibilityLabel={`${t(required ? "필수" : "선택")} ${t(label)}`}
                    disabled={busy} style={({ pressed }) => [s.checkRow, pressed && s.press]}
                    onPress={() => { setError(""); setChoices((prev) => ({ ...prev, [key]: !prev[key] })); }}>
                    <View style={[s.box, choices[key] && s.checked]}>{choices[key] && <Check size={16} color="white" strokeWidth={3} />}</View>
                    <Text style={s.agreementText}><Text style={required ? s.required : s.optional}>{t(required ? "필수" : "선택")}</Text>{"  "}{t(label)}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={t("{name} 내용", { name: t(label) })}
                    accessibilityState={{ expanded: expanded === key }} aria-expanded={expanded === key}
                    style={({ pressed }) => [s.detailButton, pressed && s.press]}
                    onPress={() => setExpanded(expanded === key ? null : key)}>
                    <ChevronDown size={18} color={colors.textMuted} style={expanded === key && s.flipped} />
                  </Pressable>
                </View>
                {expanded === key && <Text style={s.detail}>{t(description)}</Text>}
              </View>
            ))}
            <Text style={s.caption}>{t("선택 항목에 동의하지 않아도 가입할 수 있습니다.")}</Text>
          </View>
        )}
      </View>
      {login && <View style={s.forgot}><LinkButton quiet disabled={busy} label={t("비밀번호 찾기")} onPress={() => go("reset")} /></View>}
      <View style={[s.actions, !login && s.withGap]}>
        {!configured && <Notice error>{t("현재 계정 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.")}</Notice>}
        {!!error && <Notice error>{t(error)}</Notice>}
        {!!action && <Submit label={t(action)} onPress={step === "sent" ? () => go("login") : submit} busy={busy} disabled={!configured} />}
        {step !== "sent" && (
          <View style={s.alternative}>
            {login && <Text style={s.captionInline}>{t("아직 계정이 없으신가요?")}</Text>}
            {existingEmail && step === "method" ? (
              <LinkButton quiet label={t("로그아웃")} disabled={busy} onPress={exit} />
            ) : (
              <LinkButton label={t(login ? "회원가입" : consent || profile || step === "scan" ? "이전 단계" : "로그인으로 돌아가기")}
                disabled={busy} onPress={() => go(consent ? "profile" : login || profile || step === "scan" ? "method" : "login")} />
            )}
          </View>
        )}
      </View>
      {login && <LinkButton label={t("가입 없이 연락처 QR 만들기")} disabled={busy} onPress={() => setShowQr(true)} />}
      {showQr && <ContactQrSheet onClose={() => setShowQr(false)} />}
      {login && onPreview && (
        <View style={s.preview}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={onPreview}
            style={({ pressed }) => [s.previewButton, pressed && s.press]}>
            <Eye size={17} color={colors.textSecondary} />
            <Text style={s.captionInline}>{t("가입 없이 둘러보기")}</Text>
          </Pressable>
        </View>
      )}
    </AuthLayout>
  );
}

const s = StyleSheet.create({
  fields: { gap: 18 },
  method: { minHeight: 92, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: colors.border,
    flexDirection: "row", gap: 16, alignItems: "center" },
  primaryMethod: { borderColor: colors.brandBorder, backgroundColor: colors.brandSoft },
  methodCopy: { flex: 1, gap: 4 },
  methodLabel: { fontSize: 17, lineHeight: 25, fontWeight: "700", color: colors.textPrimary },
  more: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, borderTopColor: colors.border, borderTopWidth: 1 },
  progress: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  step: { color: colors.brand, fontSize: 14, lineHeight: 21, fontWeight: "700", flexShrink: 1 },
  track: { flexDirection: "row", gap: 5 },
  segment: { width: 28, height: 4, borderRadius: 4, backgroundColor: colors.brand },
  later: { backgroundColor: colors.border },
  forgot: { alignSelf: "flex-end", marginBottom: 10 },
  actions: { gap: 12 },
  withGap: { marginTop: 24 },
  alternative: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 9 },
  preview: { marginTop: 14, paddingTop: 14, borderTopColor: colors.border, borderTopWidth: 1 },
  previewButton: { minHeight: 48, alignItems: "center", justifyContent: "center", gap: 8, flexDirection: "row" },
  captionInline: { fontSize: 14, lineHeight: 21, color: colors.textSecondary, flexShrink: 1 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  agreement: { paddingVertical: 5, borderBottomColor: colors.border, borderBottomWidth: 1 },
  checkRow: { flexDirection: "row", alignItems: "center", minHeight: 48, gap: 11, flex: 1 },
  press: { opacity: 0.65 },
  box: { width: 22, height: 22, borderRadius: 6, borderColor: colors.textMuted, borderWidth: 1,
    justifyContent: "center", alignItems: "center" },
  checked: { backgroundColor: colors.brand, borderColor: colors.brand },
  agreementText: { flex: 1, fontSize: 15, lineHeight: 23, color: colors.textPrimary, fontWeight: "600" },
  required: { color: colors.brand, fontSize: 14 },
  optional: { color: colors.textMuted, fontSize: 14 },
  detailButton: { height: 48, width: 48, alignItems: "center", justifyContent: "center" },
  flipped: { transform: [{ rotate: "180deg" }] },
  detail: { color: colors.textSecondary, fontSize: 14, lineHeight: 22, paddingBottom: 12, paddingStart: 33 },
  caption: { fontSize: 14, lineHeight: 21, marginTop: 17, color: colors.textSecondary },
});
