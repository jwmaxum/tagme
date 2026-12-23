import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { onAuthStateChanged, type User } from "firebase/auth";
import { AuthLayout, FormTitle, LinkButton, Submit } from "./src/components/AccountForm";
import { AccountScreen } from "./src/screens/AccountScreen";
import { AuthConsentScreen } from "./src/screens/AuthConsentScreen";
import { getTagMeAuth, registerWithEmail, signOutTagMe, usingStaging } from "./src/services/firebase";
import { createAccountProfile, loadAccount, type Account } from "./src/services/accountStore";
import { accountErrorMessage, type Enrollment } from "./src/services/authForm";
import { colors } from "./src/theme/tokens";
import { Demo } from "./Demo";
import { LanguageProvider, useI18n } from "./src/i18n/Language";
import { LanguageBar } from "./src/components/LanguageBar";

type Session = { user: User; enrollment?: Enrollment; original?: string };

export default function App() {
  return <SafeAreaProvider><LanguageProvider><Root /></LanguageProvider></SafeAreaProvider>;
}

function Root() {
  const { t, rtl, locale } = useI18n();
  const dir = rtl ? "rtl" : "ltr";
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.lang = locale;
      document.documentElement.dir = dir;
    }
  }, [dir, locale]);
  const [session, setSession] = useState<Session | null>();
  const [demo, setDemo] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const draft = useRef<{ email: string; info: Enrollment; original?: string } | null>(null);

  useEffect(() => {
    try {
      const auth = getTagMeAuth();
      if (!auth) {
        setSession(null);
        return;
      }
      return onAuthStateChanged(auth, (user) => {
        const signup = draft.current;
        draft.current = null;
        setDemo(false);
        setSession(user ? {
          user,
          enrollment: signup && user.email?.toLowerCase() === signup.email ? signup.info : undefined,
          original: signup && user.email?.toLowerCase() === signup.email ? signup.original : undefined,
        } : null);
      }, () => setFailed(true));
    } catch {
      setFailed(true);
    }
  }, [attempt]);

  async function register(info: Enrollment, email: string, password: string, original?: string) {
    // Only non-password fields cross the Auth -> Firestore boundary.
    draft.current = { email: email.toLowerCase(), info, original };
    try {
      await registerWithEmail(email, password);
    } catch (e) {
      draft.current = null;
      throw e;
    }
  }

  return (
      <SafeAreaView style={[s.safeArea, Platform.OS !== "web" && { direction: dir }]}
        {...(Platform.OS === "web" ? { dir } : {})}>
        <StatusBar style="dark" />
        <LanguageBar staging={usingStaging && !demo} />
        {failed ? (
          <AuthLayout>
            <FormTitle title={t("연결을 확인해 주세요")} hint={t("계정 서비스를 시작하지 못했습니다.")} />
            <Submit label={t("다시 시도")} onPress={() => { setFailed(false); setAttempt((n) => n + 1); }} />
          </AuthLayout>
        ) : session === undefined ? <Loading /> : session ? (
          <SignedIn key={session.user.uid} session={session} clearDraft={() =>
            setSession(previous => previous?.user === session.user ? { user: session.user } : previous)} />
        ) : demo ? (
          <Demo onExit={() => setDemo(false)} />
        ) : (
          <AuthConsentScreen onEnroll={register} onPreview={() => setDemo(true)} />
        )}
      </SafeAreaView>
  );
}

function Loading() {
  const { t } = useI18n();
  return (
    <View style={s.loading}>
      <ActivityIndicator color={colors.brand} />
      <Text style={s.loadingLabel} accessibilityLiveRegion="polite">{t("계정 정보를 확인하고 있어요.")}</Text>
    </View>
  );
}

function SignedIn({ session, clearDraft }: { session: Session; clearDraft: () => void }) {
  const { t } = useI18n();
  const [account, setAccount] = useState<Account | null>();
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const enrollment = useRef(session.enrollment);
  const original = useRef(session.original);

  useEffect(() => {
    let active = true;
    const task = enrollment.current ? createAccountProfile(enrollment.current) : loadAccount();
    task.then((data) => {
      if (!active) return;
      setAccount(data);
      if (data && enrollment.current) {
        enrollment.current = undefined;
        clearDraft();
      }
    })
      .catch((e) => { if (active) setFailure(accountErrorMessage(e)); });
    return () => { active = false; };
  }, [attempt]);

  if (failure) {
    return (
      <AuthLayout>
        <FormTitle title={t(enrollment.current ? "명함 저장을 마치지 못했어요" : "명함을 불러오지 못했어요")}
          hint={(enrollment.current ? t("로그인 상태입니다. 다시 가입할 필요가 없습니다.") + " " : "") + t(failure)} />
        <Submit label={t("다시 시도")} onPress={() => { setFailure(""); setAttempt((n) => n + 1); }} />
        {enrollment.current && <LinkButton label={t("다시 입력")} onPress={() => {
          enrollment.current = undefined;
          clearDraft();
          setFailure("");
          original.current = undefined;
          setAttempt(n => n + 1);
        }} />}
        <LinkButton label={t("로그아웃")} quiet onPress={() => signOutTagMe().catch((e) => setFailure(accountErrorMessage(e)))} />
      </AuthLayout>
    );
  }
  if (account === undefined) return <Loading />;
  if (!account) {
    return (
      <AuthConsentScreen existingEmail={session.user.email ?? ""} onExit={signOutTagMe}
        onEnroll={async (info, _email, _password, image) => {
          original.current = image; setAccount(undefined); enrollment.current = info; setAttempt(n => n+1);
        }} />
    );
  }
  return <AccountScreen account={account} original={original.current} onChange={setAccount} onLogout={signOutTagMe} />;
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  loading: { flex: 1, gap: 12, alignItems: "center", justifyContent: "center" },
  loadingLabel: { color: colors.textSecondary, fontSize: 15 },
});
