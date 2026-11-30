import { StyleSheet, View } from "react-native";

import { colors } from "@/constants/theme";

export function ProgressBar({
  value,
  height = 8,
  color = colors.primary,
}: {
  value: number;
  height?: number;
  color?: string;
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View
        style={[
          styles.fill,
          { width: `${pct}%`, borderRadius: height / 2, backgroundColor: color },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.track, overflow: "hidden" },
  fill: { height: "100%" },
});
