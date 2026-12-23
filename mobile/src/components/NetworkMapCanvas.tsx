import { useI18n } from "../i18n/Language";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Line, Text as SvgText } from "react-native-svg";
import { cmuPrimitives, colors, radii, spacing } from "../theme/tokens";
import { FirstDegreeNode, SecondDegreeNode } from "../types/domain";

interface NetworkMapCanvasProps {
  myName: string;
  firstDegree: FirstDegreeNode[];
  secondDegree: SecondDegreeNode[];
  selectedUid: string | null;
  onSelectNode: (uid: string) => void;
}

const CANVAS_W = 340;
const CANVAS_H = 310;
const CENTER_X = CANVAS_W / 2;
const CENTER_Y = CANVAS_H / 2;
const RING_1_RADIUS = 74;
const RING_2_RADIUS = 128;

export function NetworkMapCanvas({
  myName,
  firstDegree,
  secondDegree,
  selectedUid,
  onSelectNode,
}: NetworkMapCanvasProps) {
  const { t } = useI18n();
  const firstPositions = new Map<string, { x: number; y: number }>();
  firstDegree.forEach((node, idx) => {
    const angle = (2 * Math.PI * idx) / Math.max(firstDegree.length, 1) - Math.PI / 2;
    firstPositions.set(node.uid, {
      x: CENTER_X + RING_1_RADIUS * Math.cos(angle),
      y: CENTER_Y + RING_1_RADIUS * Math.sin(angle),
    });
  });

  const secondPositions = new Map<string, { x: number; y: number }>();
  secondDegree.forEach((node, idx) => {
    const angle =
      (2 * Math.PI * idx) / Math.max(secondDegree.length, 1) - Math.PI / 4;
    secondPositions.set(node.uid, {
      x: CENTER_X + RING_2_RADIUS * Math.cos(angle),
      y: CENTER_Y + RING_2_RADIUS * Math.sin(angle),
    });
  });

  return (
    <View style={styles.wrapper}>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.navy }]} />
          <Text style={styles.legendText}>{t("나")}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.emerald }]} />
          <Text style={styles.legendText}>{t("1촌")} ({firstDegree.length})</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: cmuPrimitives.blueThread }]} />
          <Text style={styles.legendText}>{t("2촌")} ({secondDegree.length})</Text>
        </View>
      </View>

      <View style={styles.svgContainer}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}>
          {/* Concentric guide rings */}
          <Circle
            cx={CENTER_X}
            cy={CENTER_Y}
            r={RING_1_RADIUS}
            stroke={colors.border}
            strokeWidth={1}
            strokeDasharray="4,4"
            fill="none"
          />
          <Circle
            cx={CENTER_X}
            cy={CENTER_Y}
            r={RING_2_RADIUS}
            stroke={colors.border}
            strokeWidth={1}
            strokeDasharray="4,4"
            fill="none"
          />

          {/* 0 -> 1st-degree solid mutual edges */}
          {firstDegree.map((node) => {
            const pos = firstPositions.get(node.uid)!;
            return (
              <Line
                key={`e1-${node.uid}`}
                x1={CENTER_X}
                y1={CENTER_Y}
                x2={pos.x}
                y2={pos.y}
                stroke={colors.emerald}
                strokeWidth={2.2}
                opacity={0.75}
              />
            );
          })}

          {/* 1st -> 2nd-degree mutual-overlap dashed bridge edges */}
          {secondDegree.map((node) => {
            const targetPos = secondPositions.get(node.uid)!;
            return node.bridgeUids.map((bridgeUid) => {
              const bridgePos = firstPositions.get(bridgeUid);
              if (!bridgePos) return null;
              const isHighlighted =
                selectedUid === node.uid || selectedUid === bridgeUid;
              return (
                <Line
                  key={`e2-${bridgeUid}-${node.uid}`}
                  x1={bridgePos.x}
                  y1={bridgePos.y}
                  x2={targetPos.x}
                  y2={targetPos.y}
                  stroke={isHighlighted ? cmuPrimitives.carnegieRed : "#A1A1AA"}
                  strokeWidth={isHighlighted ? 2.4 : 1.4}
                  strokeDasharray="5,4"
                />
              );
            });
          })}

          {/* Center node (Me) */}
          <G>
            <Circle
              cx={CENTER_X}
              cy={CENTER_Y}
              r={24}
              fill={colors.navy}
              stroke="#FFFFFF"
              strokeWidth={3}
            />
            <SvgText
              x={CENTER_X}
              y={CENTER_Y + 4}
              fill="#FFFFFF"
              fontSize={11}
              fontWeight="700"
              textAnchor="middle"
            >
              {myName.slice(0, 3)}
            </SvgText>
          </G>

          {/* 1st-degree nodes */}
          {firstDegree.map((node) => {
            const pos = firstPositions.get(node.uid)!;
            const isSelected = selectedUid === node.uid;
            return (
              <G key={`n1-${node.uid}`} onPress={() => onSelectNode(node.uid)}>
                <Circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 24 : 21}
                  fill={colors.emerald}
                  stroke={isSelected ? colors.navy : "#FFFFFF"}
                  strokeWidth={isSelected ? 3 : 2.5}
                />
                <SvgText
                  x={pos.x}
                  y={pos.y + 4}
                  fill="#FFFFFF"
                  fontSize={10.5}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {node.card.name.slice(0, 3)}
                </SvgText>
              </G>
            );
          })}

          {/* 2nd-degree nodes (CMU Blue Thread, Carnegie Red when selected) */}
          {secondDegree.map((node) => {
            const pos = secondPositions.get(node.uid)!;
            const isSelected = selectedUid === node.uid;
            const nodeFill = isSelected
              ? cmuPrimitives.carnegieRed
              : cmuPrimitives.blueThread;
            return (
              <G key={`n2-${node.uid}`} onPress={() => onSelectNode(node.uid)}>
                <Circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 23 : 19}
                  fill={nodeFill}
                  stroke={isSelected ? colors.navy : "#FFFFFF"}
                  strokeWidth={isSelected ? 3 : 2}
                />
                <SvgText
                  x={pos.x}
                  y={pos.y + 3.5}
                  fill="#FFFFFF"
                  fontSize={10}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {node.name.slice(0, 3)}
                </SvgText>
                {/* Badge: mutual bridge count */}
                <Circle
                  cx={pos.x + 15}
                  cy={pos.y - 14}
                  r={8.5}
                  fill={node.isUnlocked ? colors.emerald : cmuPrimitives.goldThread}
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
                <SvgText
                  x={pos.x + 15}
                  y={pos.y - 10.5}
                  fill={node.isUnlocked ? "#FFFFFF" : cmuPrimitives.charcoal}
                  fontSize={9}
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {node.mutualCount}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </View>

      <Text style={styles.helperNote}>
        {t("지인을 눌러 프로필과 공통 지인을 확인하세요.")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  svgContainer: {
    alignSelf: "center",
    width: "100%",
    maxWidth: CANVAS_W,
    aspectRatio: CANVAS_W / CANVAS_H,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: spacing.xs,
  },
  helperNote: {
    textAlign: "center",
    fontSize: 14, lineHeight: 21,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});
