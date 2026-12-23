import { EmailAuthProvider, reauthenticateWithCredential, verifyBeforeUpdateEmail } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import type { ConsentState, UserCard } from "../types/domain";
import { getTagMeAuth, getTagMeFunctions } from "./firebase";
import { AccountInputError, cardDocuments, readCard, validateConsents } from "./accountModel";
import { enrollmentError, loginEmailError, scanFields, type Enrollment, type ScanVerification } from "./authForm";

export { AccountInputError } from "./accountModel";

export interface Account {
  card: UserCard;
  consents: ConsentState;
}

type OptionalConsent = "LOCATION_TAGGING" | "SECOND_DEGREE_CONTACT_UNLOCK";
type Command =
  | { action: "load" }
  | ({ action: "create" } & Enrollment)
  | ({ action: "save"; cardId: string } & ReturnType<typeof cardDocuments> & ScanVerification)
  | { action: "consent"; type: OptionalConsent; accepted: boolean };

interface Result {
  ownerUid: string;
  cardId: string;
  metadata: Record<string, unknown>;
  contact: Record<string, unknown>;
  consents: ConsentState;
  updatedAtIso: string;
  verified?: boolean;
}

// No private Firestore reads or offline writes. Only an authenticated server
// response may replace the current account, even if the session changes mid-call.
async function accountRequest(command: Command): Promise<Account | null> {
  const auth = getTagMeAuth();
  const user = auth?.currentUser;
  const functions = getTagMeFunctions();
  if (!user || !functions) throw new Error("로그인이 필요합니다.");
  const { data } = await httpsCallable<Command, Result | null>(functions, "accountCard")(command);
  if (auth.currentUser !== user) throw new Error("로그인 계정이 변경되었습니다.");
  if (data === null && command.action === "load") return null;
  if (!data || data.ownerUid !== user.uid || !/^[A-Za-z0-9_-]{1,128}$/.test(data.cardId)
      || (command.action === "save" && data.cardId !== command.cardId)) {
    throw new Error("저장된 명함의 소유자를 확인할 수 없습니다.");
  }
  validateConsents(data.consents);
  const card = readCard(user.uid, data.cardId, { ...data.metadata, ownerUid: user.uid, isPrimary: true },
    { ...data.contact, ownerUid: user.uid }, data.consents.LOCATION_TAGGING, data.updatedAtIso);
  return { card: { ...card, verified: data.verified === true }, consents: data.consents };
}

async function update(command: Exclude<Command, { action: "load" }>): Promise<Account> {
  const account = await accountRequest(command);
  if (!account) throw new Error("명함을 저장하지 못했습니다.");
  return account;
}

export function loadAccount() {
  return accountRequest({ action: "load" });
}

export async function createAccountProfile(input: Enrollment) {
  validateConsents(input.consents);
  const error = enrollmentError(input, getTagMeAuth()?.currentUser?.email ?? "");
  if (error) throw new AccountInputError(error);
  return update({
    action: "create", name: input.name.trim(), alternateName: input.alternateName?.trim() ?? "",
    company: input.company.trim(), consents: input.consents,
    ...(input.title?.trim() && { title: input.title.trim() }),
    ...(input.department?.trim() && { department: input.department.trim() }),
    ...(input.phone?.trim() && { phone: input.phone.trim() }),
    ...(input.website?.trim() && { website: input.website.trim() }),
    ...(input.address?.trim() && { address: input.address.trim() }),
    ...scanFields(input),
  });
}

export async function saveAccountCard(card: UserCard, scan?: ScanVerification) {
  if (getTagMeAuth()?.currentUser?.uid !== card.ownerId) throw new Error("본인 명함만 수정할 수 있습니다.");
  const { metadata, contact } = cardDocuments(card, true);
  // The callable checks the current location consent inside the save transaction.
  return update({ action: "save", cardId: card.id, metadata, contact: { ...contact, phone: contact.phone ?? "" },
    ...scanFields(scan) });
}

export function saveAccountConsent(type: OptionalConsent, accepted: boolean) {
  return update({ action: "consent", type, accepted });
}

// Changing the sign-in ID never writes the business card or creates a second UID.
export async function requestLoginEmailChange(ownerId: string, nextEmail: string, password: string) {
  const auth = getTagMeAuth();
  const user = auth?.currentUser;
  if (!auth || !user?.email || user.uid !== ownerId) throw new AccountInputError("다시 로그인한 후 시도해 주세요.");
  const error = loginEmailError(user.email, nextEmail, password);
  if (error) throw new AccountInputError(error);
  const credential = EmailAuthProvider.credential(user.email, password);
  await reauthenticateWithCredential(user, credential);
  if (auth.currentUser !== user) throw new AccountInputError("다시 로그인한 후 시도해 주세요.");
  await verifyBeforeUpdateEmail(user, nextEmail.trim().toLowerCase());
}
