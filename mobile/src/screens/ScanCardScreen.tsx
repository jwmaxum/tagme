import { useI18n } from "../i18n/Language";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Contacts from "expo-contacts/legacy";
import { Camera, QrCode, Save, Sparkles, UserPlus } from "lucide-react-native";
import { colors, radii, spacing, touchTarget } from "../theme/tokens";
import { OcrParsedCard, UserCard } from "../types/domain";
import { recognizeBusinessCardImage } from "../services/mlKitOcrService";
import { parseCardQrUri } from "../services/qrPayloadService";

interface ScanCardScreenProps {
  myCard: UserCard;
  onSaveAsMyCard: (card: UserCard) => void;
  onRegisterMutualQrTag: (params: {
    targetUid: string;
    name: string;
    company: string;
    title?: string;
    locationTag?: string;
  }) => void;
}

type ScanMode = "OCR" | "QR";

export function ScanCardScreen({
  myCard,
  onSaveAsMyCard,
  onRegisterMutualQrTag,
}: ScanCardScreenProps) {
  const { t, rtl, locale } = useI18n();
  const [mode, setMode] = useState<ScanMode>("OCR");
  const [engineLabel, setEngineLabel] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  React.useEffect(() => setStatusMessage(null), [locale]);
  const [busy, setBusy] = useState(false);

  // Parsed OCR form fields
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");
  const [locationTag, setLocationTag] = useState(
    myCard.locationTag ?? "서울 코엑스 · 스타트업 페어"
  );

  // QR scan input (also supports live camera barcode callback)
  const [qrInput, setQrInput] = useState(
    "tagme://card?v=1&cid=card_new_peer&uid=uid_new_peer&n=%EA%B0%95%EB%8F%84%ED%98%84&c=%EC%95%8C%ED%8C%8C%EC%BB%B4%ED%8D%BC%EB%8B%88&ti=BD%20Lead&loc=%EC%84%9C%EC%9A%B8%20%EC%BD%94%EC%97%91%EC%8A%A4"
  );

  const applyParsedResult = (parsed: OcrParsedCard, engine: string) => {
    setName(parsed.name);
    setTitle(parsed.title);
    setDepartment(parsed.department);
    setCompany(parsed.company);
    setPhone(parsed.phone);
    setEmail(parsed.email);
    setWebsite(parsed.website);
    setAddress(parsed.address);
    setEngineLabel(engine);
  };

  const handleCaptureAndRecognize = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setStatusMessage(t("카메라 권한이 필요합니다. 입력한 내용은 유지됩니다."));
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.85 });
      if (result.canceled || !result.assets[0]?.uri) return;
      const ocr = await recognizeBusinessCardImage(result.assets[0].uri);
      if (ocr.engine === "SIMULATED_FALLBACK") {
        setStatusMessage(t("촬영한 명함을 읽을 수 없습니다. 샘플로 체험해 보세요."));
        return;
      }
      applyParsedResult(ocr.parsed, ocr.engine);
      setStatusMessage(t("촬영한 명함 정보를 불러왔습니다."));
    } catch {
      setStatusMessage(t("명함 인식 중 오류가 발생했습니다."));
    } finally {
      setBusy(false);
    }
  };

  const handleRunSampleOcr = async () => {
    setBusy(true);
    try {
      const ocr = await recognizeBusinessCardImage("demo://sample.jpg");
      applyParsedResult(ocr.parsed, ocr.engine);
      setStatusMessage(t("샘플 명함을 분석했습니다."));
    } catch {
      setStatusMessage(t("명함 인식 중 오류가 발생했습니다."));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToPhoneContacts = async () => {
    if (!name.trim() || !phone.trim()) {
      setStatusMessage(t("이름과 전화번호를 입력해 주세요."));
      return;
    }
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== "granted") {
        setStatusMessage(t("연락처 권한이 없어 저장하지 못했습니다."));
        return;
      }
      await Contacts.addContactAsync({
        [Contacts.Fields.ContactType]: Contacts.ContactTypes.Person,
        [Contacts.Fields.Name]: name.trim(),
        [Contacts.Fields.FirstName]: name.trim(),
        [Contacts.Fields.Company]: company.trim(),
        [Contacts.Fields.JobTitle]: title.trim(),
        [Contacts.Fields.PhoneNumbers]: [
          { label: "mobile", number: phone.trim() },
        ],
        [Contacts.Fields.Emails]: email.trim()
          ? [{ label: "work", email: email.trim() }]
          : [],
        [Contacts.Fields.Note]: locationTag.trim()
          ? `TagMe ${t("만난 장소")} · ${locationTag.trim()}`
          : t("TagMe 명함 인식 저장"),
      });
      setStatusMessage(t("{name} 님을 기기 연락처에 저장했습니다.", { name: name.trim() }));
    } catch {
      setStatusMessage(t("기기 연락처에 저장할 수 없습니다."));
    }
  };

  const handleApplyAsMyQrCard = () => {
    if (!name.trim() || !company.trim() || !phone.trim() || !email.trim()) {
      setStatusMessage(t("이름, 회사, 전화번호, 이메일을 모두 입력해 주세요."));
      return;
    }
    onSaveAsMyCard({
      ...myCard,
      name: name.trim(),
      title: title.trim() || undefined,
      department: department.trim() || undefined,
      company: company.trim(),
      phone: phone.trim(),
      email: email.trim(),
      website: website.trim() || undefined,
      address: address.trim() || undefined,
      locationTag: locationTag.trim() || undefined,
      updatedAtIso: new Date().toISOString(),
    });
    setStatusMessage(t("내 명함 탭에서 새 QR 명함을 확인하세요."));
  };

  const handleSubmitQrTag = () => {
    const parsed = parseCardQrUri(qrInput);
    if (!parsed || !parsed.ownerUid) {
      setStatusMessage(t("올바른 TagMe 체험용 QR이 아닙니다."));
      return;
    }
    onRegisterMutualQrTag({
      targetUid: parsed.ownerUid,
      name: parsed.name || t("신규 연결"),
      company: parsed.company || t("미상"),
      title: parsed.title,
      locationTag: parsed.locationTag ?? locationTag.trim(),
    });
    setStatusMessage(
      t("{name} 님이 인맥 맵에 1촌으로 추가됐습니다.", { name: parsed.name || parsed.ownerUid })
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>{t("명함 인식 및 QR")}</Text>

      <View style={styles.segment}>
        <Pressable
          style={[styles.segBtn, mode === "OCR" && styles.segBtnActive]}
          onPress={() => setMode("OCR")}
        >
          <Camera size={16} color={mode === "OCR" ? "#FFFFFF" : colors.textSecondary} />
          <Text style={[styles.segText, mode === "OCR" && styles.segTextActive]}>
            {t("종이 명함")}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, mode === "QR" && styles.segBtnActive]}
          onPress={() => setMode("QR")}
        >
          <QrCode size={16} color={mode === "QR" ? "#FFFFFF" : colors.textSecondary} />
          <Text style={[styles.segText, mode === "QR" && styles.segTextActive]}>
            {t("명함 QR")}
          </Text>
        </Pressable>
      </View>

      {statusMessage ? (
        <View style={styles.statusBox}>
          <Text style={styles.statusText}>{statusMessage}</Text>
        </View>
      ) : null}

      {mode === "OCR" ? (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{t("명함 스캔")}</Text>
          <Text style={styles.panelDesc}>
            {t("기기에서 명함을 인식하거나 샘플을 선택한 뒤 아래에서 정보를 확인하세요.")}
          </Text>

          <View style={styles.btnRow}>
            <Pressable
              style={styles.primaryBtn}
              onPress={handleCaptureAndRecognize}
              disabled={busy}
            >
              <Camera size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>{t("명함 촬영")}</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={handleRunSampleOcr}
              disabled={busy}
            >
              <Sparkles size={16} color={colors.indigo} />
              <Text style={styles.secondaryBtnText}>{t("샘플 인식")}</Text>
            </Pressable>
          </View>

          {engineLabel ? (
            <Text style={styles.engineBadge}>{t("인식 방식")} · {engineLabel === "SIMULATED_FALLBACK" ? t("샘플") : "ML Kit"}</Text>
          ) : null}

          <View style={styles.form}>
            <Field label={t("이름") + " *"} value={name} onChangeText={setName} placeholder="홍길동" />
            <Field label={t("회사") + " *"} value={company} onChangeText={setCompany} placeholder="넥스트웨이브 AI" />
            <Field label={t("직책")} value={title} onChangeText={setTitle} placeholder="CTO / Product Lead" />
            <Field label={t("부서")} value={department} onChangeText={setDepartment} placeholder={t("부서")} />
            <Field label={t("전화번호") + " *"} value={phone} onChangeText={setPhone} placeholder="010-1234-5678" />
            <Field label={t("이메일") + " *"} value={email} onChangeText={setEmail} placeholder="name@company.com" />
            <Field label={t("만난 장소")} value={locationTag} onChangeText={setLocationTag} placeholder={t("행사 또는 장소")} />
            <Field label={t("웹사이트")} value={website} onChangeText={setWebsite} placeholder="https://..." />
            <Field label={t("주소")} value={address} onChangeText={setAddress} placeholder={t("주소")} />
          </View>

          <View style={styles.btnRow}>
            <Pressable style={styles.secondaryBtn} onPress={handleSaveToPhoneContacts}>
              <Save size={16} color={colors.indigo} />
              <Text style={styles.secondaryBtnText}>{t("기기 연락처 저장")}</Text>
            </Pressable>
            <Pressable style={styles.primaryBtn} onPress={handleApplyAsMyQrCard}>
              <QrCode size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>{t("내 QR 명함 생성")}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{t("상대방 명함 등록")}</Text>
          <Text style={styles.panelDesc}>
            {t("체험용 QR 링크로 명함을 등록하면 인맥 맵에서 1촌과 공통 지인을 확인할 수 있습니다.")}
          </Text>
          <Text style={styles.label}>{t("체험용 QR 링크")}</Text>
          <TextInput
            accessibilityLabel={t("체험용 QR 링크")}
            style={[styles.input, styles.multilineInput, { writingDirection: "ltr", textAlign: rtl ? "right" : "left" }]}
            value={qrInput}
            onChangeText={setQrInput}
            multiline
          />
          <Field
            label={t("만난 장소")}
            value={locationTag}
            onChangeText={setLocationTag}
            placeholder={t("행사 또는 장소")}
          />
          <Pressable style={[styles.primaryBtn, { flexBasis: "auto" }]} onPress={handleSubmitQrTag}>
            <UserPlus size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>{t("QR 등록 및 1촌 연결")}</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        accessibilityLabel={props.label}
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={colors.textMuted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 36 },
  heading: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  segment: {
    flexDirection: "row",
    backgroundColor: colors.bgSubtle,
    borderRadius: radii.md,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    paddingVertical: 9,
    flex: 1,
    minHeight: touchTarget.minSize,
    borderRadius: radii.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  segBtnActive: { backgroundColor: colors.navy },
  segText: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700", color: colors.textSecondary },
  segTextActive: { color: "#FFFFFF" },
  statusBox: {
    backgroundColor: colors.brandSoft,
    borderColor: colors.brandBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  statusText: { fontSize: 14, lineHeight: 21, fontWeight: "600", color: colors.indigo },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  panelTitle: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  panelDesc: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  btnRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  primaryBtn: {
    paddingVertical: 9,
    flexGrow: 1, flexBasis: 136,
    minHeight: touchTarget.minSize,
    borderRadius: radii.md,
    backgroundColor: colors.indigo,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  primaryBtnText: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  secondaryBtn: {
    paddingVertical: 9,
    flexGrow: 1, flexBasis: 136,
    minHeight: touchTarget.minSize,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.indigo,
    backgroundColor: colors.indigoSoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  secondaryBtnText: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700", color: colors.indigo },
  engineBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.emerald,
  },
  form: { gap: spacing.sm },
  fieldWrap: { gap: 4 },
  label: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
  input: {
    minHeight: touchTarget.minSize,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    backgroundColor: colors.bg,
  },
  multilineInput: {
    minHeight: 72,
    paddingVertical: spacing.sm,
    textAlignVertical: "top",
  },
});
