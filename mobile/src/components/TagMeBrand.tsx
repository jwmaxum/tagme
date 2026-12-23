import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { colors } from "../theme/tokens";

function Mark({ inverse = false }: { inverse?: boolean }) {
  const ink = inverse ? "white" : colors.brand;
  return (
    <G>
      <Path d="M3 9 Q3 3 9 3 H22 Q25 3 27 5 L38 16 Q42 20 38 24 L25 37 Q21 41 17 37 L5 25 Q3 23 3 20 Z" fill={ink} />
      <Circle cx="12" cy="12" r="3.4" fill={inverse ? colors.brand : "white"} />
      <Path d="M18 20 L23 15 L29 21 L22 28 L17 23" fill="none" stroke={inverse ? colors.brand : "white"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </G>
  );
}

export function Wordmark() {
  return (
    <View {...(Platform.OS === "web" && { dir: "ltr" })} style={styles.wordmark} accessible accessibilityLabel="TagMe">
      <Svg width={34} height={34} viewBox="0 0 42 42"><Mark /></Svg>
      <Text style={styles.name}>TagMe</Text>
    </View>
  );
}

// Decorative sample cards. No contact details or scannable payload are embedded.
export function CardArt({ compact = false }: { compact?: boolean }) {
  return (
    <View pointerEvents="none" aria-hidden style={compact ? styles.smallArt : styles.art}>
      <Svg width="100%" height="100%" viewBox="0 0 480 330">
        <Defs>
          <LinearGradient id="ruby" x1="0%" x2="85%" y1="0%" y2="100%">
            <Stop offset="0" stopColor="#F13C4F" />
            <Stop offset="0.56" stopColor="#CC1334" />
            <Stop offset="1" stopColor="#961124" />
          </LinearGradient>
          <LinearGradient id="paper" x1="0%" x2="80%" y1="10%" y2="100%">
            <Stop offset="0" stopColor="white" /><Stop offset="1" stopColor="#FFF6F3" />
          </LinearGradient>
        </Defs>
        <G rotation={-14} origin="190,138">
          <Rect x={47} y={56} width={287} height={173} rx={17} fill="#731124" opacity={0.09} />
          <Rect x={47} y={48} width={287} height={173} rx={17} fill="url(#ruby)" />
          {Array.from({ length: 16 }, (_, i) => (
            <Path key={i} d={`M${99 + i * 10} 220 Q${139 + i * 8} ${70 + i * 6} 333 ${69 + i * 8}`} stroke="#FFFFFF" opacity={0.22} strokeWidth={1} fill="none" />
          ))}
          <G transform="translate(69,71) scale(0.8)"><Mark inverse /></G>
          <SvgText x={108} y={96} fontWeight="bold" fontSize={24} fill="white">TagMe</SvgText>
          <Circle cx={74} cy={192} r={5} fill="white" />
          <Path d="M87 192H150" strokeWidth={4} strokeLinecap="round" stroke="#FFFFFF" opacity={0.55} />
        </G>
        <G rotation={10} origin="280,191">
          {[16,11,7,3].map((d) => (
            <Rect key={d} x={136-d/2} y={103+d} width={293+d} height={175+d/2} rx={18+d/2} fill="#572329" opacity={0.036} />
          ))}
          <Rect x={136} y={103} width={293} height={175} rx={18} stroke="#E9DCDA" fill="url(#paper)" />
          <G transform="translate(158,124) scale(0.66)"><Mark /></G>
          <SvgText x={193} y={145} fontWeight="bold" fontSize={20} fill="#1B1C20">TagMe</SvgText>
          <Circle cx={184} cy={208} r={24} fill="#FDE0DF" />
          <Circle cx={184} cy={202} r={7} fill="#C41230" />
          <Path d="M170 220 Q172 210 184 210 Q196 210 198 220" fill="#C41230" />
          <Rect x={222} y={196} width={66} height={8} rx={4} fill="#242329" />
          <Rect x={222} y={215} width={80} height={5} rx={2.5} fill="#B4ACB0" />
          <G transform="translate(331,171)" fill="#23242A">
            {[[0,0],[46,0],[0,46]].map(([x,y]) => (
              <G key={x+":"+y} transform={`translate(${x},${y})`}>
                <Rect width={26} height={26} rx={4} />
                <Rect x={5} y={5} width={16} height={16} rx={1} fill="white" />
                <Rect x={9} y={9} width={8} height={8} rx={1} />
              </G>
            ))}
            <Path d="M30 0h6v9h5v8H30zM31 21h6v11h6v6H30zM0 31h9v10H0zM14 31h11v6H14zM47 30h11v7h-6v6h-6zM63 31h9v12h-6v-6h-3zM31 43h7v7h-7zM43 47h10v7h10v-7h8v12H49v6h-6zM31 56h6v10h4v6H31zM54 64h6v8h-6zM65 63h7v9h-7z"/>
          </G>
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { ...(Platform.OS !== "web" && { direction: "ltr" }), flexDirection: "row", gap: 7, alignItems: "center" },
  name: { color: colors.navy, fontSize: 28, fontWeight: "800", letterSpacing: -1.2 },
  art: { width: "100%", maxWidth: 520, aspectRatio: 480 / 330, alignSelf: "center" },
  smallArt: { width: 116, height: 80 },
});
