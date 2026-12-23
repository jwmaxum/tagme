import React, { useRef, useState } from "react";
import { Globe2, Check, ChevronDown, X } from "lucide-react-native";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "../theme/tokens";
import { useI18n } from "../i18n/Language";
import { locales, labels, type Preference } from "../i18n/catalog";

const choices: Preference[] = ["auto", ...locales];

export function LanguageBar({ staging }: { staging: boolean }) {
  const { locale, preference, choose, t, rtl } = useI18n();
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState(false);
  const busy = useRef(false);
  const dir = rtl ? "rtl" : "ltr";
  async function select(value: Preference) {
    if (busy.current) return;
    busy.current = true;
    setFailure(false);
    try {
      await choose(value);
      setOpen(false);
    } catch {
      setFailure(true);
    } finally {
      busy.current = false;
    }
  }
  return (
    <View style={[s.bar, staging && s.staging]}>
      {staging && <Text style={s.badge}>{t("스테이징 · 테스트 정보만 입력해 주세요")}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel={t("언어") + " · " + labels[locale]}
        accessibilityState={{ expanded: open }}
        style={({pressed})=>[s.button,pressed && s.pressed]} onPress={()=>{setFailure(false);setOpen(true);}}>
        <Globe2 size={17} color={colors.textSecondary} />
        <Text style={s.buttonText}>{labels[locale]}</Text>
        <ChevronDown size={15} color={colors.textSecondary} />
      </Pressable>
      <Modal visible={open} transparent animationType="none" onRequestClose={()=>setOpen(false)}>
        <SafeAreaView style={s.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={()=>setOpen(false)} accessible={false} />
          <View accessibilityViewIsModal {...(Platform.OS==="web" ? {dir} : {})}
            style={[s.sheet, Platform.OS!=="web" && {direction:dir}]}>
            <View style={s.heading}>
              <Text accessibilityRole="header" style={s.title}>{t("언어")}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t("닫기")} style={s.close} onPress={()=>setOpen(false)}>
                <X size={21} color={colors.textPrimary}/>
              </Pressable>
            </View>
            {failure && <Text accessibilityRole="alert" style={s.error}>{t("언어 설정을 저장하지 못했습니다.")}</Text>}
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
              {choices.map(choice=>{
                const selected=choice===preference;
                return <Pressable key={choice} accessibilityRole="radio" accessibilityState={{checked:selected}}
                  onPress={()=>select(choice)} style={({pressed})=>[s.option,selected && s.selected,pressed && s.pressed]}>
                  <View style={s.caption}>
                    <Text style={[s.optionName,selected && s.accent]}>{choice==="auto"?t("자동 감지"):labels[choice]}</Text>
                    {choice==="auto" && <Text style={s.hint}>{t("기기 언어에 맞춰 표시합니다.")}</Text>}
                  </View>
                  {selected && <Check size={21} color={colors.brand}/>}
                </Pressable>;
              })}
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const s=StyleSheet.create({
  bar:{flexDirection:"row",gap:8,alignItems:"center",justifyContent:"flex-end",paddingHorizontal:12,backgroundColor:colors.surface},
  staging:{backgroundColor:colors.amberSoft},
  badge:{flex:1,fontSize:14,lineHeight:21,color:colors.amber,paddingVertical:6},
  button:{flexDirection:"row",gap:6,alignItems:"center",paddingHorizontal:8,minHeight:44,maxWidth:"52%",borderRadius:10},
  buttonText:{color:colors.textPrimary,fontSize:14,lineHeight:21,fontWeight:"600",flexShrink:1},
  pressed:{opacity:0.65},
  overlay:{flex:1,backgroundColor:"rgba(18,22,31,0.48)",justifyContent:"center",alignItems:"center",paddingHorizontal:16},
  sheet:{width:"100%",maxWidth:410,maxHeight:"92%",borderRadius:22,backgroundColor:colors.surface,overflow:"hidden"},
  heading:{flexDirection:"row",alignItems:"center",paddingHorizontal:14,paddingVertical:10,borderBottomWidth:1,borderColor:colors.border},
  title:{flex:1,fontSize:21,lineHeight:31,fontWeight:"700",color:colors.textPrimary,paddingHorizontal:8},
  close:{width:44,height:44,alignItems:"center",justifyContent:"center"},
  content:{padding:12,gap:8},
  option:{flexDirection:"row",minHeight:48,paddingHorizontal:14,paddingVertical:10,gap:12,borderRadius:12,alignItems:"center"},
  caption:{flex:1,gap:2},
  selected:{backgroundColor:colors.brandSoft},
  accent:{fontWeight:"700",color:colors.brand},
  optionName:{fontSize:16,lineHeight:24,color:colors.textPrimary},
  hint:{fontSize:14,lineHeight:21,color:colors.textSecondary},
  error:{fontSize:14,lineHeight:21,color:colors.rose,padding:14},
});
