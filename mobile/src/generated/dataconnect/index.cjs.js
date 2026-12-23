const { queryRef, executeQuery, validateArgsWithOptions, mutationRef, executeMutation, validateArgs } = require('firebase/data-connect');

const ConsentType = {
  TERMS_OF_SERVICE: "TERMS_OF_SERVICE",
  PRIVACY_POLICY: "PRIVACY_POLICY",
  NETWORK_SHARING: "NETWORK_SHARING",
  SECOND_DEGREE_CONTACT_UNLOCK: "SECOND_DEGREE_CONTACT_UNLOCK",
  LOCATION_TAGGING: "LOCATION_TAGGING",
}
exports.ConsentType = ConsentType;

const ContactRequestStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
}
exports.ContactRequestStatus = ContactRequestStatus;

const ExchangeStatus = {
  PENDING: "PENDING",
  MUTUAL: "MUTUAL",
  REVOKED: "REVOKED",
}
exports.ExchangeStatus = ExchangeStatus;

const LedgerEntryType = {
  IAP_PURCHASE: "IAP_PURCHASE",
  SECOND_DEGREE_UNLOCK: "SECOND_DEGREE_UNLOCK",
  CONTACT_REQUEST_ESCROW: "CONTACT_REQUEST_ESCROW",
  REFUND: "REFUND",
  ADMIN_ADJUSTMENT: "ADMIN_ADJUSTMENT",
}
exports.LedgerEntryType = LedgerEntryType;

const connectorConfig = {
  connector: 'tagme-default',
  service: 'tagme-sql-connect',
  location: 'asia-northeast3'
};
exports.connectorConfig = connectorConfig;

const upsertMyProfileRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpsertMyProfile', inputVars);
}
upsertMyProfileRef.operationName = 'UpsertMyProfile';
exports.upsertMyProfileRef = upsertMyProfileRef;

exports.upsertMyProfile = function upsertMyProfile(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(upsertMyProfileRef(dcInstance, inputVars));
}
;

const recordUserConsentRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'RecordUserConsent', inputVars);
}
recordUserConsentRef.operationName = 'RecordUserConsent';
exports.recordUserConsentRef = recordUserConsentRef;

exports.recordUserConsent = function recordUserConsent(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(recordUserConsentRef(dcInstance, inputVars));
}
;

const createMyCardRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'CreateMyCard', inputVars);
}
createMyCardRef.operationName = 'CreateMyCard';
exports.createMyCardRef = createMyCardRef;

exports.createMyCard = function createMyCard(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(createMyCardRef(dcInstance, inputVars));
}
;

const updateMyCardRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpdateMyCard', inputVars);
}
updateMyCardRef.operationName = 'UpdateMyCard';
exports.updateMyCardRef = updateMyCardRef;

exports.updateMyCard = function updateMyCard(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(updateMyCardRef(dcInstance, inputVars));
}
;

const blockUserRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'BlockUser', inputVars);
}
blockUserRef.operationName = 'BlockUser';
exports.blockUserRef = blockUserRef;

exports.blockUser = function blockUser(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(blockUserRef(dcInstance, inputVars));
}
;

const unblockUserRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UnblockUser', inputVars);
}
unblockUserRef.operationName = 'UnblockUser';
exports.unblockUserRef = unblockUserRef;

exports.unblockUser = function unblockUser(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(unblockUserRef(dcInstance, inputVars));
}
;

const adminUpsertCardExchangeRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminUpsertCardExchange', inputVars);
}
adminUpsertCardExchangeRef.operationName = 'AdminUpsertCardExchange';
exports.adminUpsertCardExchangeRef = adminUpsertCardExchangeRef;

exports.adminUpsertCardExchange = function adminUpsertCardExchange(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminUpsertCardExchangeRef(dcInstance, inputVars));
}
;

const adminGrantCreditsRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminGrantCredits', inputVars);
}
adminGrantCreditsRef.operationName = 'AdminGrantCredits';
exports.adminGrantCreditsRef = adminGrantCreditsRef;

exports.adminGrantCredits = function adminGrantCredits(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminGrantCreditsRef(dcInstance, inputVars));
}
;

const adminRecordSecondDegreeUnlockRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminRecordSecondDegreeUnlock', inputVars);
}
adminRecordSecondDegreeUnlockRef.operationName = 'AdminRecordSecondDegreeUnlock';
exports.adminRecordSecondDegreeUnlockRef = adminRecordSecondDegreeUnlockRef;

exports.adminRecordSecondDegreeUnlock = function adminRecordSecondDegreeUnlock(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminRecordSecondDegreeUnlockRef(dcInstance, inputVars));
}
;

const adminUpdatePricingConfigRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminUpdatePricingConfig', inputVars);
}
adminUpdatePricingConfigRef.operationName = 'AdminUpdatePricingConfig';
exports.adminUpdatePricingConfigRef = adminUpdatePricingConfigRef;

exports.adminUpdatePricingConfig = function adminUpdatePricingConfig(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminUpdatePricingConfigRef(dcInstance, inputVars));
}
;

const adminUpsertContactRequestRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'AdminUpsertContactRequest', inputVars);
}
adminUpsertContactRequestRef.operationName = 'AdminUpsertContactRequest';
exports.adminUpsertContactRequestRef = adminUpsertContactRequestRef;

exports.adminUpsertContactRequest = function adminUpsertContactRequest(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(adminUpsertContactRequestRef(dcInstance, inputVars));
}
;

const getMyProfileRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyProfile');
}
getMyProfileRef.operationName = 'GetMyProfile';
exports.getMyProfileRef = getMyProfileRef;

exports.getMyProfile = function getMyProfile(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyProfileRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyCardsRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyCards');
}
getMyCardsRef.operationName = 'GetMyCards';
exports.getMyCardsRef = getMyCardsRef;

exports.getMyCards = function getMyCards(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyCardsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyBlockedUsersRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyBlockedUsers');
}
getMyBlockedUsersRef.operationName = 'GetMyBlockedUsers';
exports.getMyBlockedUsersRef = getMyBlockedUsersRef;

exports.getMyBlockedUsers = function getMyBlockedUsers(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyBlockedUsersRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyFirstDegreeConnectionsRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyFirstDegreeConnections');
}
getMyFirstDegreeConnectionsRef.operationName = 'GetMyFirstDegreeConnections';
exports.getMyFirstDegreeConnectionsRef = getMyFirstDegreeConnectionsRef;

exports.getMyFirstDegreeConnections = function getMyFirstDegreeConnections(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyFirstDegreeConnectionsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyMutualSecondDegreeNetworkRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyMutualSecondDegreeNetwork');
}
getMyMutualSecondDegreeNetworkRef.operationName = 'GetMyMutualSecondDegreeNetwork';
exports.getMyMutualSecondDegreeNetworkRef = getMyMutualSecondDegreeNetworkRef;

exports.getMyMutualSecondDegreeNetwork = function getMyMutualSecondDegreeNetwork(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyMutualSecondDegreeNetworkRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyCreditHistoryRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyCreditHistory');
}
getMyCreditHistoryRef.operationName = 'GetMyCreditHistory';
exports.getMyCreditHistoryRef = getMyCreditHistoryRef;

exports.getMyCreditHistory = function getMyCreditHistory(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyCreditHistoryRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getAppPricingConfigRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetAppPricingConfig');
}
getAppPricingConfigRef.operationName = 'GetAppPricingConfig';
exports.getAppPricingConfigRef = getAppPricingConfigRef;

exports.getAppPricingConfig = function getAppPricingConfig(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getAppPricingConfigRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const getMyContactRequestsRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyContactRequests');
}
getMyContactRequestsRef.operationName = 'GetMyContactRequests';
exports.getMyContactRequestsRef = getMyContactRequestsRef;

exports.getMyContactRequests = function getMyContactRequests(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyContactRequestsRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;
