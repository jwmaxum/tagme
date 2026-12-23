import { useI18n } from "../i18n/Language";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  Ban,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Inbox,
  Lock,
  Mail,
  MapPin,
  Network,
  Phone,
  Send,
  ShieldAlert,
  Unlock,
  Users,
  XCircle,
} from "lucide-react-native";
import { NetworkMapCanvas } from "../components/NetworkMapCanvas";
import { ProximityCompassRadar } from "../components/ProximityCompassRadar";
import { colors, radii, spacing, touchTarget } from "../theme/tokens";
import {
  CardinalDirection,
  ContactRequestItem,
  DirectionalRadarSummary,
  FirstDegreeNode,
  SecondDegreeNode,
} from "../types/domain";

interface NetworkMapScreenProps {
  myName: string;
  myLocationLabel: string;
  firstDegree: FirstDegreeNode[];
  secondDegree: SecondDegreeNode[];
  radar: DirectionalRadarSummary;
  creditBalance: number;
  requestCreditCost: number;
  contactRequests: ContactRequestItem[];
  onRequestSecondDegreeContact: (target: SecondDegreeNode) => {
    ok: boolean;
    message: string;
  };
  onRespondToContactRequest: (
    requestId: string,
    decision: "APPROVE" | "REJECT"
  ) => { ok: boolean; message: string };
  onBlockUser: (uid: string, displayName: string) => void;
  onNavigateToCredits: () => void;
}

type ViewMode = "RADAR" | "GRAPH" | "INBOX";

export function NetworkMapScreen({
  myName,
  myLocationLabel,
  firstDegree,
  secondDegree,
  radar,
  creditBalance,
  requestCreditCost,
  contactRequests,
  onRequestSecondDegreeContact,
  onRespondToContactRequest,
  onBlockUser,
  onNavigateToCredits,
}: NetworkMapScreenProps) {
  const { t, locale } = useI18n();
  const [viewMode, setViewMode] = useState<ViewMode>("RADAR");
  const [selectedDirection, setSelectedDirection] =
    useState<CardinalDirection>("N");
  const [selectedUid, setSelectedUid] = useState<string | null>(
    secondDegree[0]?.uid ?? firstDegree[0]?.uid ?? null
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  React.useEffect(() => setFeedback(null), [locale]);

  const selectedFirst = useMemo(
    () => firstDegree.find((n) => n.uid === selectedUid) ?? null,
    [firstDegree, selectedUid]
  );
  const selectedSecond = useMemo(
    () => secondDegree.find((n) => n.uid === selectedUid) ?? null,
    [secondDegree, selectedUid]
  );

  const sentRequestForSelected = useMemo(() => {
    if (!selectedSecond) return null;
    return (
      contactRequests.find(
        (r) => r.direction === "SENT" && r.targetUid === selectedSecond.uid
      ) ?? null
    );
  }, [contactRequests, selectedSecond]);

  const pendingInboxCount = useMemo(
    () =>
      contactRequests.filter(
        (r) => r.direction === "RECEIVED" && r.status === "PENDING"
      ).length,
    [contactRequests]
  );

  const handleSendRequest = (target: SecondDegreeNode) => {
    const res = onRequestSecondDegreeContact(target);
    setFeedback(res.message);
  };

  const handleRespond = (requestId: string, decision: "APPROVE" | "REJECT") => {
    const res = onRespondToContactRequest(requestId, decision);
    setFeedback(res.message);
  };

  const handleBlock = (uid: string, name: string) => {
    onBlockUser(uid, name);
    setSelectedUid(null);
    setFeedback(
      t("{name} 님을 차단하고 레이더와 인맥 맵에서 제외했습니다.", { name })
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>{t("주변 인맥")}</Text>
          <Text style={styles.subheading}>
            {t("가까운 1촌과 2촌을 찾고 승인 후 연락처를 교환하세요.")}
          </Text>
        </View>
        <Pressable style={styles.creditPill} onPress={onNavigateToCredits}>
          <Coins size={15} color={colors.amber} />
          <Text style={styles.creditPillText}>
            {creditBalance.toLocaleString(locale)}P
          </Text>
        </Pressable>
      </View>

      {/* 3-way view mode switcher */}
      <View style={styles.segment}>
        <Pressable
          style={[styles.segBtn, viewMode === "RADAR" && styles.segBtnActive]}
          onPress={() => setViewMode("RADAR")}
        >
          <Compass
            size={15}
            color={viewMode === "RADAR" ? "#FFFFFF" : colors.textSecondary}
          />
          <Text
            style={[styles.segText, viewMode === "RADAR" && styles.segTextActive]}
          >
            {t("방향 레이더")}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, viewMode === "GRAPH" && styles.segBtnActive]}
          onPress={() => setViewMode("GRAPH")}
        >
          <Network
            size={15}
            color={viewMode === "GRAPH" ? "#FFFFFF" : colors.textSecondary}
          />
          <Text
            style={[styles.segText, viewMode === "GRAPH" && styles.segTextActive]}
          >
            {t("인맥 맵")}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, viewMode === "INBOX" && styles.segBtnActive]}
          onPress={() => setViewMode("INBOX")}
        >
          <Inbox
            size={15}
            color={viewMode === "INBOX" ? "#FFFFFF" : colors.textSecondary}
          />
          <Text
            style={[styles.segText, viewMode === "INBOX" && styles.segTextActive]}
          >
            {t("요청함")}{pendingInboxCount > 0 ? ` (${pendingInboxCount})` : ""}
          </Text>
        </Pressable>
      </View>

      {feedback ? (
        <View style={styles.feedbackBox}>
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      ) : null}

      {viewMode === "RADAR" ? (
        <ProximityCompassRadar
          myLocationLabel={myLocationLabel}
          radar={radar}
          selectedDirection={selectedDirection}
          onSelectDirection={(dir) => {
            setSelectedDirection(dir);
            setFeedback(null);
          }}
          selectedUid={selectedUid}
          onSelectPerson={(item) => {
            setSelectedUid(item.uid);
            setFeedback(null);
          }}
        />
      ) : null}

      {viewMode === "GRAPH" ? (
        <NetworkMapCanvas
          myName={myName}
          firstDegree={firstDegree}
          secondDegree={secondDegree}
          selectedUid={selectedUid}
          onSelectNode={(uid) => {
            setSelectedUid(uid);
            setFeedback(null);
          }}
        />
      ) : null}

      {/* Detail card for selected 1st or 2nd degree contact (visible in RADAR / GRAPH) */}
      {viewMode !== "INBOX" && selectedFirst ? (
        <View style={styles.detailCard}>
          <View style={styles.detailTop}>
            <View style={{ flex: 1 }}>
              <View
                style={[
                  styles.degreeBadge,
                  { backgroundColor: colors.emeraldSoft },
                ]}
              >
                <Text style={[styles.degreeBadgeText, { color: colors.emerald }]}>
                  {t("1촌 · 연락처 교환 완료")}
                </Text>
              </View>
              <Text style={styles.detailName}>{selectedFirst.card.name}</Text>
              <Text style={styles.detailRole}>
                {selectedFirst.card.company}
                {selectedFirst.card.title ? ` · ${selectedFirst.card.title}` : ""}
              </Text>
            </View>
            <Pressable
              style={styles.blockIconBtn}
              onPress={() =>
                handleBlock(selectedFirst.uid, selectedFirst.card.name)
              }
            >
              <Ban size={15} color={colors.rose} />
              <Text style={styles.blockBtnText}>{t("차단")}</Text>
            </Pressable>
          </View>

          <View style={styles.infoList}>
            <View style={styles.infoRow}>
              <Phone size={15} color={colors.emerald} />
              <Text style={styles.infoText}>{selectedFirst.card.phone}</Text>
            </View>
            <View style={styles.infoRow}>
              <Mail size={15} color={colors.emerald} />
              <Text style={styles.infoText}>{selectedFirst.card.email}</Text>
            </View>
            {selectedFirst.locationTag ? (
              <View style={styles.infoRow}>
                <MapPin size={15} color={colors.indigo} />
                <Text style={styles.infoText}>
                  {t("만난 장소")} · {selectedFirst.locationTag}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {viewMode !== "INBOX" && selectedSecond ? (
        <View style={styles.detailCard}>
          <View style={styles.detailTop}>
            <View style={{ flex: 1 }}>
              <View
                style={[
                  styles.degreeBadge,
                  { backgroundColor: colors.indigoSoft },
                ]}
              >
                <Text style={[styles.degreeBadgeText, { color: colors.indigo }]}>
                  {t("2촌 · 공통 {count}명", { count: selectedSecond.mutualCount })}
                </Text>
              </View>
              <Text style={styles.detailName}>{selectedSecond.name}</Text>
              <Text style={styles.detailRole}>
                {selectedSecond.company}
                {selectedSecond.title ? ` · ${selectedSecond.title}` : ""}
              </Text>
            </View>
            <Pressable
              style={styles.blockIconBtn}
              onPress={() => handleBlock(selectedSecond.uid, selectedSecond.name)}
            >
              <Ban size={15} color={colors.rose} />
              <Text style={styles.blockBtnText}>{t("차단")}</Text>
            </Pressable>
          </View>

          <View style={styles.bridgeBox}>
            <Users size={15} color={colors.indigo} />
            <Text style={styles.bridgeText}>
              {t("공통 지인")} · {selectedSecond.bridgeNames.join(", ")}
            </Text>
          </View>

          {selectedSecond.isUnlocked ? (
            <View style={styles.unlockedBox}>
              <View style={styles.unlockedHeader}>
                <Unlock size={15} color={colors.emerald} />
                <Text style={styles.unlockedTitle}>
                  {t("상호 교환됨")}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Phone size={15} color={colors.textPrimary} />
                <Text style={styles.infoText}>{selectedSecond.unlockedPhone}</Text>
              </View>
              <View style={styles.infoRow}>
                <Mail size={15} color={colors.textPrimary} />
                <Text style={styles.infoText}>{selectedSecond.unlockedEmail}</Text>
              </View>
            </View>
          ) : sentRequestForSelected?.status === "PENDING" ? (
            <View style={styles.pendingBox}>
              <View style={styles.pendingHeader}>
                <Clock size={15} color={colors.indigo} />
                <Text style={styles.pendingTitle}>
                  {t("승인 대기 · 차감 {cost}", { cost: sentRequestForSelected.creditsCharged.toLocaleString(locale) + "P" })}
                </Text>
              </View>
              <Text style={styles.lockedDesc}>
                {t("요청 즉시 차감되며 거절되거나 답변이 없어도 반환되지 않습니다.")}
              </Text>
              {/* Demo controls so user can verify Approval/Rejection mutual exchange live */}
              <View style={styles.simRow}>
                <Pressable
                  style={styles.approveBtn}
                  onPress={() =>
                    handleRespond(sentRequestForSelected.id, "APPROVE")
                  }
                >
                  <CheckCircle2 size={15} color="#FFFFFF" />
                  <Text style={styles.approveBtnText}>{t("상대 승인 체험")}</Text>
                </Pressable>
                <Pressable
                  style={styles.rejectBtn}
                  onPress={() =>
                    handleRespond(sentRequestForSelected.id, "REJECT")
                  }
                >
                  <XCircle size={15} color={colors.rose} />
                  <Text style={styles.rejectBtnText}>{t("상대 거절 체험")}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.lockedBox}>
              <View style={styles.lockedHeader}>
                <Lock size={15} color={colors.amber} />
                <Text style={styles.lockedTitle}>
                  {t("상대방이 승인해야 연락처를 볼 수 있습니다.")}
                </Text>
              </View>
              <Text style={styles.lockedDesc}>
                {t("요청당 비용")}{" "}
                <Text style={{ fontWeight: "800", color: colors.navy }}>
                  {requestCreditCost.toLocaleString(locale)}P
                </Text>{" "}
                · {t("요청 즉시 차감되며 거절되거나 답변이 없어도 반환되지 않습니다.")}
              </Text>
              {selectedSecond.allowSecondDegreeUnlock ? (
                <Pressable
                  style={styles.unlockBtn}
                  onPress={() => handleSendRequest(selectedSecond)}
                >
                  <Send size={15} color="#FFFFFF" />
                  <Text style={styles.unlockBtnText}>
                    {t("교환 요청 · {cost}", { cost: requestCreditCost.toLocaleString(locale) + "P" })}
                  </Text>
                </Pressable>
              ) : (
                <View style={styles.disabledNotice}>
                  <ShieldAlert size={15} color={colors.textMuted} />
                  <Text style={styles.disabledNoticeText}>
                    {t("상대방이 2촌 연락처 요청을 받지 않습니다.")}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      ) : null}

      {/* Request / Approval Inbox */}
      {viewMode === "INBOX" ? (
        <View style={styles.inboxWrap}>
          <Text style={styles.sectionTitle}>{t("받은 연락처 교환 요청")}</Text>
          {contactRequests.filter((r) => r.direction === "RECEIVED").length ===
          0 ? (
            <Text style={styles.emptyText}>{t("받은 요청이 없습니다.")}</Text>
          ) : (
            contactRequests
              .filter((r) => r.direction === "RECEIVED")
              .map((req) => (
                <View key={req.id} style={styles.requestCard}>
                  <View style={styles.requestTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.requestName}>
                        {req.requesterName} · {req.requesterCompany}
                      </Text>
                      <Text style={styles.requestMeta}>
                        {t("공통 지인")} · {req.bridgeNames.join(", ")}
                      </Text>
                    </View>
                    <StatusPill status={req.status} />
                  </View>
                  {req.message ? (
                    <Text style={styles.requestMsg}>“{req.message}”</Text>
                  ) : null}
                  {req.status === "PENDING" ? (
                    <View style={styles.simRow}>
                      <Pressable
                        style={styles.approveBtn}
                        onPress={() => handleRespond(req.id, "APPROVE")}
                      >
                        <CheckCircle2 size={15} color="#FFFFFF" />
                        <Text style={styles.approveBtnText}>
                          {t("승인하고 연락처 교환")}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={styles.rejectBtn}
                        onPress={() => handleRespond(req.id, "REJECT")}
                      >
                        <XCircle size={15} color={colors.rose} />
                        <Text style={styles.rejectBtnText}>{t("거절")}</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ))
          )}

          <Text style={[styles.sectionTitle, { marginTop: spacing.md }]}>
            {t("보낸 요청")}
          </Text>
          {contactRequests.filter((r) => r.direction === "SENT").length === 0 ? (
            <Text style={styles.emptyText}>{t("보낸 요청이 없습니다.")}</Text>
          ) : (
            contactRequests
              .filter((r) => r.direction === "SENT")
              .map((req) => (
                <View key={req.id} style={styles.requestCard}>
                  <View style={styles.requestTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.requestName}>
                        {req.targetName} · {req.targetCompany}
                      </Text>
                      <Text style={styles.requestMeta}>
                        {t("공통 지인")} · {req.bridgeNames.join(", ")} · {req.creditsCharged.toLocaleString(locale)}P
                      </Text>
                    </View>
                    <StatusPill status={req.status} />
                  </View>
                </View>
              ))
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

function StatusPill({ status }: { status: ContactRequestItem["status"] }) {
  const { t } = useI18n();
  const map = {
    PENDING: { bg: colors.amberSoft, fg: colors.amber, label: t("승인 대기") },
    APPROVED: { bg: colors.emeraldSoft, fg: colors.emerald, label: t("상호 교환됨") },
    REJECTED: { bg: colors.roseSoft, fg: colors.rose, label: t("거절됨") },
  }[status];
  return (
    <View style={[styles.pill, { backgroundColor: map.bg }]}>
      <Text style={[styles.pillText, { color: map.fg }]}>{map.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 36 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  heading: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  subheading: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    marginTop: 2,
  },
  creditPill: {
    minHeight: 48,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  creditPillText: { fontSize: 14, fontWeight: "800", color: colors.amber },
  segment: {
    flexDirection: "row",
    backgroundColor: colors.bgSubtle,
    borderRadius: radii.md,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    paddingVertical: 9,
    flex: 1,
    minHeight: touchTarget.minSize,
    borderRadius: radii.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  segBtnActive: { backgroundColor: colors.navy },
  segText: { flexShrink: 1, textAlign: "center", fontSize: 12, fontWeight: "700", color: colors.textSecondary },
  segTextActive: { color: "#FFFFFF" },
  feedbackBox: {
    backgroundColor: colors.brandSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.brandBorder,
  },
  feedbackText: { fontSize: 14, fontWeight: "600", color: colors.indigo },
  detailCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  detailTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  degreeBadge: {
    alignSelf: "flex-start",
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 6,
  },
  degreeBadgeText: { flexShrink: 1, fontSize: 11, fontWeight: "700" },
  detailName: { fontSize: 19, fontWeight: "800", color: colors.textPrimary },
  detailRole: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  blockIconBtn: {
    minHeight: 48,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: colors.roseBorder,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  blockBtnText: { fontSize: 12, fontWeight: "700", color: colors.rose },
  infoList: { gap: 8 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoText: { flexShrink: 1, fontSize: 14, color: colors.textPrimary, fontWeight: "500" },
  bridgeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.indigoSoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  bridgeText: { fontSize: 14, fontWeight: "600", color: colors.indigo, flex: 1 },
  unlockedBox: {
    backgroundColor: colors.emeraldSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
  },
  unlockedHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  unlockedTitle: { flexShrink: 1, fontSize: 14, fontWeight: "700", color: colors.emerald },
  pendingBox: {
    backgroundColor: colors.blueSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.blueBorder,
  },
  pendingHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  pendingTitle: { fontSize: 14, fontWeight: "700", color: colors.blueThread, flex: 1 },
  lockedBox: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lockedHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  lockedTitle: { fontSize: 14, fontWeight: "700", color: colors.amber, flex: 1 },
  lockedDesc: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  unlockBtn: {
    paddingVertical: 9,
    minHeight: touchTarget.minSize,
    borderRadius: radii.md,
    backgroundColor: colors.indigo,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: spacing.md,
    marginTop: 4,
  },
  unlockBtnText: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  simRow: {
    flexWrap: "wrap",
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: 4,
  },
  approveBtn: {
    paddingVertical: 9,
    flexGrow: 1, flexBasis: 124,
    minHeight: touchTarget.minSize,
    borderRadius: radii.md,
    backgroundColor: colors.emerald,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  approveBtnText: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  rejectBtn: {
    paddingVertical: 9,
    flexGrow: 1, flexBasis: 124,
    minHeight: touchTarget.minSize,
    borderRadius: radii.md,
    backgroundColor: colors.roseSoft,
    borderWidth: 1,
    borderColor: colors.roseBorder,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: spacing.md,
  },
  rejectBtnText: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700", color: colors.rose },
  disabledNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
  },
  disabledNoticeText: { flexShrink: 1, textAlign: "center", fontSize: 12, color: colors.textMuted },
  inboxWrap: { gap: spacing.sm },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  emptyText: { fontSize: 14, color: colors.textMuted },
  requestCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  requestTop: {
    flexWrap: "wrap",
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  requestName: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  requestMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  requestMsg: {
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.bgSubtle,
    padding: spacing.sm,
    borderRadius: radii.sm,
  },
  pill: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5 },
  pillText: { fontSize: 11, fontWeight: "700" },
});
