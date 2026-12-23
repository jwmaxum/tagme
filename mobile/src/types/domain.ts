export type ConsentType =
  | "TERMS_OF_SERVICE"
  | "PRIVACY_POLICY"
  | "NETWORK_SHARING"
  | "SECOND_DEGREE_CONTACT_UNLOCK"
  | "LOCATION_TAGGING";

export interface ConsentState {
  TERMS_OF_SERVICE: boolean;
  PRIVACY_POLICY: boolean;
  NETWORK_SHARING: boolean;
  SECOND_DEGREE_CONTACT_UNLOCK: boolean;
  LOCATION_TAGGING: boolean;
}

export type CardinalDirection = "N" | "S" | "E" | "W";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface LocationTag {
  label: string;
  lat?: number;
  lng?: number;
  capturedAtIso: string;
}

export interface UserCard {
  id: string;
  ownerId: string;
  name: string;
  alternateName?: string;
  verified?: boolean;
  title?: string;
  department?: string;
  company: string;
  phone: string;
  email: string;
  website?: string;
  address?: string;
  locationTag?: string;
  locationLat?: number;
  locationLng?: number;
  originalImagePath?: string;
  qrCardImagePath?: string;
  isPrimary: boolean;
  updatedAtIso: string;
}

export interface OcrParsedCard {
  name: string;
  title: string;
  department: string;
  company: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  rawText: string;
  confidence: number;
}

export type ExchangeStatus = "PENDING" | "MUTUAL" | "REVOKED";

export interface CardExchangeEdge {
  id: string;
  userAUid: string;
  userBUid: string;
  aTaggedB: boolean;
  bTaggedA: boolean;
  status: ExchangeStatus;
  locationTag?: string;
  updatedAtIso: string;
}

export interface UserBlockRecord {
  blockerUid: string;
  blockedUid: string;
  blockedName?: string;
  reason?: string;
  createdAtIso: string;
}

export interface UserDirectoryEntry {
  uid: string;
  card: UserCard;
  networkSharingAccepted: boolean;
  allowSecondDegreeUnlock: boolean;
}

export interface FirstDegreeNode {
  degree: 1;
  uid: string;
  card: UserCard;
  locationTag?: string;
  connectedAtIso: string;
}

export interface SecondDegreeNode {
  degree: 2;
  uid: string;
  cardId: string;
  name: string;
  title?: string;
  department?: string;
  company: string;
  locationTag?: string;
  locationLat?: number;
  locationLng?: number;
  bridgeUids: string[];
  bridgeNames: string[];
  mutualCount: number;
  allowSecondDegreeUnlock: boolean;
  isUnlocked: boolean;
  /** Strictly undefined until target approves mutual contact exchange */
  unlockedPhone?: string;
  /** Strictly undefined until target approves mutual contact exchange */
  unlockedEmail?: string;
}

export interface NearbyConnectionItem {
  uid: string;
  degree: 1 | 2;
  name: string;
  company: string;
  title?: string;
  locationTag?: string;
  direction: CardinalDirection;
  distanceMeters: number;
  distanceLabel: string;
  mutualCount?: number;
  bridgeNames?: string[];
  isContactAvailable: boolean;
  phone?: string;
  email?: string;
}

export interface DirectionalRadarSummary {
  buckets: Record<CardinalDirection, NearbyConnectionItem[]>;
  totalNearby: number;
}

export type ContactRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ContactRequestItem {
  id: string;
  direction: "SENT" | "RECEIVED";
  requesterUid: string;
  requesterName: string;
  requesterCompany: string;
  targetUid: string;
  targetName: string;
  targetCompany: string;
  targetCardId: string;
  bridgeNames: string[];
  status: ContactRequestStatus;
  creditsCharged: number;
  message?: string;
  requestedAtIso: string;
  respondedAtIso?: string;
}

export interface PricingConfig {
  /** Admin-configurable cost per 2nd-degree contact request (0..1000 Credits) */
  requestCreditCost: number;
  /** Fixed rate: 1 cent = 1 Credit */
  usdCentsPerCredit: 1;
}

export interface CreditPack {
  productId: "tagme_credits_100" | "tagme_credits_500" | "tagme_credits_1000";
  title: string;
  credits: number;
  priceLabel: string;
  badge?: string;
}

export interface UnlockReceipt {
  id: string;
  targetUid: string;
  targetName: string;
  targetCompany: string;
  creditsSpent: number;
  unlockedAtIso: string;
  phone: string;
  email: string;
}
