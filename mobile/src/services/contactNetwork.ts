export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type NetworkTab = "candidates" | "incoming" | "outgoing";
export type NetworkProfile = {
  uid: string;
  cardId: string;
  name: string;
  alternateName?: string | null;
  company: string;
  title?: string | null;
  requestId?: string;
  status?: RequestStatus;
};

export type ContactDirectory = Record<NetworkTab, NetworkProfile[]> & { balance: number; cost: number };
export type ContactAction = "REQUEST" | "APPROVE" | "REJECT";
export type ContactCommand =
  | { action: "network" }
  | { action: "requestContact"; targetUid: string; targetCardId: string; requesterCardId: string; expectedCredits: number; acceptedPolicy: "KRW_500_FINAL_V1" }
  | { action: "respondContact"; requestId: string; decision: "APPROVE" | "REJECT" };

function validText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validStatus(value: unknown): value is RequestStatus {
  return value === "PENDING" || value === "APPROVED" || value === "REJECTED";
}

function validCredits(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

// A directory entry is a public profile, never a contact record. Project only
// the fields needed on this screen even if a callable adds fields in the future.
export function readDirectory(data: unknown): ContactDirectory {
  const raw = data as Partial<ContactDirectory> | null;
  if (!validCredits(raw?.cost) || !validCredits(raw?.balance)) throw new Error();
  function read(tab: NetworkTab): NetworkProfile[] {
    const items = raw?.[tab];
    if (!Array.isArray(items)) throw new Error();
    return items.map(item => {
      if (!validText(item?.uid) || !validText(item.cardId) || !validText(item.name)) throw new Error();
      const profile: NetworkProfile = {
        uid: item.uid, cardId: item.cardId, name: item.name,
        company: validText(item.company) ? item.company : "",
        alternateName: validText(item.alternateName) ? item.alternateName : null,
        title: validText(item.title) ? item.title : null,
      };
      if (tab !== "candidates") {
        if (!validText(item.requestId) || !validStatus(item.status)) throw new Error();
        profile.requestId = item.requestId;
        profile.status = item.status;
      }
      return profile;
    });
  }
  return { candidates: read("candidates"), incoming: read("incoming"), outgoing: read("outgoing"),
    balance: raw.balance, cost: raw.cost };
}

// Only a candidate in the reviewed quote can be charged. Responses are limited
// to an incoming pending request. Server transactions recheck these conditions.
export function contactCommand(directory: ContactDirectory, profile: NetworkProfile, decision: ContactAction,
  requesterCardId: string): ContactCommand {
  if (decision === "REQUEST") {
    if (!directory.candidates.includes(profile) || !validText(requesterCardId)
        || directory.cost !== 500 || directory.cost > directory.balance) throw new Error();
    return {
      action: "requestContact", targetUid: profile.uid, targetCardId: profile.cardId,
      requesterCardId, expectedCredits: directory.cost, acceptedPolicy: "KRW_500_FINAL_V1",
    };
  }
  if (!directory.incoming.includes(profile) || profile.status !== "PENDING" || !profile.requestId) throw new Error();
  return { action: "respondContact", requestId: profile.requestId, decision };
}

export function responseStatus(command: ContactCommand, response: unknown): RequestStatus {
  const reply = response as Partial<NetworkProfile> | null;
  if (!validText(reply?.requestId) || !validStatus(reply.status)
    || command.action === "network"
    || (command.action === "respondContact" && command.requestId !== reply.requestId)) throw new Error();
  return reply.status;
}

export function contactRequestError(error: unknown): string {
  switch ((error as { code?: string })?.code) {
    case "functions/aborted": return "요청 비용이 변경됐습니다. 새 비용을 확인하고 다시 요청하세요.";
    case "functions/failed-precondition":
    case "functions/already-exists":
    case "functions/not-found": return "잔액이나 요청 상태가 변경됐습니다. 최신 목록을 확인하세요.";
    case "functions/permission-denied": return "이 회원과는 현재 연락처를 교환할 수 없습니다.";
    case "functions/resource-exhausted": return "요청이 많습니다. 잠시 후 다시 시도해 주세요.";
    default: return "요청 상태를 확인하지 못했습니다. 다시 시도하기 전에 목록을 새로고침하세요.";
  }
}
