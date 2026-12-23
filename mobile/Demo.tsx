import { useI18n } from "./src/i18n/Language";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinkButton } from "./src/components/AccountForm";
import { CreditCard, Network, QrCode, Settings } from "lucide-react-native";
import { colors, layout, spacing, touchTarget } from "./src/theme/tokens";
import { CmuBrandHeader, NavTabKey } from "./src/components/CmuBrandHeader";
import {
  CardExchangeEdge,
  ConsentState,
  ConsentType,
  ContactRequestItem,
  SecondDegreeNode,
  UnlockReceipt,
  UserBlockRecord,
  UserCard,
  UserDirectoryEntry,
} from "./src/types/domain";
import {
  computeMutualNetworkGraph,
  createInitialDemoState,
} from "./src/services/networkGraphService";
import { buildDirectionalRadar } from "./src/services/proximityRadarService";
import { MyCardScreen } from "./src/screens/MyCardScreen";
import { ScanCardScreen } from "./src/screens/ScanCardScreen";
import { NetworkMapScreen } from "./src/screens/NetworkMapScreen";
import { CreditsSettingsScreen } from "./src/screens/CreditsSettingsScreen";

type TabKey = NavTabKey;

const INITIAL_DEMO = createInitialDemoState();
const requestCreditCost = 500;
const demoPackPoints = 10_000;

export function Demo({ onExit }: { onExit: () => void }) {
  const { t, locale } = useI18n();
  const { width } = useWindowDimensions();
  const isDesktop = width >= layout.desktopBreakpoint;
  const [activeTab, setActiveTab] = useState<TabKey>("MY_CARD");

  const [consents, setConsents] = useState<ConsentState>({
    TERMS_OF_SERVICE: true,
    PRIVACY_POLICY: true,
    NETWORK_SHARING: true,
    SECOND_DEGREE_CONTACT_UNLOCK: true,
    LOCATION_TAGGING: true,
  });

  const [directory, setDirectory] = useState<Record<string, UserDirectoryEntry>>(
    INITIAL_DEMO.directory
  );
  const [edges, setEdges] = useState<CardExchangeEdge[]>(INITIAL_DEMO.edges);
  const [blocks, setBlocks] = useState<UserBlockRecord[]>([]);
  // Demo-only balance. A request spends points immediately and only once.
  const [creditBalance, setCreditBalance] = useState(requestCreditCost);
  const [unlockedUids, setUnlockedUids] = useState<string[]>([]);
  const [unlockReceipts, setUnlockReceipts] = useState<UnlockReceipt[]>([]);

  // Initial demo incoming request from 2nd-degree peer Hana so Approval flow can be tested immediately
  const [contactRequests, setContactRequests] = useState<ContactRequestItem[]>([
    {
      id: "uid_hana__uid_alice",
      direction: "RECEIVED",
      requesterUid: "uid_hana",
      requesterName: "최하나",
      requesterCompany: "스튜디오 루멘",
      targetUid: INITIAL_DEMO.myUid,
      targetName: "김서연",
      targetCompany: "TagMe Labs",
      targetCardId: "card_alice",
      bridgeNames: ["박준호"],
      status: "PENDING",
      creditsCharged: requestCreditCost,
      message: "박준호 CTO님 소개로 디자인 협업 문의드리고 싶습니다!",
      requestedAtIso: "2026-12-17T06:40:00.000Z",
    },
  ]);

  const myUid = INITIAL_DEMO.myUid;
  const myCard = directory[myUid].card;

  const networkGraph = useMemo(
    () =>
      computeMutualNetworkGraph({
        viewerUid: myUid,
        directory,
        edges,
        blocks,
        unlockedTargetUids: new Set(unlockedUids),
      }),
    [myUid, directory, edges, blocks, unlockedUids]
  );

  const radar = useMemo(
    () =>
      buildDirectionalRadar({
        viewerPosition: {
          lat: myCard.locationLat ?? 37.5116,
          lng: myCard.locationLng ?? 127.0592,
        },
        firstDegree: networkGraph.firstDegree,
        secondDegree: networkGraph.secondDegree,
      }),
    [myCard.locationLat, myCard.locationLng, networkGraph]
  );

  const handleToggleConsent = (type: ConsentType) => {
    setConsents((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const handleUpdateMyCard = (updated: UserCard) => {
    setDirectory((prev) => ({
      ...prev,
      [myUid]: {
        ...prev[myUid],
        card: updated,
      },
    }));
  };

  const handleRegisterMutualQrTag = (params: {
    targetUid: string;
    name: string;
    company: string;
    title?: string;
    locationTag?: string;
  }) => {
    const nowIso = new Date().toISOString();
    setDirectory((prev) => {
      if (prev[params.targetUid]) return prev;
      return {
        ...prev,
        [params.targetUid]: {
          uid: params.targetUid,
          networkSharingAccepted: true,
          allowSecondDegreeUnlock: true,
          card: {
            id: `card_${params.targetUid}`,
            ownerId: params.targetUid,
            name: params.name,
            title: params.title,
            company: params.company,
            phone: "010-8820-3100",
            email: `${params.targetUid}@partner.kr`,
            locationTag: params.locationTag,
            locationLat: (myCard.locationLat ?? 37.5116) + 0.004,
            locationLng: (myCard.locationLng ?? 127.0592) + 0.001,
            isPrimary: true,
            updatedAtIso: nowIso,
          },
        },
      };
    });

    setEdges((prev) => {
      const [userAUid, userBUid] =
        myUid < params.targetUid
          ? [myUid, params.targetUid]
          : [params.targetUid, myUid];
      const exists = prev.some(
        (e) => e.userAUid === userAUid && e.userBUid === userBUid
      );
      if (exists) return prev;
      return [
        ...prev,
        {
          id: `edge_${Date.now()}`,
          userAUid,
          userBUid,
          aTaggedB: true,
          bTaggedA: true,
          status: "MUTUAL",
          locationTag: params.locationTag,
          updatedAtIso: nowIso,
        },
      ];
    });
  };

  const handleRequestSecondDegreeContact = (
    target: SecondDegreeNode
  ): { ok: boolean; message: string } => {
    const existing = contactRequests.find(
      (r) =>
        r.direction === "SENT" &&
        r.targetUid === target.uid &&
        (r.status === "PENDING" || r.status === "APPROVED")
    );
    if (existing) {
      return {
        ok: true,
        message:
          existing.status === "APPROVED"
            ? t("이미 연락처를 교환했습니다.")
            : t("이미 보낸 요청입니다. 승인을 기다리고 있습니다."),
      };
    }

    if (creditBalance < requestCreditCost) {
      return {
        ok: false,
        message: t("포인트가 부족합니다. 필요한 포인트 {cost}, 잔액 {balance}", { cost: requestCreditCost.toLocaleString(locale) + "P", balance: creditBalance.toLocaleString(locale) + "P" }),
      };
    }

    setCreditBalance((b) => b - requestCreditCost);

    const reqId = `${myUid}__${target.uid}`;
    const newReq: ContactRequestItem = {
      id: reqId,
      direction: "SENT",
      requesterUid: myUid,
      requesterName: myCard.name,
      requesterCompany: myCard.company,
      targetUid: target.uid,
      targetName: target.name,
      targetCompany: target.company,
      targetCardId: target.cardId,
      bridgeNames: target.bridgeNames,
      status: "PENDING",
      creditsCharged: requestCreditCost,
      requestedAtIso: new Date().toISOString(),
    };

    setContactRequests((prev) => [
      newReq,
      ...prev.filter((r) => r.id !== reqId),
    ]);

    return {
      ok: true,
      message: t("{name} 님에게 요청을 보냈습니다. {cost}가 차감됐습니다.", { name: target.name, cost: requestCreditCost.toLocaleString(locale) + "P" }),
    };
  };

  const handleRespondToContactRequest = (
    requestId: string,
    decision: "APPROVE" | "REJECT"
  ): { ok: boolean; message: string } => {
    const targetReq = contactRequests.find((r) => r.id === requestId);
    if (!targetReq || targetReq.status !== "PENDING") {
      return { ok: false, message: t("이미 처리되었거나 존재하지 않는 요청입니다.") };
    }

    const nowIso = new Date().toISOString();

    if (decision === "REJECT") {
      setContactRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? { ...r, status: "REJECTED", respondedAtIso: nowIso }
            : r
        )
      );
      return {
        ok: true,
        message:
          targetReq.direction === "SENT"
            ? t("요청이 거절됐습니다. 사용한 포인트는 반환되지 않습니다.")
            : t("{name} 님의 요청을 거절했습니다.", { name: targetReq.requesterName }),
      };
    }

    // APPROVE -> Mutual contact exchange & upgrade to MUTUAL 1st-degree edge!
    const peerUid =
      targetReq.direction === "SENT"
        ? targetReq.targetUid
        : targetReq.requesterUid;
    const peerEntry = directory[peerUid];

    setContactRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? { ...r, status: "APPROVED", respondedAtIso: nowIso }
          : r
      )
    );

    if (peerEntry) {
      setUnlockedUids((prev) =>
        prev.includes(peerUid) ? prev : [...prev, peerUid]
      );
      setUnlockReceipts((prev) => [
        {
          id: `rcpt_${Date.now()}`,
          targetUid: peerUid,
          targetName: peerEntry.card.name,
          targetCompany: peerEntry.card.company,
          creditsSpent: targetReq.direction === "SENT" ? targetReq.creditsCharged : 0,
          unlockedAtIso: nowIso,
          phone: peerEntry.card.phone,
          email: peerEntry.card.email,
        },
        ...prev,
      ]);

      // Upgrade connection to MUTUAL so both sides now share full contact info
      setEdges((prev) => {
        const [userAUid, userBUid] =
          myUid < peerUid ? [myUid, peerUid] : [peerUid, myUid];
        if (prev.some((e) => e.userAUid === userAUid && e.userBUid === userBUid)) {
          return prev;
        }
        return [
          ...prev,
          {
            id: `edge_req_${Date.now()}`,
            userAUid,
            userBUid,
            aTaggedB: true,
            bTaggedA: true,
            status: "MUTUAL",
            locationTag: peerEntry.card.locationTag,
            updatedAtIso: nowIso,
          },
        ];
      });
    }

    return {
      ok: true,
      message: t("{name} 님과 연락처를 교환하고 1촌으로 연결됐습니다.", { name: peerEntry?.card.name ?? peerUid }),
    };
  };

  const handleBlockUser = (uid: string, displayName: string) => {
    setBlocks((prev) => {
      if (prev.some((b) => b.blockedUid === uid)) return prev;
      return [
        ...prev,
        {
          blockerUid: myUid,
          blockedUid: uid,
          blockedName: displayName,
          createdAtIso: new Date().toISOString(),
        },
      ];
    });
  };

  const handleUnblockUser = (blockedUid: string) => {
    setBlocks((prev) => prev.filter((b) => b.blockedUid !== blockedUid));
  };

  const addDemoPoints = () => setCreditBalance(b => b + demoPackPoints);

  return (
    <View style={styles.shell}>
      <View style={styles.demoBar}>
        <Text style={styles.demoNote}>{t("체험 모드 · 변경 내용은 저장되지 않아요")}</Text>
        <LinkButton label={t("나가기")} onPress={onExit} />
      </View>
      <CmuBrandHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        creditBalance={creditBalance}
        isDesktop={isDesktop}
        pendingInboxCount={
          contactRequests.filter(
            (r) => r.direction === "RECEIVED" && r.status === "PENDING"
          ).length
        }
      />
      <View style={styles.screenOuter}>
        <View style={styles.screenArea}>
          {activeTab === "MY_CARD" && (
            <MyCardScreen
              myCard={myCard}
              onUpdateMyCard={handleUpdateMyCard}
            />
          )}
          {activeTab === "SCAN" && (
            <ScanCardScreen
              myCard={myCard}
              onSaveAsMyCard={handleUpdateMyCard}
              onRegisterMutualQrTag={handleRegisterMutualQrTag}
            />
          )}
          {activeTab === "NETWORK" && (
            <NetworkMapScreen
              myName={myCard.name}
              myLocationLabel={myCard.locationTag ?? "강남 코엑스"}
              firstDegree={networkGraph.firstDegree}
              secondDegree={networkGraph.secondDegree}
              radar={radar}
              creditBalance={creditBalance}
              requestCreditCost={requestCreditCost}
              contactRequests={contactRequests}
              onRequestSecondDegreeContact={handleRequestSecondDegreeContact}
              onRespondToContactRequest={handleRespondToContactRequest}
              onBlockUser={handleBlockUser}
              onNavigateToCredits={() => setActiveTab("SETTINGS")}
            />
          )}
          {activeTab === "SETTINGS" && (
            <CreditsSettingsScreen
              creditBalance={creditBalance}
              requestCreditCost={requestCreditCost}
              consents={consents}
              blocks={blocks}
              unlockReceipts={unlockReceipts}
              packPoints={demoPackPoints}
              onAddDemoPoints={addDemoPoints}
              onToggleConsent={handleToggleConsent}
              onUnblockUser={handleUnblockUser}
            />
          )}
        </View>
      </View>

      {!isDesktop ? (
        <View style={styles.tabBar}>
          <TabItem
            label={t("내 명함")}
            active={activeTab === "MY_CARD"}
            icon={CreditCard}
            onPress={() => setActiveTab("MY_CARD")}
          />
          <TabItem
            label={t("인식·QR")}
            active={activeTab === "SCAN"}
            icon={QrCode}
            onPress={() => setActiveTab("SCAN")}
          />
          <TabItem
            label={t("주변·인맥")}
            active={activeTab === "NETWORK"}
            icon={Network}
            onPress={() => setActiveTab("NETWORK")}
          />
          <TabItem
            label={t("포인트·관리")}
            active={activeTab === "SETTINGS"}
            icon={Settings}
            onPress={() => setActiveTab("SETTINGS")}
          />
        </View>
      ) : null}
    </View>
  );
}

function TabItem(props: {
  label: string;
  active: boolean;
  icon: React.ComponentType<{ size: number; color: string }>;
  onPress: () => void;
}) {
  const Icon = props.icon;
  const color = props.active ? colors.indigo : colors.textMuted;
  return (
    <Pressable
      style={styles.tabItem}
      onPress={props.onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: props.active }}
    >
      <Icon size={20} color={color} />
      <Text style={[styles.tabLabel, { color }]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  demoBar: { paddingHorizontal: 16, backgroundColor: colors.brandSoft, flexDirection: "row", alignItems: "center", gap: 8 },
  demoNote: { flex: 1, lineHeight: 21, fontSize: 14, color: colors.brandDark },
  shell: { flex: 1 },
  screenOuter: {
    flex: 1,
    width: "100%",
    alignItems: "center",
  },
  screenArea: {
    flex: 1,
    width: "100%",
    maxWidth: layout.maxContentWidth,
  },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingVertical: spacing.xs,
  },
  tabItem: {
    flex: 1,
    minHeight: touchTarget.minSize + 6,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabLabel: {
    textAlign: "center", fontSize: 12, lineHeight: 17,
    fontWeight: "700",
  },
});
