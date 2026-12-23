import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Check, RefreshCw, UsersRound } from "lucide-react-native";
import { httpsCallable } from "firebase/functions";
import { useI18n } from "../i18n/Language";
import { getTagMeAuth, getTagMeFunctions } from "../services/firebase";
import {
  contactCommand, contactRequestError, readDirectory, responseStatus,
  type ContactAction, type ContactCommand, type ContactDirectory, type NetworkProfile, type NetworkTab,
} from "../services/contactNetwork";
import { colors } from "../theme/tokens";
import { PlayTopUp, useWalletRevision } from "./PlayWallet";
import { LinkButton, Notice, Submit } from "./AccountForm";

interface Props {
  cardId: string;
  ownerId: string;
  onOpenBook: () => void;
}

type Review = { profile: NetworkProfile; decision: ContactAction };
const tabs = { candidates: "2촌 찾기", incoming: "받은 요청", outgoing: "보낸 요청" };
const empty = {
  candidates: "지금 요청할 수 있는 2촌이 없습니다.",
  incoming: "받은 요청이 없습니다.",
  outgoing: "보낸 요청이 없습니다.",
};
const status = { APPROVED: "상호 교환됨", REJECTED: "거절됨", PENDING: "승인 대기" };

function Profile({ person }: { person: NetworkProfile }) {
  const { name, alternateName, company, title } = person;
  const subtitle = [company, title].filter(Boolean).join(" · ");
  return <View style={s.row}>
    <View style={s.avatar} aria-hidden><Text style={s.initial}>{Array.from(name)[0]}</Text></View>
    <View style={s.flex}>
      <Text style={s.name}>{name}</Text>
      {!!alternateName && alternateName !== name && <Text style={s.body}>{alternateName}</Text>}
      {!!subtitle && <Text style={s.body}>{subtitle}</Text>}
    </View>
  </View>;
}

function Quote({ directory }: { directory: ContactDirectory }) {
  const { t, locale } = useI18n();
  return <View style={s.quote}>
    {([["보유 포인트", directory.balance], ["요청당 비용", directory.cost]] as const).map(([key, value]) =>
      <View key={key} style={s.stat}>
        <Text style={s.body}>{t(key)}</Text>
        <Text style={s.value}>{value.toLocaleString(locale)}P</Text>
      </View>)}
  </View>;
}

function Confirmation({ review, directory, busy, cancel, submit }: {
  review: Review; directory: ContactDirectory; busy: boolean; cancel: () => void; submit: () => void;
}) {
  const { t, locale } = useI18n();
  const [agreed, setAgreed] = useState(false);
  const send = review.decision === "REQUEST";
  const reject = review.decision === "REJECT";
  const cost = directory.cost.toLocaleString(locale) + "P";
  const label = send ? (directory.cost ? t("교환 요청 · {cost}", { cost }) : t("무료로 교환 요청"))
    : t(reject ? "요청 거절" : "승인하고 연락처 교환");

  return <ScrollView contentContainerStyle={s.confirmation}>
    <Profile person={review.profile} />
    {reject ? <Text style={s.copy}>{t("거절하면 연락처를 공유하지 않습니다.")}</Text> : <>
      {send ? <>
        <Quote directory={directory} />
        <Text style={s.body}>{t("요청 즉시 500포인트가 차감됩니다. 상대방이 거절하거나 응답하지 않아도 환불되지 않습니다.")}</Text>
      </> : <Text style={s.body}>{t("받은 요청 수락은 무료입니다.")}</Text>}
      <Text style={s.copy}>{t("수락하면 서로 1촌이 되어 양쪽 명함의 전화번호, 이메일, 웹사이트, 주소를 볼 수 있습니다.")}</Text>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: agreed, disabled: busy }}
        disabled={busy} onPress={() => setAgreed(v => !v)} style={[s.consent, agreed && s.checked]}>
        <View style={[s.square, agreed && s.filled]}>{agreed && <Check aria-hidden size={17} color={colors.surface} />}</View>
        <Text style={[s.flex, s.copy]}>{t("이 회원과 서로 연락처를 공유하는 데 동의합니다.")}</Text>
      </Pressable>
    </>}
    <Submit label={label} onPress={submit} busy={busy} disabled={!reject && !agreed} />
    <LinkButton label={t("취소")} quiet disabled={busy} onPress={cancel} />
  </ScrollView>;
}

async function call(ownerId: string, command: ContactCommand) {
  const functions = getTagMeFunctions();
  if (!functions || getTagMeAuth()?.currentUser?.uid !== ownerId) throw new Error();
  const run = httpsCallable<ContactCommand, unknown>(functions, "listExchangedCards", { timeout: 30000 });
  const result = await run(command);
  if (getTagMeAuth()?.currentUser?.uid !== ownerId) throw new Error();
  return result.data;
}

export function ContactNetwork({ cardId, ownerId, onOpenBook }: Props) {
  const { t, locale } = useI18n();
  const revision = useWalletRevision();
  const [directory, setDirectory] = useState<ContactDirectory>();
  const [tab, setTab] = useState<NetworkTab>("candidates");
  const [review, setReview] = useState<Review>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const generation = useRef(0);
  const inFlight = useRef(false);
  const cost = (directory?.cost ?? 0).toLocaleString(locale) + "P";

  const refresh = useCallback(async (initial = false) => {
    const key = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const next = readDirectory(await call(ownerId, { action: "network" }));
      if (key !== generation.current) return;
      setDirectory(next);
      if (initial && next.incoming.some(entry => entry.status === "PENDING")) setTab("incoming");
    } catch (e) {
      if (key !== generation.current) return;
      setDirectory(undefined);
      setError(contactRequestError(e));
    } finally {
      if (key === generation.current) setBusy(false);
    }
  }, [ownerId]);

  useEffect(() => {
    void refresh(true);
    return () => { generation.current++; };
  }, [refresh, revision]);

  async function submit() {
    if (!review || !directory || busy || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice("");
    const key = ++generation.current;
    const { profile, decision } = review;
    try {
      const command = contactCommand(directory, profile, decision, cardId);
      const result = responseStatus(command, await call(ownerId, command));
      if (key !== generation.current) return;
      setReview(undefined);
      setDirectory(undefined);
      setTab(decision === "REQUEST" ? "outgoing" : "incoming");
      setNotice(result === "APPROVED"
        ? t("{name} 님과 연락처를 교환하고 1촌으로 연결됐습니다.", { name: profile.name })
        : result === "PENDING" && decision === "REQUEST"
          ? t("{name} 님에게 요청했습니다. {cost}가 차감됐습니다.", { name: profile.name, cost })
          : t(status[result]));
      await refresh();
    } catch (e) {
      if (key !== generation.current) return;
      // Never repeat a charge automatically after an ambiguous network response.
      setReview(undefined);
      setDirectory(undefined);
      setError(contactRequestError(e));
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  }

  if (directory && review) return <Confirmation review={review} directory={directory} busy={busy}
    cancel={() => setReview(undefined)} submit={submit} />;

  const insufficient = !!directory && directory.cost > directory.balance;
  const reset = () => { if (!busy && !inFlight.current) { setNotice(""); void refresh(); } };
  const pending = directory?.incoming.filter(entry => entry.status === "PENDING").length ?? 0;

  return <FlatList key={tab} data={directory?.[tab] ?? []} style={s.flex}
    keyExtractor={item => item.requestId ?? item.uid} contentContainerStyle={s.list}
    ListHeaderComponent={<View style={s.header}>
      <View style={[s.row, s.spread]}>
        <LinkButton label={t("나의 1촌")} disabled={busy} onPress={onOpenBook} />
        <Pressable accessibilityRole="button" accessibilityLabel={t("새로고침")} disabled={busy}
          accessibilityState={{ disabled: busy, busy }} onPress={reset} style={s.refresh}>
          {busy ? <ActivityIndicator color={colors.brand} /> : <RefreshCw aria-hidden size={19} color={colors.textSecondary} />}
        </Pressable>
      </View>
      {!!notice && <Notice>{notice}</Notice>}
      {!!error && <Notice error>{t(error)}</Notice>}
      {!!directory && <>
        <View style={s.tabs}>
          {(["candidates", "incoming", "outgoing"] as const).map(key => <Pressable key={key}
            accessibilityRole="tab" accessibilityState={{ selected: tab === key, disabled: busy }} disabled={busy}
            style={[s.tab, tab === key && s.checked]}
            onPress={() => { setNotice(""); setTab(key); }}>
            <Text style={[s.tabText, tab === key && s.selected]}>
              {t(tabs[key])}{key === "incoming" && pending ? " " + pending.toLocaleString(locale) : ""}
            </Text>
          </Pressable>)}
        </View>
        {tab === "candidates" && <>
          <Text style={s.body}>{t("공통 1촌이 있고 교환 요청을 허용한 회원만 표시합니다.")}</Text>
          <Quote directory={directory} />
          <PlayTopUp disabled={busy} />
          {insufficient && <Notice error>{t("포인트가 부족합니다. 요청 비용 {cost} · 잔액 {balance}",
            { cost, balance: directory.balance.toLocaleString(locale) + "P" })}</Notice>}
        </>}
        {(tab === "candidates" || (tab === "outgoing" && directory.outgoing.some(entry => entry.status === "PENDING"))) &&
          <Text style={s.body}>{t("상대방이 승인해야 연락처를 볼 수 있습니다.")}</Text>}
      </>}
    </View>}
    ListEmptyComponent={busy || error ? undefined : <View style={s.empty}>
      <UsersRound aria-hidden size={24} color={colors.textMuted} />
      <Text style={s.body}>{t(empty[tab])}</Text>
    </View>}
    renderItem={({ item }) => <View style={s.entry}>
      <Profile person={item} />
      {tab === "candidates" ? <LinkButton
        label={directory?.cost ? t("교환 요청 · {cost}", { cost }) : t("무료로 교환 요청")}
        disabled={busy || insufficient || directory?.cost !== 500} onPress={() => setReview({ profile: item, decision: "REQUEST" })} />
        : tab === "incoming" && item.status === "PENDING" ? <View style={[s.row, s.wrap]}>
          <LinkButton label={t("승인하고 연락처 교환")} disabled={busy} onPress={() => setReview({ profile: item, decision: "APPROVE" })} />
          <LinkButton quiet label={t("거절")} disabled={busy} onPress={() => setReview({ profile: item, decision: "REJECT" })} />
        </View>
        : item.status && <Text style={[s.badge, item.status === "APPROVED" && s.approved]}>{t(status[item.status])}</Text>}
    </View>} />;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingBottom: 40 },
  header: { gap: 14, paddingBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  wrap: { flexWrap: "wrap", justifyContent: "space-around" },
  spread: { justifyContent: "space-between" },
  refresh: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.bg,
    alignItems: "center", justifyContent: "center" },
  entry: { paddingVertical: 16, borderTopColor: colors.border, borderTopWidth: 1, gap: 12 },
  avatar: { height: 46, minWidth: 46, paddingHorizontal: 8, alignItems: "center",
    justifyContent: "center", backgroundColor: colors.brandSoft, borderRadius: 15 },
  initial: { fontWeight: "700", color: colors.brand, fontSize: 18 },
  name: { color: colors.textPrimary, fontSize: 18, lineHeight: 27, fontWeight: "700" },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, flexShrink: 1 },
  copy: { color: colors.textPrimary, fontSize: 16, lineHeight: 24 },
  quote: { flexDirection: "row", gap: 12, flexWrap: "wrap", padding: 16, borderRadius: 16, backgroundColor: colors.bg },
  stat: { flexBasis: 100, flexGrow: 1, gap: 6 },
  value: { color: colors.textPrimary, fontSize: 19, lineHeight: 27, fontWeight: "700", fontVariant: ["tabular-nums"] },
  confirmation: { gap: 20, paddingVertical: 16, paddingBottom: 44 },
  consent: { flexDirection: "row", alignItems: "center", borderWidth: 1, padding: 15, gap: 12,
    borderColor: colors.borderStrong, borderRadius: 14, minHeight: 52 },
  square: { width: 22, height: 22, borderWidth: 1, borderColor: colors.textSecondary, borderRadius: 6,
    alignItems: "center", justifyContent: "center" },
  filled: { backgroundColor: colors.brand, borderColor: colors.brand },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tab: { minHeight: 48, padding: 8, flexBasis: 84, flexGrow: 1, borderRadius: 12, justifyContent: "center",
    backgroundColor: colors.bg, borderColor: colors.border, borderWidth: 1 },
  tabText: { fontSize: 14, lineHeight: 21, textAlign: "center", fontWeight: "600", color: colors.textSecondary },
  checked: { backgroundColor: colors.brandSoft, borderColor: colors.brand },
  selected: { color: colors.brand, fontWeight: "700" },
  empty: { flexDirection: "row", padding: 16, gap: 12, borderRadius: 14, backgroundColor: colors.bg, alignItems: "center" },
  badge: { alignSelf: "flex-start", fontSize: 14, lineHeight: 21, fontWeight: "600", borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6, overflow: "hidden", backgroundColor: colors.bg, color: colors.textSecondary },
  approved: { backgroundColor: colors.emeraldSoft, color: colors.emerald },
});
