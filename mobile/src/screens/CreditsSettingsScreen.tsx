import { useI18n } from "../i18n/Language";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ban, Coins, Receipt, ShieldCheck } from "lucide-react-native";
import { colors, radii, spacing, touchTarget } from "../theme/tokens";
import {
  ConsentState,
  ConsentType,
  UnlockReceipt,
  UserBlockRecord,
} from "../types/domain";

interface CreditsSettingsScreenProps {
  creditBalance: number;
  requestCreditCost: number;
  consents: ConsentState;
  blocks: UserBlockRecord[];
  unlockReceipts: UnlockReceipt[];
  packPoints: number;
  onAddDemoPoints: () => void;
  onToggleConsent: (type: ConsentType) => void;
  onUnblockUser: (blockedUid: string) => void;
}

export function CreditsSettingsScreen({
  creditBalance,
  requestCreditCost,
  consents,
  blocks,
  unlockReceipts,
  packPoints,
  onAddDemoPoints,
  onToggleConsent,
  onUnblockUser,
}: CreditsSettingsScreenProps) {
  const { t, locale } = useI18n();
  const [notice, setNotice] = useState<string | null>(null);
  React.useEffect(() => setNotice(null), [locale]);
  const handleBuy = () => {
    onAddDemoPoints();
    setNotice(t("체험용 {count}P를 추가했습니다. 실제 결제는 없습니다.", { count: packPoints.toLocaleString(locale) }));
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>{t("포인트 및 설정")}</Text>

      {/* Credit Wallet */}
      <View style={styles.walletCard}>
        <View style={styles.walletRow}>
          <Coins size={22} color="#FBBF24" />
          <Text style={styles.walletLabel}>{t("체험용 포인트")}</Text>
        </View>
        <Text style={styles.walletBalance}>
          {creditBalance.toLocaleString(locale)}P
        </Text>
        <Text style={styles.walletSub}>
          {t("2촌 요청 비용")} · {requestCreditCost.toLocaleString(locale)}P
        </Text>
      </View>

      {notice ? (
        <View style={styles.noticeBox}>
          <Text accessibilityLiveRegion="polite" style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{t("포인트 충전 체험 · 실제 결제 없음")}</Text>
        <Text style={styles.panelDesc}>
          {t("요청 즉시 차감되며 거절되거나 답변이 없어도 반환되지 않습니다.")}
        </Text>
        <Pressable accessibilityRole="button" style={styles.packRow} onPress={handleBuy}>
          <View style={{ flex: 1 }}>
            <Text style={styles.packTitle}>{packPoints.toLocaleString(locale)}P</Text>
            <Text style={styles.packSub}>₩10,000</Text>
          </View>
          <View style={styles.priceBtn}>
            <Text style={styles.priceBtnText}>{t("충전 체험")}</Text>
          </View>
        </Pressable>
      </View>

      {/* Approved Mutual Exchange History */}
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Receipt size={17} color={colors.indigo} />
          <Text style={styles.panelTitle}>
            {t("승인된 연락처 교환 내역")} ({unlockReceipts.length})
          </Text>
        </View>
        {unlockReceipts.length === 0 ? (
          <Text style={styles.emptyText}>{t("승인된 교환 내역이 없습니다.")}</Text>
        ) : (
          unlockReceipts.map((r) => (
            <View key={r.id} style={styles.receiptRow}>
              <Text style={styles.receiptName}>
                {r.targetName} · {r.targetCompany} ({r.creditsSpent.toLocaleString(locale)}P)
              </Text>
              <Text style={styles.receiptContact}>
                {r.phone} / {r.email}
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Privacy & Consent */}
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <ShieldCheck size={17} color={colors.emerald} />
          <Text style={styles.panelTitle}>{t("공개 및 동의 관리")}</Text>
        </View>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>{t("2촌 연락처 교환 요청 허용")}</Text>
            <Text style={styles.toggleDesc}>
              {t("끄면 공통 지인이 있어도 요청을 받지 않습니다.")}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t("2촌 연락처 교환 요청 허용")}
            value={consents.SECOND_DEGREE_CONTACT_UNLOCK}
            onValueChange={() => onToggleConsent("SECOND_DEGREE_CONTACT_UNLOCK")}
            trackColor={{ false: colors.borderStrong, true: colors.indigo }}
          />
        </View>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>{t("주변 레이더에서 위치 사용")}</Text>
            <Text style={styles.toggleDesc}>
              {t("위치 정보로 가까운 1촌과 2촌을 방향별로 표시합니다.")}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t("주변 레이더에서 위치 사용")}
            value={consents.LOCATION_TAGGING}
            onValueChange={() => onToggleConsent("LOCATION_TAGGING")}
            trackColor={{ false: colors.borderStrong, true: colors.indigo }}
          />
        </View>
      </View>

      {/* Blocked Users */}
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Ban size={17} color={colors.rose} />
          <Text style={styles.panelTitle}>{t("차단한 사용자")} ({blocks.length})</Text>
        </View>
        {blocks.length === 0 ? (
          <Text style={styles.emptyText}>{t("차단한 사용자가 없습니다.")}</Text>
        ) : (
          blocks.map((b) => (
            <View key={b.blockedUid} style={styles.blockRow}>
              <Text style={styles.blockName}>{b.blockedName ?? b.blockedUid}</Text>
              <Pressable
                style={styles.unblockBtn}
                onPress={() => onUnblockUser(b.blockedUid)}
              >
                <Text style={styles.unblockText}>{t("차단 해제")}</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 36 },
  heading: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  walletCard: {
    backgroundColor: colors.navy,
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: 6,
  },
  walletRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  walletLabel: { flexShrink: 1, color: "#CBD5E1", fontSize: 14, fontWeight: "600" },
  walletBalance: { color: "#FFFFFF", fontSize: 28, fontWeight: "800" },
  walletSub: { color: "#CBD5E1", fontSize: 14, lineHeight: 21 },
  noticeBox: {
    backgroundColor: colors.emeraldSoft,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  noticeText: { color: colors.emerald, fontSize: 14, fontWeight: "600" },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  panelHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  panelTitle: { flexShrink: 1, fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  panelDesc: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  packRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  packTitle: { flexShrink: 1, fontSize: 18, fontWeight: "700", color: colors.textPrimary },
  packSub: { fontSize: 15, color: colors.textSecondary, marginTop: 2 },
  priceBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.indigo,
    alignItems: "center",
    justifyContent: "center",
  },
  priceBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  emptyText: { fontSize: 14, color: colors.textMuted },
  receiptRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  receiptName: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  receiptContact: { writingDirection: "ltr", fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: touchTarget.minSize,
  },
  toggleTitle: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  toggleDesc: { fontSize: 14, lineHeight: 21, color: colors.textSecondary, marginTop: 2 },
  blockRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: touchTarget.minSize,
  },
  blockName: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: colors.textPrimary },
  unblockBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  unblockText: { fontSize: 12, fontWeight: "700", color: colors.textSecondary },
});
