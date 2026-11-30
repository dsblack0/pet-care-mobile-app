import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";

import { unitFor } from "@/components/challenges/ChallengeCard";
import { ProgressBar } from "@/components/home/ProgressBar";
import { colors, fonts } from "@/constants/theme";
import { logFeedbackStore } from "@/lib/store";

/** How long the banner stays before it hides itself. */
const VISIBLE_MS = 8000;
const GREEN = "#2E7D4F";

/** Floats over Home once after saving a log: which challenges it moved, or none. */
export function LogFeedbackBanner() {
  const items = logFeedbackStore.useValue();

  useEffect(() => {
    if (!items) return;
    const timer = setTimeout(() => logFeedbackStore.set(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [items]);

  if (!items) return null;

  return (
    <Animated.View
      entering={FadeInUp}
      exiting={FadeOutUp}
      style={styles.banner}
      accessibilityRole="alert"
    >
      <View style={styles.header}>
        <Ionicons name="checkmark-circle" size={22} color={GREEN} />
        <Text style={styles.heading}>Memory logged</Text>
        <Pressable
          onPress={() => logFeedbackStore.set(null)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        >
          <Ionicons name="close" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      {items.length === 0 ? (
        <Text style={styles.muted}>
          This didn&apos;t count toward any challenge.
        </Text>
      ) : (
        items.map((item) => (
          <View key={item.challengeId} style={styles.item}>
            <View style={styles.itemTop}>
              <Text style={styles.title} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.muted, item.completed && styles.done]}>
                {item.completed
                  ? `Complete · +${item.pointReward} pts`
                  : `${item.progress} / ${item.goal} ${unitFor(item)}`}
              </Text>
            </View>
            <ProgressBar
              value={item.goal > 0 ? item.progress / item.goal : 0}
              height={4}
              color={item.completed ? GREEN : colors.primary}
            />
          </View>
        ))
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  heading: { flex: 1, fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  item: { gap: 6 },
  itemTop: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 10,
  },
  title: { flex: 1, fontSize: 14, fontFamily: fonts.subheading, color: colors.text },
  muted: { fontSize: 13, fontFamily: fonts.subheading, color: colors.textMuted },
  done: { color: GREEN },
});
