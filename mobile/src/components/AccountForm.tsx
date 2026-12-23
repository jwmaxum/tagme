import React, { useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, useWindowDimensions, type TextInputProps,
} from "react-native";
import { ArrowLeft, ArrowRight, Eye, EyeOff, type LucideIcon } from "lucide-react-native";
import { useI18n } from "../i18n/Language";
import { colors } from "../theme/tokens";
import { CardArt, Wordmark } from "./TagMeBrand";

export function AuthLayout({ children }: React.PropsWithChildren) {
  const { t, rtl } = useI18n();
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 900 && height >= 620 && fontScale <= 1.15;
  return (
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={s.frame}>
        {wide && (
          <View style={s.showcase}>
            <View style={s.showcaseContent}>
              <Wordmark />
              <View style={s.hero}>
                <Text style={[s.headline, (width < 1100 || height < 760) && { fontSize: 36, lineHeight: 48 }, rtl && s.arabic]}>
                  {t("좋은 만남을")}{"\n"}<Text style={s.accent}>{t("오래 기억하도록.")}</Text>
                </Text>
                <Text style={s.copy}>{t("기본 카메라로 연락처를 저장하거나 TagMe 회원과 1촌을 맺으세요.")}</Text>
              </View>
              <CardArt />
            </View>
          </View>
        )}
        <ScrollView style={s.fill} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
          <View style={[s.form, !wide && s.narrow]}>
            {!wide && <View style={s.compactHeader}><Wordmark />{width >= 350 && fontScale < 1.3 && <CardArt compact />}</View>}
            {children}
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

export function FormTitle({ title, hint }: { title: string; hint: string }) {
  const { rtl } = useI18n();
  return (
    <View style={s.titleBox}>
      <Text accessibilityRole="header" style={[s.title, rtl && s.arabic]}>{title}</Text>
      <Text style={s.hint}>{hint}</Text>
    </View>
  );
}

export function FormInput({ label, icon: Icon, secret, error, ...props }: TextInputProps & {
  label: string; icon?: LucideIcon; secret?: boolean; error?: string;
}) {
  const { t, rtl } = useI18n();
  const latin = props.keyboardType === "email-address" || props.keyboardType === "phone-pad";
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const Toggle = revealed ? EyeOff : Eye;
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.inputShell, focused && s.focused, !!error && s.invalid]}>
        {Icon && <Icon aria-hidden size={19} color={focused ? colors.brand : colors.textMuted} />}
        <TextInput
          {...props}
          {...(Platform.OS === "web" && latin && !!props.value && { dir: "ltr" })}
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={secret && !revealed}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[s.input, rtl && { textAlign: "right" }, latin && !!props.value && s.ltr]}
        />
        {secret && (
          <Pressable accessibilityRole="button" accessibilityLabel={t(revealed ? "비밀번호 숨기기" : "비밀번호 보기")}
            style={({ pressed }) => [s.eye, pressed && s.press]} onPress={() => setRevealed((v) => !v)}>
            <Toggle size={20} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>
      {error && <Notice error>{error}</Notice>}
    </View>
  );
}

export function Notice({ error, children }: React.PropsWithChildren<{ error?: boolean }>) {
  return <Text accessibilityRole={error ? "alert" : undefined} accessibilityLiveRegion="polite"
    style={[s.notice, error && s.error]}>{children}</Text>;
}

interface ActionProps {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}

export function Submit({ label, busy, disabled, onPress }: ActionProps) {
  const { rtl } = useI18n();
  const Arrow = rtl ? ArrowLeft : ArrowRight;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: busy || disabled, busy }} disabled={busy || disabled}
      onPress={onPress} style={({ pressed }) => [
        s.submit, pressed && s.pressed, (busy || disabled) && s.disabled,
      ]}>
      {busy ? <ActivityIndicator color="white" /> : (
        <><Text style={s.submitLabel}>{label}</Text><Arrow aria-hidden size={18} color="white" /></>
      )}
    </Pressable>
  );
}

export function LinkButton({ label, disabled, onPress, quiet }: ActionProps & { quiet?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [s.link, (pressed || disabled) && s.press]}>
      <Text style={[s.linkLabel, quiet && s.quiet]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.surface },
  frame: { flex: 1, flexDirection: "row" },
  scroll: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  form: { width: "100%", maxWidth: 410, paddingVertical: 40 },
  narrow: { paddingTop: 12, paddingBottom: 24 },
  compactHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 22 },
  showcase: { width: "48%", justifyContent: "center", alignItems: "center", backgroundColor: "#FAF3F1", overflow: "hidden" },
  showcaseContent: { width: "82%", maxWidth: 510, paddingVertical: 32 },
  hero: { marginTop: "8%", marginBottom: 12 },
  arabic: { letterSpacing: 0, textAlign: "right" },
  ltr: { ...(Platform.OS !== "web" && { direction: "ltr", writingDirection: "ltr" }), textAlign: "left" },
  headline: { fontSize: 49, lineHeight: 64, letterSpacing: -1.9, fontWeight: "800", color: colors.navy },
  accent: { color: colors.brand },
  copy: { color: colors.textSecondary, fontSize: 16, marginTop: 16, lineHeight: 25 },
  titleBox: { gap: 8, marginBottom: 26 },
  title: { color: colors.textPrimary, fontSize: 30, lineHeight: 40, letterSpacing: -1, fontWeight: "800" },
  hint: { color: colors.textSecondary, fontSize: 15, lineHeight: 23 },
  field: { gap: 8 },
  label: { color: colors.textPrimary, fontSize: 14, lineHeight: 21, fontWeight: "600" },
  inputShell: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 54,
    paddingStart: 15, paddingEnd: 12, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: 12, backgroundColor: colors.surface },
  focused: { borderColor: colors.brand, boxShadow: "0px 0px 0px 3px #FCE3E7" },
  invalid: { borderColor: colors.rose },
  input: { flex: 1, minWidth: 0, paddingVertical: 12, paddingHorizontal: 0, color: colors.textPrimary,
    minHeight: 50, fontSize: 16, ...(Platform.OS === "web" ? { outlineWidth: 0 } : {}) },
  eye: { alignItems: "center", justifyContent: "center", width: 48, height: 48, marginEnd: -9 },
  press: { opacity: 0.65 },
  submit: { flexDirection: "row", gap: 9, backgroundColor: colors.brand, borderRadius: 12,
    minHeight: 54, justifyContent: "center", alignItems: "center", paddingVertical: 13, paddingHorizontal: 16 },
  submitLabel: { color: "white", fontSize: 16, lineHeight: 24, fontWeight: "700", flexShrink: 1 },
  pressed: { backgroundColor: colors.brandDark },
  disabled: { backgroundColor: colors.textMuted },
  link: { minHeight: 48, minWidth: 48, flexShrink: 1, justifyContent: "center", alignItems: "center" },
  linkLabel: { fontSize: 15, fontWeight: "700", color: colors.brand, lineHeight: 23 },
  quiet: { color: colors.textSecondary, fontWeight: "500", fontSize: 14 },
  notice: { color: colors.emerald, fontSize: 14, lineHeight: 21 },
  error: { color: colors.rose },
});
