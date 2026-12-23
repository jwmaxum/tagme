import type {
  CardExchangeEdge,
  FirstDegreeNode,
  SecondDegreeNode,
  UserBlockRecord,
  UserDirectoryEntry,
} from "../types/domain";

export interface NetworkGraphResult {
  firstDegree: FirstDegreeNode[];
  secondDegree: SecondDegreeNode[];
}

function isBlockedPair(
  blocks: UserBlockRecord[],
  uidA: string,
  uidB: string
): boolean {
  return blocks.some(
    (b) =>
      (b.blockerUid === uidA && b.blockedUid === uidB) ||
      (b.blockerUid === uidB && b.blockedUid === uidA)
  );
}

/**
 * Computes the user's 1st-degree and 2nd-degree network graph with strict privacy invariants:
 * 1. 1st-degree: ONLY MUTUAL card exchanges, excluding bilaterally blocked users.
 * 2. 2nd-degree: STRICTLY MUTUAL OVERLAP ONLY (>= 1 shared non-blocked MUTUAL 1st-degree bridge).
 * 3. Users who have NOT accepted `networkSharingAccepted` never appear in 2nd-degree discovery.
 * 4. 2nd-degree phone & email remain undefined until the targetUid is in `unlockedTargetUids`.
 */
export function computeMutualNetworkGraph(params: {
  viewerUid: string;
  directory: Record<string, UserDirectoryEntry>;
  edges: CardExchangeEdge[];
  blocks: UserBlockRecord[];
  unlockedTargetUids: Set<string>;
}): NetworkGraphResult {
  const { viewerUid, directory, edges, blocks, unlockedTargetUids } = params;

  const mutualAdj = new Map<string, Set<string>>();
  const edgeByPair = new Map<string, CardExchangeEdge>();

  for (const edge of edges) {
    if (edge.status !== "MUTUAL") continue;
    if (isBlockedPair(blocks, edge.userAUid, edge.userBUid)) continue;

    if (!mutualAdj.has(edge.userAUid)) mutualAdj.set(edge.userAUid, new Set());
    if (!mutualAdj.has(edge.userBUid)) mutualAdj.set(edge.userBUid, new Set());
    mutualAdj.get(edge.userAUid)!.add(edge.userBUid);
    mutualAdj.get(edge.userBUid)!.add(edge.userAUid);

    const pairKey =
      edge.userAUid < edge.userBUid
        ? `${edge.userAUid}__${edge.userBUid}`
        : `${edge.userBUid}__${edge.userAUid}`;
    edgeByPair.set(pairKey, edge);
  }

  const directPeers = mutualAdj.get(viewerUid) ?? new Set<string>();
  const firstDegree: FirstDegreeNode[] = [];

  for (const peerUid of directPeers) {
    if (peerUid === viewerUid) continue;
    if (isBlockedPair(blocks, viewerUid, peerUid)) continue;

    const entry = directory[peerUid];
    if (!entry) continue;

    const pairKey =
      viewerUid < peerUid
        ? `${viewerUid}__${peerUid}`
        : `${peerUid}__${viewerUid}`;
    const edge = edgeByPair.get(pairKey);

    firstDegree.push({
      degree: 1,
      uid: peerUid,
      card: entry.card,
      locationTag: edge?.locationTag ?? entry.card.locationTag,
      connectedAtIso: edge?.updatedAtIso ?? entry.card.updatedAtIso,
    });
  }

  // 2nd-degree strictly via mutual 1st-degree bridges
  const bridgesByTarget = new Map<string, Set<string>>();
  for (const bridgeUid of directPeers) {
    const hop2Peers = mutualAdj.get(bridgeUid) ?? new Set<string>();
    for (const candidateUid of hop2Peers) {
      if (candidateUid === viewerUid) continue;
      if (directPeers.has(candidateUid)) continue;
      if (isBlockedPair(blocks, viewerUid, candidateUid)) continue;

      if (!bridgesByTarget.has(candidateUid)) {
        bridgesByTarget.set(candidateUid, new Set());
      }
      bridgesByTarget.get(candidateUid)!.add(bridgeUid);
    }
  }

  const secondDegree: SecondDegreeNode[] = [];
  for (const [targetUid, bridgeSet] of bridgesByTarget.entries()) {
    const entry = directory[targetUid];
    if (!entry || !entry.networkSharingAccepted) continue;

    const bridgeUids = Array.from(bridgeSet);
    const bridgeNames = bridgeUids.map(
      (bUid) => directory[bUid]?.card.name ?? bUid
    );
    const isUnlocked = unlockedTargetUids.has(targetUid);

    secondDegree.push({
      degree: 2,
      uid: targetUid,
      cardId: entry.card.id,
      name: entry.card.name,
      title: entry.card.title,
      department: entry.card.department,
      company: entry.card.company,
      locationTag: entry.card.locationTag,
      locationLat: entry.card.locationLat,
      locationLng: entry.card.locationLng,
      bridgeUids,
      bridgeNames,
      mutualCount: bridgeUids.length,
      allowSecondDegreeUnlock: entry.allowSecondDegreeUnlock,
      isUnlocked,
      unlockedPhone: isUnlocked ? entry.card.phone : undefined,
      unlockedEmail: isUnlocked ? entry.card.email : undefined,
    });
  }

  secondDegree.sort((a, b) => b.mutualCount - a.mutualCount || a.name.localeCompare(b.name));

  return { firstDegree, secondDegree };
}

export function createInitialDemoState() {
  const now = "2026-12-17T06:00:00.000Z";
  const myUid = "uid_alice";

  const directory: Record<string, UserDirectoryEntry> = {
    uid_alice: {
      uid: "uid_alice",
      networkSharingAccepted: true,
      allowSecondDegreeUnlock: true,
      card: {
        id: "card_alice",
        ownerId: "uid_alice",
        name: "김서연",
        title: "Product Lead",
        department: "신사업기획팀",
        company: "TagMe Labs",
        phone: "010-2345-6789",
        email: "seoyeon.kim@tagme.app",
        website: "https://tagme.app",
        address: "서울특별시 강남구 테헤란로 152",
        locationTag: "서울 코엑스 · 스타트업 페어",
        locationLat: 37.5116,
        locationLng: 127.0592,
        isPrimary: true,
        updatedAtIso: now,
      },
    },
    uid_bob: {
      uid: "uid_bob",
      networkSharingAccepted: true,
      allowSecondDegreeUnlock: true,
      card: {
        id: "card_bob",
        ownerId: "uid_bob",
        name: "박준호",
        title: "CTO",
        department: "AI 엔지니어링",
        company: "넥스트웨이브 AI",
        phone: "010-3456-7890",
        email: "junho.park@nextwave-ai.kr",
        locationTag: "삼성중앙역 (북쪽 650m)",
        locationLat: 37.5174,
        locationLng: 127.0588,
        isPrimary: true,
        updatedAtIso: now,
      },
    },
    uid_dave: {
      uid: "uid_dave",
      networkSharingAccepted: true,
      allowSecondDegreeUnlock: true,
      card: {
        id: "card_dave",
        ownerId: "uid_dave",
        name: "정우성",
        title: "사업개발 이사",
        department: "글로벌 파트너십",
        company: "클라우드브릿지",
        phone: "010-5555-1212",
        email: "woosung.jung@cloudbridge.io",
        locationTag: "선릉역 · 테헤란로 (서쪽 1.3km)",
        locationLat: 37.5089,
        locationLng: 127.0445,
        isPrimary: true,
        updatedAtIso: now,
      },
    },
    uid_charlie: {
      uid: "uid_charlie",
      networkSharingAccepted: true,
      allowSecondDegreeUnlock: true,
      card: {
        id: "card_charlie",
        ownerId: "uid_charlie",
        name: "이민지",
        title: "Principal 심사역",
        department: "투자본부",
        company: "호라이즌 벤처스",
        phone: "010-9876-5432",
        email: "minji.lee@horizonvc.kr",
        locationTag: "대치동 · 학여울 (남쪽 1.7km)",
        locationLat: 37.4962,
        locationLng: 127.0612,
        isPrimary: true,
        updatedAtIso: now,
      },
    },
    uid_hana: {
      uid: "uid_hana",
      networkSharingAccepted: true,
      allowSecondDegreeUnlock: true,
      card: {
        id: "card_hana",
        ownerId: "uid_hana",
        name: "최하나",
        title: "디자인 총괄",
        department: "브랜드 경험실",
        company: "스튜디오 루멘",
        phone: "010-7712-4490",
        email: "hana.choi@studiolumen.kr",
        locationTag: "잠실 롯데월드타워 (동쪽 3.8km)",
        locationLat: 37.5125,
        locationLng: 127.1025,
        isPrimary: true,
        updatedAtIso: now,
      },
    },
    uid_minsu: {
      uid: "uid_minsu",
      networkSharingAccepted: true,
      allowSecondDegreeUnlock: true,
      card: {
        id: "card_minsu",
        ownerId: "uid_minsu",
        name: "강민수",
        title: "그로스 리드",
        department: "B2B 세일즈",
        company: "오빗 애널리틱스",
        phone: "010-6640-2198",
        email: "minsu.kang@orbit-analytics.kr",
        locationTag: "성수동 · 서울숲 (북쪽 3.4km)",
        locationLat: 37.5422,
        locationLng: 127.0558,
        isPrimary: true,
        updatedAtIso: now,
      },
    },
    // Isolated 3rd-degree user (NO mutual 1st-degree overlap with Alice -> MUST NOT appear)
    uid_stranger: {
      uid: "uid_stranger",
      networkSharingAccepted: true,
      allowSecondDegreeUnlock: true,
      card: {
        id: "card_stranger",
        ownerId: "uid_stranger",
        name: "외부인(비노출)",
        title: "매니저",
        company: "무관컴퍼니",
        phone: "010-0000-0000",
        email: "stranger@none.kr",
        isPrimary: true,
        updatedAtIso: now,
      },
    },
  };

  const edges: CardExchangeEdge[] = [
    {
      id: "edge_1",
      userAUid: "uid_alice",
      userBUid: "uid_bob",
      aTaggedB: true,
      bTaggedA: true,
      status: "MUTUAL",
      locationTag: "서울 코엑스 · 스타트업 페어",
      updatedAtIso: now,
    },
    {
      id: "edge_2",
      userAUid: "uid_alice",
      userBUid: "uid_dave",
      aTaggedB: true,
      bTaggedA: true,
      status: "MUTUAL",
      locationTag: "여의도 IFC · B2B 서밋",
      updatedAtIso: now,
    },
    {
      id: "edge_3",
      userAUid: "uid_bob",
      userBUid: "uid_charlie",
      aTaggedB: true,
      bTaggedA: true,
      status: "MUTUAL",
      locationTag: "판교 테크노밸리",
      updatedAtIso: now,
    },
    {
      id: "edge_4",
      userAUid: "uid_charlie",
      userBUid: "uid_dave",
      aTaggedB: true,
      bTaggedA: true,
      status: "MUTUAL",
      locationTag: "강남역 · VC 네트워킹",
      updatedAtIso: now,
    },
    {
      id: "edge_5",
      userAUid: "uid_bob",
      userBUid: "uid_hana",
      aTaggedB: true,
      bTaggedA: true,
      status: "MUTUAL",
      locationTag: "성수동 · 디자인 컨퍼런스",
      updatedAtIso: now,
    },
    {
      id: "edge_6",
      userAUid: "uid_charlie",
      userBUid: "uid_stranger",
      aTaggedB: true,
      bTaggedA: true,
      status: "MUTUAL",
      locationTag: "부산 벡스코",
      updatedAtIso: now,
    },
    {
      id: "edge_7",
      userAUid: "uid_bob",
      userBUid: "uid_minsu",
      aTaggedB: true,
      bTaggedA: true,
      status: "MUTUAL",
      locationTag: "성수동 · 서울숲",
      updatedAtIso: now,
    },
  ];

  return { myUid, directory, edges };
}
