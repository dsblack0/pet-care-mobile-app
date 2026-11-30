import Ionicons from "@expo/vector-icons/Ionicons";
import { Link, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { unitFor } from "@/components/challenges/ChallengeCard";
import { ProgressBar } from "@/components/home/ProgressBar";
import { colors, fonts } from "@/constants/theme";
import { toDate } from "@/lib/homeData";
import { daysLeft } from "@/lib/format";
import type { Challenge } from "@/types/firestore";

/** Goals this small get one segment per step; bigger ones get a plain bar. */
const MAX_SEGMENTS = 7;
const TRACK = "rgba(122, 84, 24, 0.14)";

type Props = { challenge: Challenge };

export function WeeklyChallengeCard({ challenge }: Props) {
  const { progress, goal, pointReward } = challenge;
  const left = daysLeft(toDate(challenge.endDate));
  const shared = challenge.participants.length > 1;

  const open = () =>
    router.push({
      pathname: "/challenges/[challengeId]",
      params: { challengeId: challenge.challengeId },
    });
  const contribute = () =>
    router.navigate({
      pathname: "/log",
      params: {
        activity: challenge.activityTypes[0],
        t: String(Date.now()),
      },
    });

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Text style={styles.heading}>This week&apos;s family goal</Text>
        <Link href="/challenges" style={styles.viewAll}>
          View all
        </Link>
      </View>
      <Pressable style={styles.card} onPress={open} accessibilityRole="button">
        {shared && (
          <View style={styles.tag}>
            <Ionicons name="people-outline" size={16} color={colors.butterText} />
            <Text style={styles.tagText}>Better together</Text>
          </View>
        )}
        <View style={styles.titleRow}>
          <View style={styles.titleText}>
            <Text style={styles.title}>{challenge.title}</Text>
            <Text style={styles.meta}>
              {progress} of {goal} {unitFor(challenge)} · {left}{" "}
              {left === 1 ? "day" : "days"} left
            </Text>
          </View>
          <View style={styles.pointsPill}>
            <Text style={styles.points}>+{pointReward}</Text>
            <Text style={styles.pointsUnit}>pts</Text>
          </View>
        </View>
        {goal > 0 && goal <= MAX_SEGMENTS ? (
          <View style={styles.segments}>
            {Array.from({ length: goal }, (_, i) => (
              <View
                key={i}
                style={[styles.segment, i < progress && styles.segmentOn]}
              />
            ))}
          </View>
        ) : (
          <ProgressBar
            value={goal > 0 ? progress / goal : 0}
            height={6}
            color={colors.butterText}
          />
        )}
        <Pressable
          style={styles.contribute}
          onPress={contribute}
          accessibilityRole="button"
          accessibilityLabel={`Contribute to ${challenge.title}`}
        >
          <Ionicons name="add" size={18} color={colors.primary} />
          <Text style={styles.contributeText}>Contribute to goal</Text>
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heading: { fontSize: 22, fontFamily: fonts.heading, color: colors.text },
  viewAll: { fontSize: 16, color: colors.text },
  // Honey card: the goal pays out points, and honey marks rewards.
  card: {
    gap: 9,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: colors.butter,
  },
  tag: { flexDirection: "row", alignItems: "center", gap: 6 },
  tagText: {
    fontSize: 13,
    fontFamily: fonts.subheading,
    color: colors.butterText,
  },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  titleText: { flex: 1, gap: 4 },
  title: { fontSize: 17, lineHeight: 23, fontFamily: fonts.heading, color: colors.text },
  meta: { fontSize: 14, color: colors.textMuted },
  // The reward, set apart on the right like a badge.
  pointsPill: {
    alignItems: "center",
    minWidth: 54,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  points: { fontSize: 16, fontFamily: fonts.heading, color: colors.butterText },
  pointsUnit: { fontSize: 11, color: colors.butterText },
  segments: { flexDirection: "row", gap: 8 },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: TRACK },
  segmentOn: { backgroundColor: colors.butterText },
  contribute: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 40,
    marginTop: 4,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  contributeText: { fontSize: 15, fontFamily: fonts.subheading, color: colors.primary },
});
