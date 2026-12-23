import { useI18n } from "../i18n/Language";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MapPin, Share2 } from "lucide-react-native";
import { BusinessCardPreview } from "../components/BusinessCardPreview";
import { colors, radii, spacing, touchTarget } from "../theme/tokens";
import { UserCard } from "../types/domain";
import { buildVCard30 } from "../services/qrPayloadService";

interface MyCardScreenProps {
  myCard: UserCard;
  onUpdateMyCard: (updated: UserCard) => void;
}

const QUICK_LOCATIONS = [
  "서울 코엑스 · 스타트업 페어",
  "강남역 · 테크 밋업",
  "판교 테크노밸리",
  "여의도 IFC · IR 데이",
];

export function MyCardScreen({ myCard, onUpdateMyCard }: MyCardScreenProps) {
  const { t, locale } = useI18n();
  const [locationInput, setLocationInput] = useState(myCard.locationTag ?? "");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  React.useEffect(() => setStatusMessage(null), [locale]);

  const handleApplyLocation = (label: string) => {
    const trimmed = label.trim();
    setLocationInput(trimmed);
    onUpdateMyCard({
      ...myCard,
      locationTag: trimmed || undefined,
      updatedAtIso: new Date().toISOString(),
    });
    setStatusMessage(trimmed ? t("명함의 위치 태그를 {place}로 변경했습니다.", { place: trimmed }) : t("명함의 위치 태그를 지웠습니다."));
  };

  const handleShareCard = async () => {
    const vcard = buildVCard30(myCard);
    try {
      await Share.share({
        title: `${myCard.name} | ${t("TagMe QR 명함")}`,
        message: vcard,
      });
    } catch {
      setStatusMessage(t("내 명함을 공유할 수 없습니다."));
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>{t("내 QR 명함")}</Text>
      <Text style={styles.subheading}>
        {t("스마트폰 기본 카메라로 찍으면 연락처에 추가할 수 있습니다.")}
      </Text>

      <BusinessCardPreview card={myCard} />

      <View style={styles.actionRow}>
        <Pressable style={styles.primaryBtn} onPress={handleShareCard}>
          <Share2 size={16} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>{t("명함 · vCard 공유")}</Text>
        </Pressable>
      </View>

      {statusMessage ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{statusMessage}</Text>
        </View>
      ) : null}

      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <MapPin size={18} color={colors.indigo} />
          <Text style={styles.panelTitle}>{t("만난 장소 설정")}</Text>
        </View>
        <Text style={styles.panelDesc}>
          {t("행사나 미팅 장소를 명함 QR에 추가할 수 있습니다.")}
        </Text>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={locationInput}
            onChangeText={setLocationInput}
            accessibilityLabel={t("만난 장소")}
            placeholder={t("행사 또는 장소")}
            placeholderTextColor={colors.textMuted}
          />
          <Pressable
            style={styles.applyBtn}
            onPress={() => handleApplyLocation(locationInput)}
          >
            <Text style={styles.applyBtnText}>{t("적용")}</Text>
          </Pressable>
        </View>

        <View style={styles.chipWrap}>
          {QUICK_LOCATIONS.map((loc) => (
            <Pressable
              key={loc}
              style={[
                styles.chip,
                myCard.locationTag === loc && styles.chipActive,
              ]}
              onPress={() => handleApplyLocation(loc)}
            >
              <Text
                style={[
                  styles.chipText,
                  myCard.locationTag === loc && styles.chipTextActive,
                ]}
              >
                {loc}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 32 },
  heading: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  subheading: { fontSize: 14, lineHeight: 21, color: colors.textSecondary, marginTop: -8 },
  actionRow: { flexDirection: "row", gap: spacing.sm },
  secondaryBtn: {
    flex: 1,
    minHeight: touchTarget.minSize,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.indigo,
    backgroundColor: colors.indigoSoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: "700", color: colors.indigo },
  primaryBtn: {
    flex: 1,
    minHeight: touchTarget.minSize,
    borderRadius: radii.md,
    backgroundColor: colors.indigo,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  toast: {
    backgroundColor: colors.emeraldSoft,
    borderColor: "#A7F3D0",
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  toastText: { fontSize: 14, fontWeight: "600", color: colors.emerald },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  panelHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  panelTitle: { flexShrink: 1, fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  panelDesc: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  inputRow: { flexDirection: "row", gap: spacing.sm, marginTop: 4 },
  input: {
    minWidth: 0,
    flex: 1,
    minHeight: touchTarget.minSize,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.bg,
  },
  applyBtn: {
    minWidth: 64,
    minHeight: touchTarget.minSize,
    borderRadius: radii.md,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  applyBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: 4 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgSubtle,
  },
  chipActive: {
    borderColor: colors.indigo,
    backgroundColor: colors.indigoSoft,
  },
  chipText: { fontSize: 12, fontWeight: "600", color: colors.textSecondary },
  chipTextActive: { color: colors.indigo },
});
