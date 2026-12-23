import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Platform, Text } from "react-native";
import { useI18n } from "../i18n/Language";
import type { ExchangedCard, PaperCard } from "../services/exchange";
import { deviceFields, saveDeviceContact, type SaveOutcome } from "../services/deviceContact";
import { colors } from "../theme/tokens";
import { LinkButton, Notice } from "./AccountForm";

type ContactState = "idle" | "busy" | SaveOutcome;
const ReportContact = createContext<((state: ContactState) => void) | null>(null);

function ContactNotice({ state }: { state: ContactState }) {
  const { t } = useI18n();
  if (state === "done") return <Notice>{t("기기 연락처에 저장했습니다.")}</Notice>;
  if (state === "existing") return <Notice>{t("같은 전화번호나 이메일이 있어 기기 연락처를 중복 저장하지 않았습니다.")}</Notice>;
  if (state === "permission") return <Notice error>{t("1촌에 저장했습니다. 자동 저장하려면 연락처 접근을 허용하세요.")}</Notice>;
  if (state === "error") return <Notice error>{t("1촌에 저장했습니다. 기기 연락처 저장만 다시 시도하세요.")}</Notice>;
  return null;
}

// Android opens Contacts in a separate activity. The card rows are deliberately
// cleared while backgrounded, so retain only the form outcome above the list.
export function DeviceContactFeedback({ active, children }: React.PropsWithChildren<{ active: boolean }>) {
  const [state, setState] = useState<ContactState>("idle");
  useEffect(() => {
    if (!active || state === "idle" || state === "busy") return;
    const timer = setTimeout(() => setState("idle"), 8000);
    return () => clearTimeout(timer);
  }, [active, state]);

  return <ReportContact.Provider value={setState}>
    {active && <ContactNotice state={state} />}
    {children}
  </ReportContact.Provider>;
}

export function ExchangeDeviceContact({ card, initial }: { card: ExchangedCard | PaperCard; initial?: SaveOutcome }) {
  const { t } = useI18n();
  const opening = useRef(false);
  const report = useContext(ReportContact);
  const [state, setLocalState] = useState<ContactState>(initial ?? "idle");
  if (Platform.OS === "web") return null;

  function setState(next: ContactState) {
    setLocalState(next);
    report?.(next);
  }

  async function open(manual: boolean) {
    if (opening.current) return;
    opening.current = true;
    setState("busy");
    try {
      if (!manual) {
        setState(await saveDeviceContact(card));
        return;
      }
      // Native form fallback when full address book access is unavailable.
      const { Contact } = await import("expo-contacts");
      const saved = await Contact.presentCreateForm(deviceFields(card));
      setState(saved ? "done" : state);
    } catch {
      setState("error");
    } finally {
      opening.current = false;
    }
  }

  const retry = state === "permission" || state === "error";
  return <>
    {!report && <ContactNotice state={state} />}
    {state === "idle" && <Text style={{color: colors.textSecondary, fontSize: 14, lineHeight: 21}}>
      {t("기기에서 전화번호와 이메일을 대조합니다. 기존 연락처는 변경하지 않습니다.")}
    </Text>}
    {state !== "done" && state !== "existing" && <LinkButton
      label={t(retry ? "기기 저장 다시 시도" : "기기 연락처에도 저장")}
      onPress={() => open(false)} disabled={state === "busy"} />}
    {retry && <LinkButton label={t("주소록에서 직접 추가")} quiet onPress={() => open(true)} />}
  </>;
}
