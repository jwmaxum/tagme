import { useI18n } from "../i18n/Language";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  MapPin,
  Users,
} from "lucide-react-native";
import { colors, radii, spacing, touchTarget } from "../theme/tokens";
import {
  CardinalDirection,
  DirectionalRadarSummary,
  NearbyConnectionItem,
} from "../types/domain";

interface ProximityCompassRadarProps {
  myLocationLabel: string;
  radar: DirectionalRadarSummary;
  selectedDirection: CardinalDirection;
  onSelectDirection: (dir: CardinalDirection) => void;
  onSelectPerson: (item: NearbyConnectionItem) => void;
  selectedUid: string | null;
}

const DIRECTION_META: Record<
  CardinalDirection,
  {
    short: string;
    koLabel: string;
    Icon: React.ComponentType<{ size: number; color: string }>;
  }
> = {
  N: { short: "N", koLabel: "북쪽", Icon: ArrowUp },
  S: { short: "S", koLabel: "남쪽", Icon: ArrowDown },
  E: { short: "E", koLabel: "동쪽", Icon: ArrowRight },
  W: { short: "W", koLabel: "서쪽", Icon: ArrowLeft },
};

export function ProximityCompassRadar({
  myLocationLabel,
  radar,
  selectedDirection,
  onSelectDirection,
  onSelectPerson,
  selectedUid,
}: ProximityCompassRadarProps) {
  const { t } = useI18n();
  const activeItems = radar.buckets[selectedDirection];
  const activeMeta = DIRECTION_META[selectedDirection];

  const renderDirectionNode = (dir: CardinalDirection) => {
    const meta = DIRECTION_META[dir];
    const items = radar.buckets[dir];
    const isSelected = selectedDirection === dir;
    const firstCount = items.filter((i) => i.degree === 1).length;
    const secondCount = items.filter((i) => i.degree === 2).length;
    const Icon = meta.Icon;

    return (
      <Pressable
        onPress={() => onSelectDirection(dir)}
        style={[
          styles.dirBadge,
          isSelected && styles.dirBadgeActive,
          items.length === 0 && styles.dirBadgeEmpty,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${t(meta.koLabel)} · ${t("총 {count}명", { count: items.length })}`}
      >
        <View style={styles.dirTopRow}>
          <Icon
            size={14}
            color={isSelected ? "#FFFFFF" : items.length > 0 ? colors.indigo : colors.textMuted}
          />
          <Text
            style={[
              styles.dirCode,
              isSelected && styles.dirTextActive,
            ]}
          >
            {meta.short} · {t(meta.koLabel)}
          </Text>
        </View>
        <View style={styles.dirCountRow}>
          <Users
            size={12}
            color={isSelected ? "#E0E7FF" : colors.textSecondary}
          />
          <Text
            style={[
              styles.dirCountText,
              isSelected && styles.dirTextActive,
            ]}
          >
            {items.length}
          </Text>
        </View>
        <Text
          style={[
            styles.dirSubText,
            isSelected && styles.dirSubTextActive,
          ]}
        >
          {t("1촌")} {firstCount} · {t("2촌")} {secondCount}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Compass size={18} color={colors.indigo} />
          <Text style={styles.title}>{t("주변 인맥 레이더")}</Text>
        </View>
        <Text style={styles.totalPill}>{t("총 {count}명", { count: radar.totalNearby })}</Text>
      </View>

      <View style={styles.compassBoard}>
        {/* NORTH */}
        <View style={styles.rowCenter}>{renderDirectionNode("N")}</View>

        {/* WEST — CENTER (ME) — EAST */}
        <View style={styles.middleRow}>
          {renderDirectionNode("W")}

          <View style={styles.centerPin}>
            <MapPin size={18} color="#FFFFFF" />
            <Text style={styles.centerLabel}>{t("내 위치")}</Text>
            <Text style={styles.centerSub}>
              {myLocationLabel}
            </Text>
          </View>

          {renderDirectionNode("E")}
        </View>

        {/* SOUTH */}
        <View style={styles.rowCenter}>{renderDirectionNode("S")}</View>
      </View>

      {/* Nearest-first list for selected cardinal direction */}
      <View style={styles.sectorList}>
        <View style={styles.sectorHeader}>
          <Text style={styles.sectorTitle}>
            {t(activeMeta.koLabel)} ({activeMeta.short}) · {t("총 {count}명", { count: activeItems.length })}
          </Text>
          <Text style={styles.sectorHint}>{t("가까운 거리순")}</Text>
        </View>

        {activeItems.length === 0 ? (
          <Text style={styles.emptyText}>
            {t("이 방향에 위치를 공유한 지인이 없습니다.")}
          </Text>
        ) : (
          activeItems.map((item, idx) => {
            const isSelected = selectedUid === item.uid;
            return (
              <Pressable
                key={item.uid}
                style={[
                  styles.personRow,
                  isSelected && styles.personRowSelected,
                ]}
                onPress={() => onSelectPerson(item)}
              >
                <View
                  style={[
                    styles.rankBadge,
                    {
                      backgroundColor:
                        item.degree === 1 ? colors.emeraldSoft : colors.indigoSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.rankText,
                      {
                        color:
                          item.degree === 1 ? colors.emerald : colors.indigo,
                      },
                    ]}
                  >
                    {idx + 1}
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.personTop}>
                    <Text style={styles.personName}>{item.name}</Text>
                    <View
                      style={[
                        styles.degreePill,
                        {
                          backgroundColor:
                            item.degree === 1 ? colors.emeraldSoft : colors.indigoSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.degreePillText,
                          {
                            color:
                              item.degree === 1 ? colors.emerald : colors.indigo,
                          },
                        ]}
                      >
                        {item.degree === 1
                          ? t("1촌")
                          : t("2촌 · 공통 {count}명", { count: item.mutualCount ?? 1 })}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.personSub}>
                    {item.company}
                    {item.title ? ` · ${item.title}` : ""}
                  </Text>
                  {item.locationTag ? (
                    <Text style={styles.personLoc}>
                      {item.locationTag}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.distanceCol}>
                  <Text style={styles.distanceValue}>{item.distanceLabel}</Text>
                  <Text style={styles.distanceAction}>
                    {item.isContactAvailable ? t("연락 가능") : t("요청 필요")}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  totalPill: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.indigo,
    backgroundColor: colors.indigoSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  compassBoard: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowCenter: {
    alignItems: "center",
  },
  middleRow: {
    direction: "ltr",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  dirBadge: {
    maxWidth: 110,
    flexShrink: 1,
    width: 92,
    minHeight: 68,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    paddingVertical: 8,
    gap: 2,
  },
  dirBadgeActive: {
    backgroundColor: colors.indigo,
    borderColor: colors.indigo,
  },
  dirBadgeEmpty: {
    borderColor: colors.border,
  },
  dirTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dirCode: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  dirCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  dirCountText: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.textPrimary,
  },
  dirSubText: {
    textAlign: "center",
    fontSize: 10,
    fontWeight: "600",
    color: colors.textMuted,
  },
  dirTextActive: {
    color: "#FFFFFF",
  },
  dirSubTextActive: {
    color: "#E0E7FF",
  },
  centerPin: {
    minWidth: 58,
    flex: 1,
    minHeight: 74,
    maxWidth: 116,
    borderRadius: radii.lg,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 2,
  },
  centerLabel: {
    textAlign: "center",
    fontSize: 11,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  centerSub: {
    maxWidth: "100%",
    textAlign: "center",
    fontSize: 11,
    lineHeight: 16,
    color: "#CBD5E1",
  },
  sectorList: {
    gap: spacing.sm,
  },
  sectorHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectorTitle: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  sectorHint: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textMuted,
    paddingVertical: 8,
  },
  personRow: {
    minHeight: touchTarget.minSize + 18,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  personRowSelected: {
    borderColor: colors.indigo,
    backgroundColor: colors.indigoSoft,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  rankText: {
    fontSize: 12,
    fontWeight: "800",
  },
  personTop: {
    flexWrap: "wrap",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  personName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  degreePill: {
    borderRadius: radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  degreePillText: {
    fontSize: 10,
    fontWeight: "700",
  },
  personSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  personLoc: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  distanceCol: {
    maxWidth: "34%",
    alignItems: "flex-end",
    gap: 2,
  },
  distanceValue: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.navy,
  },
  distanceAction: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.indigo,
  },
});
