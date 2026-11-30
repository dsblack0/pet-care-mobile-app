import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ProgressBar } from "@/components/home/ProgressBar";
import { colors, fonts } from "@/constants/theme";
import type { Level, Pet, Reward } from "@/types/firestore";

type Props = {
  pet: Pet;
  level: Level | null;
  /** Total points at which the current level began. */
  levelStart: number;
  nextReward: Reward | null;
};

/** Family level and points on top, then the next reward below a divider. */
export function LevelRewardCard({ pet, level, levelStart, nextReward }: Props) {
  const total = pet.totalPoints;
  const levelEnd = level ? Number(level.nextLevelPoints) : 0;
  // Progress within this level, measured from where it began, not from zero.
  const hasNext = levelEnd > levelStart && levelEnd > total;
  const ratio = hasNext ? (total - levelStart) / (levelEnd - levelStart) : 1;
  const toReward = nextReward ? nextReward.pointRequirement - total : 0;

  return (
    <View style={styles.card}>
      <View style={styles.levelRow}>
        <View style={styles.levelText}>
          <Text style={styles.eyebrow}>Family level {pet.level}</Text>
          <Text style={styles.levelTitle} numberOfLines={1}>
            {level?.title || `Level ${pet.level}`}
          </Text>
        </View>
        <Text style={styles.points}>{total.toLocaleString()} pts</Text>
      </View>
      <ProgressBar value={ratio} height={6} />
      <Text style={styles.muted}>
        {hasNext
          ? `${(levelEnd - total).toLocaleString()} more points to Level ${pet.level + 1}`
          : "Top level reached"}
      </Text>

      <View style={styles.divider} />

      <Pressable
        style={({ pressed }) => [styles.rewardRow, pressed && styles.pressed]}
        onPress={() => router.push("/challenges/rewards")}
        accessibilityRole="button"
        accessibilityLabel={
          nextReward
            ? `Next reward, ${nextReward.name}, ${toReward} points to go`
            : "Rewards"
        }
      >
        <View style={styles.rewardIcon}>
          <Ionicons name="gift-outline" size={22} color={colors.butterText} />
        </View>
        <View style={styles.rewardText}>
          <Text style={styles.rewardEyebrow}>NEXT REWARD</Text>
          <Text style={styles.rewardName} numberOfLines={1}>
            {nextReward ? nextReward.name : "All rewards unlocked"}
          </Text>
          <Text style={styles.rewardHint}>
            {nextReward
              ? `${toReward.toLocaleString()} more points to unlock`
              : "See what you've earned"}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.butterText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  levelRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  levelText: { flexShrink: 1, gap: 2 },
  eyebrow: { fontSize: 13, color: colors.textMuted },
  levelTitle: { fontSize: 19, fontFamily: fonts.heading, color: colors.text },
  points: { fontSize: 19, fontFamily: fonts.heading, color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  // Honey is reserved for rewards.
  rewardRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  pressed: { opacity: 0.7 },
  rewardIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.butter,
    alignItems: "center",
    justifyContent: "center",
  },
  rewardText: { flex: 1, gap: 1 },
  rewardEyebrow: {
    fontSize: 11,
    letterSpacing: 0.5,
    fontFamily: fonts.subheading,
    color: colors.butterText,
  },
  rewardName: { fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  rewardHint: { fontSize: 13, color: colors.textMuted },
});
