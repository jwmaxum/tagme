import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { BadgeCheck, BadgeHelp, ContactRound } from "lucide-react-native";
import { useI18n } from "../i18n/Language";
import { cmuPrimitives as p } from "../theme/tokens";

export function VerifiedBadge({ verified = false, paper = false }: { verified?: boolean; paper?: boolean }) {
  const { t } = useI18n();
  // A paper record may belong to a member who opted out. Never infer account absence.
  const Icon = paper ? ContactRound : verified ? BadgeCheck : BadgeHelp;
  const label = paper ? t("회원 미연결") : verified ? "Verified" : "Unverified";
  const color = paper ? p.ironGray : verified ? p.greenThread : p.goldInk;
  const backgroundColor = paper ? p.canvasSubtle : verified ? p.greenSoft : p.goldSoft;
  return <View accessible accessibilityLabel={verified && !paper ? t("명함과 기기 전화번호 일치") : label}
    style={[s.badge, { backgroundColor }]}>
    <Icon size={16} color={color} aria-hidden />
    <Text style={[s.label, { color }]}>{label}</Text>
  </View>;
}

const s = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4,
    borderRadius: 14, paddingHorizontal: 9, paddingVertical: 3, maxWidth: "100%" },
  label: { fontSize: 14, lineHeight: 21, flexShrink: 1, fontWeight: "700" },
});
