import { useI18n } from "../i18n/Language";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Coins } from "lucide-react-native";
import { cmuPrimitives, colors, layout, radii, spacing, touchTarget } from "../theme/tokens";

export type NavTabKey = "MY_CARD" | "SCAN" | "NETWORK" | "SETTINGS";

interface CmuBrandHeaderProps {
  activeTab: NavTabKey;
  onSelectTab: (tab: NavTabKey) => void;
  creditBalance: number;
  isDesktop: boolean;
  pendingInboxCount: number;
}

const NAV_ITEMS: Array<{ key: NavTabKey; label: string }> = [
  { key: "MY_CARD", label: "내 명함" },
  { key: "SCAN", label: "인식·QR" },
  { key: "NETWORK", label: "주변·인맥" },
  { key: "SETTINGS", label: "포인트·관리" },
];

export function CmuBrandHeader({
  activeTab,
  onSelectTab,
  creditBalance,
  isDesktop,
  pendingInboxCount,
}: CmuBrandHeaderProps) {
  const { t, locale } = useI18n();
  return (
    <View style={styles.outer}>
      {/* Signature Carnegie Mellon Tartan Accent Stripe */}
      <View style={styles.tartanBar}>
        <View style={[styles.tartanSeg, { flex: 55, backgroundColor: cmuPrimitives.carnegieRed }]} />
        <View style={[styles.tartanSeg, { flex: 18, backgroundColor: cmuPrimitives.blueThread }]} />
        <View style={[styles.tartanSeg, { flex: 15, backgroundColor: cmuPrimitives.greenThreadBright }]} />
        <View style={[styles.tartanSeg, { flex: 12, backgroundColor: cmuPrimitives.goldThread }]} />
      </View>

      <View style={styles.mastheadWrap}>
        <View style={styles.mastheadInner}>
          {/* Brand Wordmark */}
          <Pressable
            style={styles.brandGroup}
            onPress={() => onSelectTab("MY_CARD")}
            accessibilityRole="button"
            accessibilityLabel={t("TagMe 홈")}
          >
            <View style={styles.monogramBox}>
              <Text style={styles.monogramText}>TM</Text>
            </View>
            <View>
              <Text style={styles.wordmark}>TagMe</Text>
              <Text style={styles.tagline}>{t("위치 기반 QR 인맥")}</Text>
            </View>
          </Pressable>

          {/* Desktop Horizontal Navigation (cmu.edu editorial underline style) */}
          {isDesktop ? (
            <View style={styles.desktopNav}>
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.key;
                return (
                  <Pressable
                    key={item.key}
                    style={[
                      styles.desktopNavItem,
                      active && styles.desktopNavItemActive,
                    ]}
                    onPress={() => onSelectTab(item.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.desktopNavText,
                        active && styles.desktopNavTextActive,
                      ]}
                    >
                      {t(item.label)}
                    </Text>
                    {item.key === "NETWORK" && pendingInboxCount > 0 ? (
                      <View style={styles.countDot}>
                        <Text style={styles.countDotText}>{pendingInboxCount}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {/* Credit Wallet Quick Pill */}
          <Pressable
            style={styles.creditPill}
            onPress={() => onSelectTab("SETTINGS")}
            accessibilityRole="button"
            accessibilityLabel={t("보유 포인트 확인")}
          >
            <Coins size={14} color={colors.amber} />
            <Text style={styles.creditText}>
              {creditBalance.toLocaleString(locale)}P
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tartanBar: {
    flexDirection: "row",
    height: 4,
    width: "100%",
  },
  tartanSeg: {
    height: "100%",
  },
  mastheadWrap: {
    width: "100%",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
  mastheadInner: {
    flexWrap: "wrap",
    width: "100%",
    maxWidth: layout.maxContentWidth,
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  brandGroup: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: touchTarget.minSize,
  },
  monogramBox: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: cmuPrimitives.carnegieRed,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  wordmark: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  tagline: {
    maxWidth: 122,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: colors.textMuted,
    marginTop: -1,
  },
  desktopNav: {
    flexWrap: "wrap",
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.sm,
    minHeight: 60,
  },
  desktopNavItem: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  desktopNavItemActive: {
    borderBottomColor: cmuPrimitives.carnegieRed,
  },
  desktopNavText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  desktopNavTextActive: {
    color: cmuPrimitives.carnegieRed,
    fontWeight: "800",
  },
  countDot: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: cmuPrimitives.carnegieRed,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  countDotText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },
  creditPill: {
    minHeight: 48,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  creditText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.amber,
  },
});
