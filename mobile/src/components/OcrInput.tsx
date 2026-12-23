import React, { useEffect, useRef, useState } from "react";
import { PermissionsAndroid, Platform, StyleSheet, Text, View } from "react-native";
import { requireOptionalNativeModule } from "expo";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import { httpsCallable } from "firebase/functions";
import { parseBusinessCardText } from "../services/cardOcrParser";
import { validEmail } from "../services/authForm";
import { getTagMeFunctions } from "../services/firebase";
import { useI18n } from "../i18n/Language";
import { colors } from "../theme/tokens";
import { LinkButton, Notice, Submit } from "./AccountForm";

type Readout = { text: string; email: string; phone: string; scanProof: string };
export type ScannedCard = Omit<Readout,"text"> & {
  name:string; alternateName:string; company:string; title:string; department:string;
  address:string; website:string; devicePhone:string;
};
const nativeLine = Platform.OS === "android"
  ? requireOptionalNativeModule<{ read: (proof: string) => Promise<string> }>("TagMeDevice") : null;

async function deviceCheck(proof: string) {
  if (!nativeLine) return "";
  try {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS);
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return "";
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([nativeLine.read(proof), new Promise<string>(resolve => {
        timer = setTimeout(() => resolve(""), 15000);
      })]);
    } finally { clearTimeout(timer); }
  } catch { return ""; }
}

function clearTemporary(uri: string) {
  if (Platform.OS === "web" || !uri) return;
  try {
    const file = new File(uri);
    if (file.uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/") && file.exists) file.delete();
  } catch { /* Never touch the source photo library. */ }
}

async function prepare(asset: Picker.ImagePickerAsset) {
  let temporary = "";
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > 1800) {
      context.resize(asset.width >= asset.height ? {width: 1800} : {height: 1800});
    }
    const rendered = await context.renderAsync();
    const image = await rendered.saveAsync({ compress: 0.88, base64:true, format:SaveFormat.JPEG });
    temporary = image.uri;
    if (!image.base64 || image.base64.length > 4000000) throw new Error();
    return image.base64;
  } finally {
    clearTemporary(temporary);
    clearTemporary(asset.uri);
  }
}

export function OcrInput({ own, forComposition, onScanned }: {
  own?:boolean; forComposition?:boolean; onScanned:(card:ScannedCard, original?:string)=>void;
}) {
  const { locale,t } = useI18n();
  const active = useRef(true);
  const working = useRef(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  useEffect(()=>{ active.current=true; return ()=>{active.current=false;}; },[]);
  async function start(camera:boolean) {
    if (working.current) return;
    working.current = true;
    setError("");
    setBusy(true);
    try {
      const functions = getTagMeFunctions();
      if (!functions) throw new Error();
      if (camera && Platform.OS !== "web" && !(await Picker.requestCameraPermissionsAsync()).granted) {
        return setError("카메라 접근을 허용하거나 사진을 선택해 주세요.");
      }
      const pick = camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync;
      const result = await pick({mediaTypes:["images"], quality:1, exif:false, base64: !!(own || forComposition)});
      if (result.canceled) return;
      const asset = result.assets[0];
      const image = await prepare(asset);
      // Keep the local source in the current UI session only. The callable
      // receives the smaller OCR image and no file path or original photo.
      const original = own || forComposition
        ? asset.uri.startsWith("data:image/") && asset.uri.length <= 16000000 ? asset.uri
          : "data:image/jpeg;base64," + (asset.base64 && asset.base64.length <= 16000000 ? asset.base64 : image)
        : undefined;
      if (!active.current) return;
      const scan = httpsCallable<{action:"scan";locale:string;image:string},Readout>(
        functions, "accountCard", {timeout:95000});
      const {data} = await scan({action:"scan", locale, image});
      if (!active.current || !data?.text || !data.scanProof) throw new Error();
      if (own && !validEmail(data.email)) {
        return setError("명함 이메일이 보이도록 다시 촬영하거나 직접 입력으로 가입해 주세요.");
      }
      const parsed = parseBusinessCardText(data.text);
      const devicePhone = own && data.phone ? await deviceCheck(data.scanProof) : "";
      if (active.current) onScanned({
        name: parsed.name, alternateName:"", company:parsed.company, title:parsed.title,
        department:parsed.department, phone:data.phone || parsed.phone, email:data.email,
        address:parsed.address, website:parsed.website, scanProof:data.scanProof, devicePhone,
      }, original);
    } catch (e) {
      if (active.current) setError((e as {code?:string})?.code==="functions/resource-exhausted"
        ? "요청이 많습니다. 10분 후 다시 시도해 주세요." : "명함을 읽지 못했습니다. 밝은 곳에서 다시 촬영해 주세요.");
    } finally {
      working.current=false;
      if (active.current) setBusy(false);
    }
  }
  return <View style={s.group}>
    <Text style={s.hint}>{t("명함이 화면에 꽉 차게 촬영하세요. 사진은 Firebase 서버에서 읽고 보관하지 않습니다.")}</Text>
    {own && <Text style={s.hint}>{t(nativeLine
      ? "허용 시 기기 번호와 명함 번호를 비교합니다. 일치하면 Verified가 표시됩니다."
      : "이 앱에서는 기기 번호를 확인할 수 없어 Verified 없이 등록됩니다.")}</Text>}
    {!!error && <Notice error>{t(error)}</Notice>}
    <Submit label={t(busy ? "명함 읽는 중…" : "명함 촬영")} onPress={()=>void start(true)} busy={busy} disabled={busy}/>
    <LinkButton label={t("사진에서 명함 선택")} disabled={busy} onPress={()=>void start(false)}/>
  </View>;
}
const s = StyleSheet.create({
  group:{gap:12}, hint:{color:colors.textSecondary,fontSize:15,lineHeight:23},
});
