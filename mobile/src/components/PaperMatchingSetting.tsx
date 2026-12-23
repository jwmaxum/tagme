import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { sendEmailVerification } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { useI18n } from "../i18n/Language";
import { getTagMeAuth, getTagMeFunctions } from "../services/firebase";
import type { UserCard } from "../types/domain";
import { colors } from "../theme/tokens";
import { LinkButton, Notice } from "./AccountForm";

type Status = { enabled: boolean; eligible: boolean; hasPhone: boolean; sameEmail: boolean };
type Command = { action: "paperMatching"; cardId: string; enabled?: boolean };
type Operation = "load" | "refresh" | "mail" | boolean;

export function PaperMatchingSetting({ card, disabled }: { card: UserCard; disabled: boolean }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<Status>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const [sent, setSent] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    setStatus(undefined);
    setSent(false);
    void run("load");
    return () => { generation.current++; };
  }, [card.id, card.ownerId, card.phone, card.email, card.verified]);

  async function run(op: Operation) {
    const id = ++generation.current;
    setBusy(true);
    setError(false);
    try {
      const auth = getTagMeAuth();
      const user = auth?.currentUser;
      const functions = getTagMeFunctions();
      if (!functions || !user || user.uid !== card.ownerId) throw Error();
      if (op === "mail") {
        if (user.email?.toLowerCase() !== card.email?.toLowerCase()) throw Error();
        await sendEmailVerification(user);
        if (generation.current === id) setSent(true);
        return;
      }
      if (op === "refresh") {
        await user.reload();
        await user.getIdToken(true);
      }
      if (id !== generation.current || auth?.currentUser !== user) return;
      const call = httpsCallable<Command, Status>(functions, "accountCard");
      const { data } = await call({ action: "paperMatching", cardId: card.id,
        ...(typeof op === "boolean" && { enabled: op }) });
      if (id !== generation.current || auth.currentUser !== user) return;
      if (!data || !["enabled", "eligible", "hasPhone", "sameEmail"].every(k => typeof data[k as keyof Status] === "boolean")) {
        throw Error();
      }
      setStatus(data);
    } catch {
      if (generation.current === id) setError(true);
    } finally {
      if (generation.current === id) setBusy(false);
    }
  }

  const title = t("종이 명함으로 1촌 연결 허용");
  const inactive = disabled || busy;
  const needsProof = status && !status.enabled && !status.eligible;
  return <View style={s.group}>
    <View style={s.row}>
      <Text style={s.label}>{title}</Text>
      <Switch accessibilityLabel={title} hitSlop={8} disabled={inactive || !status || needsProof}
        value={status?.enabled === true} onValueChange={value => void run(value)}
        trackColor={{ true: colors.brand, false: colors.borderStrong }} />
    </View>
    <Text style={s.help}>{t("내 이메일과 전화번호를 함께 스캔한 회원이 나를 1촌으로 등록할 수 있습니다. 끄면 새 연결만 중지됩니다.")}</Text>
    {needsProof && (!status.hasPhone
      ? <Text style={s.help}>{t("국가 코드를 포함한 휴대전화 번호를 명함에 입력하세요.")}</Text>
      : !status.sameEmail
        ? <Text style={s.help}>{t("로그인 이메일이 다르면 내 명함 스캔으로 기기 번호를 확인하세요.")}</Text>
        : <>
          <Text style={s.help}>{t(sent ? "인증 메일을 보냈습니다. 링크를 연 후 다시 확인하세요." : "로그인 이메일을 인증하거나 기기 번호를 확인하세요.")}</Text>
          {!sent && <LinkButton label={t("인증 메일 보내기")} disabled={inactive} onPress={() => void run("mail")} />}
        </>)}
    {error && <Notice error>{t("자동 연결 설정을 확인하지 못했습니다.")}</Notice>}
    {(error || (needsProof && status.sameEmail && status.hasPhone)) &&
      <LinkButton quiet label={t("인증 상태 다시 확인")} disabled={inactive} onPress={() => void run("refresh")} />}
  </View>;
}

const s = StyleSheet.create({
  group: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  label: { flex: 1, fontSize: 16, lineHeight: 24, color: colors.textPrimary },
  help: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
});
