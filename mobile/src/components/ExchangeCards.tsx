import React, { useState } from "react";
import { ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ChevronDown, ChevronLeft, ChevronRight, ContactRound, RefreshCw, Search } from "lucide-react-native";
import { useI18n } from "../i18n/Language";
import { Notice } from "./AccountForm";
import { VerifiedBadge } from "./VerifiedBadge";
import { ExchangeDeviceContact } from "./ExchangeDeviceContact";
import { orderedCards, type CardOrder, type ExchangedCard } from "../services/exchange";
import { colors } from "../theme/tokens";

interface Props {
  cards: ExchangedCard[];
  loading: boolean;
  error: string;
  reload: () => void;
}

function CardRow({ card }: { card: ExchangedCard }) {
  const { t, locale, rtl } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronDown : rtl ? ChevronLeft : ChevronRight;
  const workplace = [card.company, card.department, card.title].filter(Boolean).join(" · ");
  const alternate = card.alternateName?.trim();
  return (
    <View style={s.entry}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
        onPress={() => setExpanded(v => !v)} style={({ pressed }) => [s.row, s.contact, pressed && s.pressed]}>
        <View style={s.avatar} aria-hidden>
          <Text style={s.initial}>{Array.from(card.name)[0]}</Text>
        </View>
        <View style={s.summary}>
          <View style={[s.row, s.wrap]}>
            <Text style={s.name}>{card.name}</Text>
            <VerifiedBadge verified={card.verified} paper={card.source === "paper"} />
          </View>
          {!!alternate && alternate !== card.name && <Text style={s.alternate}>{alternate}</Text>}
          {!!workplace && <Text style={s.secondary}>{workplace}</Text>}
        </View>
        <Chevron aria-hidden size={20} color={colors.textMuted} />
      </Pressable>
      {expanded && (
        <View style={s.details}>
          <Text style={s.secondary}>{t("추가일 {date}", { date: new Date(card.addedAtMs).toLocaleDateString(locale) })}</Text>
          {([
            ["전화번호", card.phone], ["이메일", card.email], ["웹사이트", card.website], ["주소", card.address],
          ] as const).map(([label, value]) => value ? (
            <View key={label}>
              <Text style={s.secondary}>{t(label)}</Text>
              <Text selectable {...(Platform.OS === "web" && label !== "주소" ? { dir: "ltr" } : {})}
                style={[s.value, rtl && label !== "주소" && s.contactValue]}>{value}</Text>
            </View>
          ) : null)}
          <ExchangeDeviceContact card={card} />
        </View>
      )}
    </View>
  );
}

function Refresh({ reload, loading }: Pick<Props, "reload" | "loading">) {
  const { t } = useI18n();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t("받은 명함 새로고침")}
      accessibilityState={{ disabled: loading, busy: loading }} disabled={loading}
      onPress={reload} style={({ pressed }) => [s.refresh, pressed && s.pressed]}>
      {loading ? <ActivityIndicator color={colors.brand} /> : <RefreshCw size={20} color={colors.textSecondary} />}
    </Pressable>
  );
}

function Empty({ loading, searching }: { loading: boolean; searching?: boolean }) {
  const { t } = useI18n();
  return (
    <View style={s.empty}>
      <ContactRound color={colors.textMuted} size={26} aria-hidden />
      <Text style={s.secondary} accessibilityLiveRegion="polite">
        {t(loading ? "명함을 불러오는 중입니다." : searching ? "일치하는 명함이 없습니다." : "QR을 스캔하거나 종이 명함을 촬영해 1촌을 추가하세요.")}
      </Text>
    </View>
  );
}

export function ExchangePreview({ cards, loading, error, reload, onOpen }: Props & { onOpen: () => void }) {
  const { t, locale } = useI18n();
  return (
    <View style={s.group}>
      <View style={[s.row, s.wrap]}>
        <Text accessibilityRole="header" style={s.heading}>{t("나의 1촌")} <Text style={s.count}>{cards.length.toLocaleString(locale)}</Text></Text>
        <Refresh reload={reload} loading={loading} />
        <Pressable accessibilityRole="button" accessibilityLabel={t("받은 명함 전체 보기")}
          onPress={onOpen} style={({ pressed }) => [s.more, pressed && s.pressed]}>
          <Text style={s.link}>{t("전체 보기")}</Text>
        </Pressable>
      </View>
      {!!error && <Notice error>{t(error)}</Notice>}
      {!error && !cards.length && <Empty loading={loading} />}
      {cards.length > 0 && <Text style={s.secondary}>{t("최근 추가순")}</Text>}
      {cards.slice(0, 3).map(card => <CardRow key={card.pairId} card={card} />)}
    </View>
  );
}

export function ExchangeCards({ cards, loading, error, reload }: Props) {
  const { t, locale, rtl } = useI18n();
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<CardOrder>("recent");
  const [focus, setFocus] = useState(false);
  const visible = orderedCards(cards, order, search, locale);
  return (
    <View style={s.full}>
      <FlatList data={visible} keyExtractor={card => card.pairId}
        keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}
        renderItem={({ item }) => <CardRow card={item} />}
        ListHeaderComponent={<View style={s.tools}>
          <View style={[s.row, s.search, focus && s.focus]}>
            <Search size={19} color={colors.textMuted} aria-hidden />
            <TextInput accessibilityLabel={t("받은 명함 검색")} value={search} onChangeText={setSearch}
              placeholder={t("이름, 소속 또는 직책 검색")} returnKeyType="search" autoCorrect={false}
              placeholderTextColor={colors.textMuted} maxLength={160}
              onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={[s.input, rtl && s.rtlInput]} />
          </View>
          <View style={[s.row, s.wrap]}>
            {(["recent", "name"] as const).map(key => (
              <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: order === key }}
                onPress={() => setOrder(key)}
                style={({ pressed }) => [s.order, order === key && s.selected, pressed && s.pressed]}>
                <Text style={[s.orderText, order === key && s.link]}>{t(key === "recent" ? "최근 추가순" : "이름순")}</Text>
              </Pressable>
            ))}
            <Refresh reload={reload} loading={loading} />
          </View>
          {!!error && <Notice error>{t(error)}</Notice>}
        </View>}
        ListEmptyComponent={error ? undefined : <Empty loading={loading} searching={!!search.trim()} />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  full: { flex: 1 },
  content: { paddingBottom: 36 },
  group: { gap: 8, marginTop: 8 },
  tools: { gap: 12, paddingBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  wrap: { flexWrap: "wrap" },
  heading: { flexGrow: 1, flexBasis: 128, fontSize: 19, color: colors.textPrimary, fontWeight: "700" },
  count: { color: colors.brand },
  refresh: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  more: { minHeight: 48, minWidth: 48, justifyContent: "center", paddingHorizontal: 4 },
  link: { color: colors.brand, fontSize: 15, lineHeight: 22, fontWeight: "700" },
  pressed: { opacity: 0.6 },
  entry: { borderBottomWidth: 1, borderBottomColor: colors.border },
  contact: { gap: 12, paddingVertical: 16 },
  avatar: { minWidth: 44, minHeight: 44, borderRadius: 14, backgroundColor: colors.brandSoft,
    alignItems: "center", justifyContent: "center", padding: 6 },
  initial: { fontWeight: "700", color: colors.brand, fontSize: 18 },
  summary: { flex: 1, gap: 3 },
  name: { flexShrink: 1, color: colors.textPrimary, fontSize: 17, fontWeight: "700", lineHeight: 24 },
  alternate: { color: colors.textPrimary, fontSize: 15, lineHeight: 22 },
  secondary: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, flexShrink: 1 },
  details: { gap: 12, padding: 16, borderRadius: 12, backgroundColor: colors.bg, marginBottom: 16 },
  value: { color: colors.textPrimary, fontSize: 16, lineHeight: 24 },
  contactValue: { writingDirection: "ltr", textAlign: "right" },
  rtlInput: { textAlign: "right", writingDirection: "rtl" },
  empty: { flexDirection: "row", gap: 12, alignItems: "center", borderRadius: 14, backgroundColor: colors.bg, padding: 16 },
  search: { paddingHorizontal: 14, borderWidth: 1, borderRadius: 14, borderColor: colors.borderStrong },
  focus: { borderColor: colors.brand },
  input: { flex: 1, paddingVertical: 12, minHeight: 50, fontSize: 16, color: colors.textPrimary },
  order: { flexGrow: 1, flexBasis: 96, padding: 10, minHeight: 48, borderRadius: 12, backgroundColor: colors.bg,
    alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  selected: { backgroundColor: colors.brandSoft, borderColor: colors.brand },
  orderText: { textAlign: "center", fontWeight: "600", fontSize: 15, lineHeight: 22, color: colors.textSecondary },
});
