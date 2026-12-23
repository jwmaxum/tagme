import { useI18n } from "../i18n/Language";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Building2, Mail, MapPin, Phone, ShieldCheck } from "lucide-react-native";
import { cmuPrimitives, colors, radii, spacing } from "../theme/tokens";
import { UserCard } from "../types/domain";
import { buildVCard } from "../services/vcard";

interface BusinessCardPreviewProps {
  card: UserCard;
  maskContacts?: boolean;
  compact?: boolean;
}

export function BusinessCardPreview({
  card,
  maskContacts = false,
  compact = false,
}: BusinessCardPreviewProps) {
  const { t } = useI18n();
  const qrValue = maskContacts ? null : buildVCard(card);

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      {/* CMU Signature Carnegie Red Structural Accent Bar */}
      <View style={styles.redAccentBar} />

      <View style={styles.inner}>
        <View style={styles.topRow}>
          <View style={styles.identityCol}>
            <View style={styles.brandRow}>
              <ShieldCheck size={14} color={cmuPrimitives.goldThread} />
              <Text style={styles.brandBadge}>TAGME · {t("미리보기")}</Text>
            </View>
            <Text style={styles.name}>
              {card.name}
            </Text>
            <Text style={styles.role}>
              {[card.title, card.department].filter(Boolean).join(" · ") || t("회원")}
            </Text>
            <View style={styles.companyRow}>
              <Building2 size={14} color="#D4D4D8" />
              <Text style={styles.company}>
                {card.company}
              </Text>
            </View>
          </View>

          {qrValue && <View style={styles.qrFrame}>
            <QRCode
              value={qrValue}
              size={compact ? 96 : 120}
              quietZone={12}
              ecl="L"
              color={cmuPrimitives.charcoal}
              backgroundColor={cmuPrimitives.white}
            />
            <Text style={styles.qrCaption}>{t("연락처 QR")}</Text>
          </View>}
        </View>

        <View style={styles.divider} />

        <View style={styles.contactBlock}>
          <View style={styles.contactItem}>
            <Phone size={14} color="#A1A1AA" />
            <Text style={styles.contactText}>
              {maskContacts ? t("승인 후 공개") : card.phone}
            </Text>
          </View>
          <View style={styles.contactItem}>
            <Mail size={14} color="#A1A1AA" />
            <Text style={styles.contactText}>
              {maskContacts ? t("승인 후 공개") : card.email}
            </Text>
          </View>
        </View>

        {card.locationTag ? (
          <View style={styles.locationChip}>
            <MapPin size={13} color={cmuPrimitives.goldThread} />
            <Text style={styles.locationText}>
              {card.locationTag}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: cmuPrimitives.charcoal,
    borderRadius: radii.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#2C2C30",
    shadowColor: "#000000",
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  cardCompact: {
    borderRadius: radii.lg,
  },
  redAccentBar: {
    width: 6,
    backgroundColor: cmuPrimitives.carnegieRed,
  },
  inner: {
    flex: 1,
    padding: spacing.xl,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  identityCol: {
    flex: 1,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: spacing.sm,
  },
  brandBadge: {
    flexShrink: 1,
    color: cmuPrimitives.goldThread,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  name: {
    color: colors.textOnDark,
    fontSize: 23,
    fontWeight: "800",
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  role: {
    color: "#D4D4D8",
    fontSize: 14,
    fontWeight: "500",
    marginBottom: spacing.sm,
  },
  companyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  company: {
    color: "#F4F4F5",
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,
  },
  qrFrame: {
    backgroundColor: cmuPrimitives.white,
    padding: spacing.sm,
    borderRadius: radii.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: cmuPrimitives.steelGray,
  },
  qrCaption: {
    maxWidth: 92, textAlign: "center",
    marginTop: 4,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.15,
    color: cmuPrimitives.carnegieRed,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    marginVertical: spacing.md,
  },
  contactBlock: {
    gap: 6,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  contactText: {
    color: "#E4E4E7",
    fontSize: 14,
    lineHeight: 18,
    flexShrink: 1,
  },
  locationChip: {
    marginTop: spacing.md,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(196, 18, 48, 0.24)",
    borderColor: "rgba(253, 181, 21, 0.45)",
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  locationText: {
    maxWidth: "90%",
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
});
