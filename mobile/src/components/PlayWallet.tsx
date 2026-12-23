import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Platform, StyleSheet, Text, View } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { httpsCallable } from "firebase/functions";
import { getTagMeAuth, getTagMeFunctions } from "../services/firebase";
import { useI18n } from "../i18n/Language";
import { LinkButton, Notice, Submit } from "./AccountForm";
import { colors } from "../theme/tokens";

const sku = "tagme_points_10000";
type Operation = "recover" | "buy" | "quote";
type Play = { play(op: Operation, productId: string, quote: string, account: string): Promise<string> };
const bridge = Platform.OS === "android" ? requireOptionalNativeModule<Play>("TagMeDevice") : null;
const available = typeof bridge?.play === "function";
type Wallet = { busy: boolean; notice: string; error: boolean; price: string; revision: number;
  run: (op: Operation) => void; cancel: () => void };
const Context = createContext<Wallet | null>(null);

// Keep the purchase callback alive while the Play sheet backgrounds the network view.
export function PlayWallet({ ownerId, children }: React.PropsWithChildren<{ownerId: string}>) {
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const active = useRef(false);
  const working = useRef(false);
  const run = useCallback(async (op: Operation, silent = false, quote = "") => {
    const functions = getTagMeFunctions();
    const valid = () => active.current && getTagMeAuth()?.currentUser?.uid === ownerId;
    if (!bridge?.play || !functions || !valid() || working.current || (op === "buy" && !quote)) return;
    working.current = true;
    setBusy(true);
    if (!silent) { setNotice(""); setError(false); setPrice(""); }
    const call = httpsCallable<Record<string, unknown>, Record<string, unknown>>(functions, "listExchangedCards");
    try {
      const { data } = await call({ action: "billingProfile" });
      if (!valid()) return;
      if (typeof data.account !== "string" || !/^[a-f0-9]{64}$/.test(data.account) ||
          data.productId !== sku || data.points !== 10000 || data.currency !== "KRW" || data.price !== 10000) throw Error();
      const result = JSON.parse(await bridge.play(op, sku, quote, data.account));
      if (!valid()) return;
      if (result.status === "cancel") return;
      if (result.status === "empty") {
        if (!silent) setNotice("복구할 구매가 없습니다.");
        return;
      }
      if (result.status === "quote" && op === "quote" && typeof result.value === "string") {
        setPrice(result.value);
        return;
      }
      if (result.status === "pending") {
        setNotice("Google Play 승인 대기 중입니다. 승인 후 구매를 복구하세요.");
        return;
      }
      if (result.status !== "purchased" || typeof result.value !== "string") throw Error();
      // Never persist or log a purchase token. Play retains it until server consumption.
      silent = false;
      const credit = (await call({ action: "playCredit", productId: sku, purchaseToken: result.value })).data;
      if (!valid()) return;
      if (credit.grantedCredits !== 10000 && !(credit.alreadyProcessed && credit.grantedCredits === 0)) throw Error();
      setPrice(""); setError(false);
      setNotice("구매 확인 완료 · 잔액에 반영했습니다.");
      setRevision(v => v + 1);
    } catch {
      if (valid() && !silent) {
        setError(true);
        setNotice("결제를 확인할 수 없습니다. 이미 구매했다면 다시 결제하지 말고 구매 복구를 눌러 주세요.");
      }
    } finally {
      working.current = false;
      if (valid()) setBusy(false);
    }
  }, [ownerId]);
  useEffect(() => {
    active.current = true;
    if (available) void run("recover", true);
    const sub = AppState.addEventListener("change", state => {
      if (available && state === "active") void run("recover", true);
    });
    return () => { active.current = false; sub.remove(); };
  }, [run]);
  return <Context.Provider value={{ busy, notice, price, error, revision,
    run: op => void run(op, false, price), cancel: () => setPrice("") }}>{children}</Context.Provider>;
}

export function useWalletRevision() { return useContext(Context)?.revision ?? 0; }

export function PlayTopUp({ disabled }: {disabled: boolean}) {
  const wallet = useContext(Context);
  const { t } = useI18n();
  if (!wallet) return null;
  const { busy, price, run, cancel, notice, error } = wallet;
  return <View style={s.panel}>
    <Text style={s.product}>{t("10,000포인트 · 10,000원")}</Text>
    <Text style={s.copy}>{t("충전한 포인트는 환불되지 않습니다. 관련 법령 또는 Google Play 정책상 환불 대상인 경우는 예외입니다.")}</Text>
    {!available ? <Text style={s.copy}>{t("Google Play에서 설치한 Android 앱으로 충전하세요.")}</Text> : <>
      {!!notice && <Notice error={error}>{t(notice)}</Notice>}
      {price ? <>
        <Text style={s.emphasis}>{t("내부 테스트용입니다. Google Play에서 테스트 카드만 선택하세요.")}</Text>
        <Submit label={t("환불 제한에 동의하고 {price} 결제", { price })}
          disabled={disabled} busy={busy} onPress={() => run("buy")} />
        <LinkButton label={t("취소")} quiet disabled={busy} onPress={cancel} />
      </> : <View style={s.row}>
        <LinkButton label={t("포인트 충전")} disabled={busy || disabled} onPress={() => run("quote")} />
        <LinkButton label={t("구매 복구")} quiet disabled={busy || disabled} onPress={() => run("recover")} />
      </View>}
    </>}
  </View>;
}

const s = StyleSheet.create({
  panel: { gap: 10, padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 16 },
  product: { fontSize: 17, fontWeight: "700", color: colors.textPrimary },
  copy: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  emphasis: { fontSize: 15, lineHeight: 23, fontWeight: "600", color: colors.textPrimary },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
});
