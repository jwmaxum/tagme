import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;


export enum ConsentType {
  TERMS_OF_SERVICE = "TERMS_OF_SERVICE",
  PRIVACY_POLICY = "PRIVACY_POLICY",
  NETWORK_SHARING = "NETWORK_SHARING",
  SECOND_DEGREE_CONTACT_UNLOCK = "SECOND_DEGREE_CONTACT_UNLOCK",
  LOCATION_TAGGING = "LOCATION_TAGGING",
};

export enum ContactRequestStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
  CANCELLED = "CANCELLED",
  EXPIRED = "EXPIRED",
};

export enum ExchangeStatus {
  PENDING = "PENDING",
  MUTUAL = "MUTUAL",
  REVOKED = "REVOKED",
};

export enum LedgerEntryType {
  IAP_PURCHASE = "IAP_PURCHASE",
  SECOND_DEGREE_UNLOCK = "SECOND_DEGREE_UNLOCK",
  CONTACT_REQUEST_ESCROW = "CONTACT_REQUEST_ESCROW",
  REFUND = "REFUND",
  ADMIN_ADJUSTMENT = "ADMIN_ADJUSTMENT",
};



export interface AdminGrantCreditsData {
  creditWallet_upsert: CreditWallet_Key;
  creditLedger_insert: CreditLedger_Key;
}

export interface AdminGrantCreditsVariables {
  userUid: string;
  delta: number;
  balanceAfter: number;
  idempotencyKey: string;
  storePlatform: string;
  storeTransactionId: string;
  productId: string;
}

export interface AdminRecordSecondDegreeUnlockData {
  creditWallet_update?: CreditWallet_Key | null;
  secondDegreeUnlock_insert: SecondDegreeUnlock_Key;
  creditLedger_insert: CreditLedger_Key;
}

export interface AdminRecordSecondDegreeUnlockVariables {
  requesterUid: string;
  targetUid: string;
  bridgeUid: string;
  targetCardId: UUIDString;
  creditsSpent: number;
  balanceAfter: number;
  idempotencyKey: string;
}

export interface AdminUpdatePricingConfigData {
  appPricingConfig_upsert: AppPricingConfig_Key;
}

export interface AdminUpdatePricingConfigVariables {
  requestCreditCost: number;
  updatedByUid: string;
}

export interface AdminUpsertCardExchangeData {
  cardExchange_upsert: CardExchange_Key;
}

export interface AdminUpsertCardExchangeVariables {
  userAUid: string;
  userBUid: string;
  aCardId?: UUIDString | null;
  bCardId?: UUIDString | null;
  aTaggedB: boolean;
  bTaggedA: boolean;
  status: ExchangeStatus;
  locationTag?: string | null;
  metLat?: number | null;
  metLng?: number | null;
}

export interface AdminUpsertContactRequestData {
  contactRequest_upsert: ContactRequest_Key;
}

export interface AdminUpsertContactRequestVariables {
  requesterUid: string;
  targetUid: string;
  bridgeUid: string;
  requesterCardId?: UUIDString | null;
  targetCardId: UUIDString;
  status: ContactRequestStatus;
  creditsCharged: number;
  message?: string | null;
}

export interface AppPricingConfig_Key {
  configKey: string;
  __typename?: 'AppPricingConfig_Key';
}

export interface BlockUserData {
  userBlock_upsert: UserBlock_Key;
}

export interface BlockUserVariables {
  blockedUid: string;
  reason?: string | null;
}

export interface CardExchange_Key {
  userAUid: string;
  userBUid: string;
  __typename?: 'CardExchange_Key';
}

export interface ContactRequest_Key {
  requesterUid: string;
  targetUid: string;
  __typename?: 'ContactRequest_Key';
}

export interface CreateMyCardData {
  userCard_insert: UserCard_Key;
}

export interface CreateMyCardVariables {
  name: string;
  title?: string | null;
  department?: string | null;
  company: string;
  phone: string;
  email: string;
  website?: string | null;
  address?: string | null;
  locationTag?: string | null;
  locationLat?: number | null;
  locationLng?: number | null;
  originalImagePath?: string | null;
  qrCardImagePath?: string | null;
  isPrimary: boolean;
}

export interface CreditLedger_Key {
  id: UUIDString;
  __typename?: 'CreditLedger_Key';
}

export interface CreditWallet_Key {
  userUid: string;
  __typename?: 'CreditWallet_Key';
}

export interface GetAppPricingConfigData {
  appPricingConfig?: {
    configKey: string;
    requestCreditCost: number;
    usdCentsPerCredit: number;
    updatedAt: TimestampString;
  } & AppPricingConfig_Key;
}

export interface GetMyBlockedUsersData {
  userBlocks: ({
    blockedUid: string;
    reason?: string | null;
    createdAt: TimestampString;
    blocked: {
      uid: string;
      displayName: string;
    } & UserProfile_Key;
  })[];
}

export interface GetMyCardsData {
  userCards: ({
    id: UUIDString;
    ownerId: string;
    name: string;
    title?: string | null;
    department?: string | null;
    company: string;
    phone: string;
    email: string;
    website?: string | null;
    address?: string | null;
    locationTag?: string | null;
    locationLat?: number | null;
    locationLng?: number | null;
    originalImagePath?: string | null;
    qrCardImagePath?: string | null;
    qrSignatureVersion: number;
    isPrimary: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserCard_Key)[];
}

export interface GetMyContactRequestsData {
  sent: ({
    id: UUIDString;
    targetUid: string;
    bridgeUid: string;
    targetCardId: UUIDString;
    status: ContactRequestStatus;
    creditsCharged: number;
    message?: string | null;
    requestedAt: TimestampString;
    respondedAt?: TimestampString | null;
  })[];
  received: ({
    id: UUIDString;
    requesterUid: string;
    bridgeUid: string;
    requesterCardId?: UUIDString | null;
    targetCardId: UUIDString;
    status: ContactRequestStatus;
    creditsCharged: number;
    message?: string | null;
    requestedAt: TimestampString;
    respondedAt?: TimestampString | null;
  })[];
}

export interface GetMyCreditHistoryData {
  creditLedgers: ({
    id: UUIDString;
    entryType: LedgerEntryType;
    delta: number;
    balanceAfter: number;
    productId?: string | null;
    storePlatform?: string | null;
    createdAt: TimestampString;
  } & CreditLedger_Key)[];
  secondDegreeUnlocks: ({
    id: UUIDString;
    targetUid: string;
    bridgeUid: string;
    creditsSpent: number;
    unlockedAt: TimestampString;
    targetCard: {
      id: UUIDString;
      name: string;
      company: string;
      title?: string | null;
      phone: string;
      email: string;
    } & UserCard_Key;
  } & SecondDegreeUnlock_Key)[];
}

export interface GetMyFirstDegreeConnectionsData {
  connections?: unknown[] | null;
}

export interface GetMyMutualSecondDegreeNetworkData {
  candidates?: unknown[] | null;
}

export interface GetMyProfileData {
  userProfile?: {
    uid: string;
    displayName: string;
    email: string;
    avatarUrl?: string | null;
    allowSecondDegreeUnlock: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserProfile_Key;
  userConsents: ({
    consentType: ConsentType;
    policyVersion: string;
    accepted: boolean;
    acceptedAt: TimestampString;
    revokedAt?: TimestampString | null;
  })[];
  creditWallet?: {
    balance: number;
    updatedAt: TimestampString;
  };
}

export interface RecordUserConsentData {
  userConsent_upsert: UserConsent_Key;
}

export interface RecordUserConsentVariables {
  consentType: ConsentType;
  policyVersion: string;
  accepted: boolean;
}

export interface SecondDegreeUnlock_Key {
  id: UUIDString;
  __typename?: 'SecondDegreeUnlock_Key';
}

export interface UnblockUserData {
  userBlock_delete?: UserBlock_Key | null;
}

export interface UnblockUserVariables {
  blockedUid: string;
}

export interface UpdateMyCardData {
  userCard_update?: UserCard_Key | null;
}

export interface UpdateMyCardVariables {
  id: UUIDString;
  name?: string | null;
  title?: string | null;
  department?: string | null;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  locationTag?: string | null;
  locationLat?: number | null;
  locationLng?: number | null;
  qrCardImagePath?: string | null;
}

export interface UpsertMyProfileData {
  userProfile_upsert: UserProfile_Key;
}

export interface UpsertMyProfileVariables {
  displayName: string;
  email: string;
  avatarUrl?: string | null;
  allowSecondDegreeUnlock: boolean;
}

export interface UserBlock_Key {
  blockerUid: string;
  blockedUid: string;
  __typename?: 'UserBlock_Key';
}

export interface UserCard_Key {
  id: UUIDString;
  __typename?: 'UserCard_Key';
}

export interface UserConsent_Key {
  userUid: string;
  consentType: ConsentType;
  policyVersion: string;
  __typename?: 'UserConsent_Key';
}

export interface UserProfile_Key {
  uid: string;
  __typename?: 'UserProfile_Key';
}

interface UpsertMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertMyProfileVariables): MutationRef<UpsertMyProfileData, UpsertMyProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertMyProfileVariables): MutationRef<UpsertMyProfileData, UpsertMyProfileVariables>;
  operationName: string;
}
export const upsertMyProfileRef: UpsertMyProfileRef;

export function upsertMyProfile(vars: UpsertMyProfileVariables): MutationPromise<UpsertMyProfileData, UpsertMyProfileVariables>;
export function upsertMyProfile(dc: DataConnect, vars: UpsertMyProfileVariables): MutationPromise<UpsertMyProfileData, UpsertMyProfileVariables>;

interface RecordUserConsentRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: RecordUserConsentVariables): MutationRef<RecordUserConsentData, RecordUserConsentVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: RecordUserConsentVariables): MutationRef<RecordUserConsentData, RecordUserConsentVariables>;
  operationName: string;
}
export const recordUserConsentRef: RecordUserConsentRef;

export function recordUserConsent(vars: RecordUserConsentVariables): MutationPromise<RecordUserConsentData, RecordUserConsentVariables>;
export function recordUserConsent(dc: DataConnect, vars: RecordUserConsentVariables): MutationPromise<RecordUserConsentData, RecordUserConsentVariables>;

interface CreateMyCardRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyCardVariables): MutationRef<CreateMyCardData, CreateMyCardVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMyCardVariables): MutationRef<CreateMyCardData, CreateMyCardVariables>;
  operationName: string;
}
export const createMyCardRef: CreateMyCardRef;

export function createMyCard(vars: CreateMyCardVariables): MutationPromise<CreateMyCardData, CreateMyCardVariables>;
export function createMyCard(dc: DataConnect, vars: CreateMyCardVariables): MutationPromise<CreateMyCardData, CreateMyCardVariables>;

interface UpdateMyCardRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyCardVariables): MutationRef<UpdateMyCardData, UpdateMyCardVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMyCardVariables): MutationRef<UpdateMyCardData, UpdateMyCardVariables>;
  operationName: string;
}
export const updateMyCardRef: UpdateMyCardRef;

export function updateMyCard(vars: UpdateMyCardVariables): MutationPromise<UpdateMyCardData, UpdateMyCardVariables>;
export function updateMyCard(dc: DataConnect, vars: UpdateMyCardVariables): MutationPromise<UpdateMyCardData, UpdateMyCardVariables>;

interface BlockUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: BlockUserVariables): MutationRef<BlockUserData, BlockUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: BlockUserVariables): MutationRef<BlockUserData, BlockUserVariables>;
  operationName: string;
}
export const blockUserRef: BlockUserRef;

export function blockUser(vars: BlockUserVariables): MutationPromise<BlockUserData, BlockUserVariables>;
export function blockUser(dc: DataConnect, vars: BlockUserVariables): MutationPromise<BlockUserData, BlockUserVariables>;

interface UnblockUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UnblockUserVariables): MutationRef<UnblockUserData, UnblockUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UnblockUserVariables): MutationRef<UnblockUserData, UnblockUserVariables>;
  operationName: string;
}
export const unblockUserRef: UnblockUserRef;

export function unblockUser(vars: UnblockUserVariables): MutationPromise<UnblockUserData, UnblockUserVariables>;
export function unblockUser(dc: DataConnect, vars: UnblockUserVariables): MutationPromise<UnblockUserData, UnblockUserVariables>;

interface AdminUpsertCardExchangeRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertCardExchangeVariables): MutationRef<AdminUpsertCardExchangeData, AdminUpsertCardExchangeVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertCardExchangeVariables): MutationRef<AdminUpsertCardExchangeData, AdminUpsertCardExchangeVariables>;
  operationName: string;
}
export const adminUpsertCardExchangeRef: AdminUpsertCardExchangeRef;

export function adminUpsertCardExchange(vars: AdminUpsertCardExchangeVariables): MutationPromise<AdminUpsertCardExchangeData, AdminUpsertCardExchangeVariables>;
export function adminUpsertCardExchange(dc: DataConnect, vars: AdminUpsertCardExchangeVariables): MutationPromise<AdminUpsertCardExchangeData, AdminUpsertCardExchangeVariables>;

interface AdminGrantCreditsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminGrantCreditsVariables): MutationRef<AdminGrantCreditsData, AdminGrantCreditsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminGrantCreditsVariables): MutationRef<AdminGrantCreditsData, AdminGrantCreditsVariables>;
  operationName: string;
}
export const adminGrantCreditsRef: AdminGrantCreditsRef;

export function adminGrantCredits(vars: AdminGrantCreditsVariables): MutationPromise<AdminGrantCreditsData, AdminGrantCreditsVariables>;
export function adminGrantCredits(dc: DataConnect, vars: AdminGrantCreditsVariables): MutationPromise<AdminGrantCreditsData, AdminGrantCreditsVariables>;

interface AdminRecordSecondDegreeUnlockRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminRecordSecondDegreeUnlockVariables): MutationRef<AdminRecordSecondDegreeUnlockData, AdminRecordSecondDegreeUnlockVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminRecordSecondDegreeUnlockVariables): MutationRef<AdminRecordSecondDegreeUnlockData, AdminRecordSecondDegreeUnlockVariables>;
  operationName: string;
}
export const adminRecordSecondDegreeUnlockRef: AdminRecordSecondDegreeUnlockRef;

export function adminRecordSecondDegreeUnlock(vars: AdminRecordSecondDegreeUnlockVariables): MutationPromise<AdminRecordSecondDegreeUnlockData, AdminRecordSecondDegreeUnlockVariables>;
export function adminRecordSecondDegreeUnlock(dc: DataConnect, vars: AdminRecordSecondDegreeUnlockVariables): MutationPromise<AdminRecordSecondDegreeUnlockData, AdminRecordSecondDegreeUnlockVariables>;

interface AdminUpdatePricingConfigRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdatePricingConfigVariables): MutationRef<AdminUpdatePricingConfigData, AdminUpdatePricingConfigVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpdatePricingConfigVariables): MutationRef<AdminUpdatePricingConfigData, AdminUpdatePricingConfigVariables>;
  operationName: string;
}
export const adminUpdatePricingConfigRef: AdminUpdatePricingConfigRef;

export function adminUpdatePricingConfig(vars: AdminUpdatePricingConfigVariables): MutationPromise<AdminUpdatePricingConfigData, AdminUpdatePricingConfigVariables>;
export function adminUpdatePricingConfig(dc: DataConnect, vars: AdminUpdatePricingConfigVariables): MutationPromise<AdminUpdatePricingConfigData, AdminUpdatePricingConfigVariables>;

interface AdminUpsertContactRequestRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertContactRequestVariables): MutationRef<AdminUpsertContactRequestData, AdminUpsertContactRequestVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertContactRequestVariables): MutationRef<AdminUpsertContactRequestData, AdminUpsertContactRequestVariables>;
  operationName: string;
}
export const adminUpsertContactRequestRef: AdminUpsertContactRequestRef;

export function adminUpsertContactRequest(vars: AdminUpsertContactRequestVariables): MutationPromise<AdminUpsertContactRequestData, AdminUpsertContactRequestVariables>;
export function adminUpsertContactRequest(dc: DataConnect, vars: AdminUpsertContactRequestVariables): MutationPromise<AdminUpsertContactRequestData, AdminUpsertContactRequestVariables>;

interface GetMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyProfileData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyProfileData, undefined>;
  operationName: string;
}
export const getMyProfileRef: GetMyProfileRef;

export function getMyProfile(options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;
export function getMyProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;

interface GetMyCardsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyCardsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyCardsData, undefined>;
  operationName: string;
}
export const getMyCardsRef: GetMyCardsRef;

export function getMyCards(options?: ExecuteQueryOptions): QueryPromise<GetMyCardsData, undefined>;
export function getMyCards(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyCardsData, undefined>;

interface GetMyBlockedUsersRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyBlockedUsersData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyBlockedUsersData, undefined>;
  operationName: string;
}
export const getMyBlockedUsersRef: GetMyBlockedUsersRef;

export function getMyBlockedUsers(options?: ExecuteQueryOptions): QueryPromise<GetMyBlockedUsersData, undefined>;
export function getMyBlockedUsers(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyBlockedUsersData, undefined>;

interface GetMyFirstDegreeConnectionsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyFirstDegreeConnectionsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyFirstDegreeConnectionsData, undefined>;
  operationName: string;
}
export const getMyFirstDegreeConnectionsRef: GetMyFirstDegreeConnectionsRef;

export function getMyFirstDegreeConnections(options?: ExecuteQueryOptions): QueryPromise<GetMyFirstDegreeConnectionsData, undefined>;
export function getMyFirstDegreeConnections(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyFirstDegreeConnectionsData, undefined>;

interface GetMyMutualSecondDegreeNetworkRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyMutualSecondDegreeNetworkData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyMutualSecondDegreeNetworkData, undefined>;
  operationName: string;
}
export const getMyMutualSecondDegreeNetworkRef: GetMyMutualSecondDegreeNetworkRef;

export function getMyMutualSecondDegreeNetwork(options?: ExecuteQueryOptions): QueryPromise<GetMyMutualSecondDegreeNetworkData, undefined>;
export function getMyMutualSecondDegreeNetwork(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyMutualSecondDegreeNetworkData, undefined>;

interface GetMyCreditHistoryRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyCreditHistoryData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyCreditHistoryData, undefined>;
  operationName: string;
}
export const getMyCreditHistoryRef: GetMyCreditHistoryRef;

export function getMyCreditHistory(options?: ExecuteQueryOptions): QueryPromise<GetMyCreditHistoryData, undefined>;
export function getMyCreditHistory(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyCreditHistoryData, undefined>;

interface GetAppPricingConfigRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetAppPricingConfigData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetAppPricingConfigData, undefined>;
  operationName: string;
}
export const getAppPricingConfigRef: GetAppPricingConfigRef;

export function getAppPricingConfig(options?: ExecuteQueryOptions): QueryPromise<GetAppPricingConfigData, undefined>;
export function getAppPricingConfig(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetAppPricingConfigData, undefined>;

interface GetMyContactRequestsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyContactRequestsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyContactRequestsData, undefined>;
  operationName: string;
}
export const getMyContactRequestsRef: GetMyContactRequestsRef;

export function getMyContactRequests(options?: ExecuteQueryOptions): QueryPromise<GetMyContactRequestsData, undefined>;
export function getMyContactRequests(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyContactRequestsData, undefined>;

