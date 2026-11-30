import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ChallengeIcon } from "@/components/challenges/ChallengeIcon";
import { ChallengeSourceBadge } from "@/components/challenges/ChallengeSourceBadge";
import { ProgressBar } from "@/components/home/ProgressBar";
import { colors, fonts } from "@/constants/theme";
import { daysLeft } from "@/lib/format";
import { toDate } from "@/lib/homeData";
import type { Challenge, User } from "@/types/firestore";

/** Ending soon and completed get their own colors; purple stays for progress. */
const AMBER = "#A85A14";
const GREEN = "#2E7D4F";

/** What one unit of progress is, e.g. "0 / 30 minutes". */
function unitFor(c: Challenge): string {
  switch (c.goalType) {
    case "duration":
    case "minutes":
      return "minutes";
    case "daily":
      return c.goal === 1 ? "day" : "days";
    case "unique_participants":
      return "family members";
    case "shared_activities":
      return c.goal === 1 ? "shared session" : "shared sessions";
    default:
      return c.goal === 1 ? "session" : "sessions";
  }
}

/** Days and sessions show one dot per step; minutes and big goals use a bar. */
function usesDots(c: Challenge): boolean {
  return c.goalType !== "duration" && c.goalType !== "minutes" && c.goal <= 7;
}

/** Who a challenge is for: "Shared", "For Alex", or "Individual". */
export function ChallengeOwner({
  challenge,
  ownerName,
}: {
  challenge: Challenge;
  ownerName?: string;
}) {
  const shared = challenge.participants.length > 1;
  return (
    <View style={styles.metaItem}>
      <Ionicons
        name={shared ? "people-outline" : "person-outline"}
        size={13}
        color={colors.textMuted}
      />
      <Text style={styles.metaText}>
        {shared ? "Shared" : ownerName ? `For ${ownerName}` : "Individual"}
      </Text>
    </View>
  );
}

/** "2 / 7 days  29%" with per-step segments, or a bar for minutes and big goals. */
export function ChallengeProgress({ challenge }: { challenge: Challenge }) {
  const done = challenge.completionStatus === "completed";
  const ratio = challenge.goal > 0 ? challenge.progress / challenge.goal : 0;
  const pct = Math.min(100, Math.round(ratio * 100));
  const accent = done ? GREEN : colors.primary;
  return (
    <View style={styles.progressBlock}>
      <View style={styles.progressText}>
        <Text style={styles.count}>
          {challenge.progress} / {challenge.goal} {unitFor(challenge)}
        </Text>
        <Text style={[styles.pct, { color: accent }]}>{pct}%</Text>
      </View>
      {usesDots(challenge) ? (
        <View
          style={styles.dots}
          accessibilityLabel={`${challenge.progress} of ${challenge.goal} done`}
        >
          {Array.from({ length: challenge.goal }, (_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i < challenge.progress && { backgroundColor: accent },
              ]}
            />
          ))}
        </View>
      ) : (
        <ProgressBar value={ratio} height={6} color={accent} />
      )}
    </View>
  );
}

/** Clock and days left (amber when ending soon), or how it ended; plus the reward pill. */
export function ChallengeFooter({ challenge }: { challenge: Challenge }) {
  const status = challenge.completionStatus;
  const done = status === "completed";
  const closed = status === "cancelled" || status === "expired";
  const left = daysLeft(toDate(challenge.endDate));
  const endingSoon = !done && !closed && left <= 1;
  const timeText = done
    ? `${challenge.pointReward} Points earned`
    : status === "cancelled"
      ? "Cancelled"
      : status === "expired"
        ? "Expired"
        : `${left} ${left === 1 ? "day" : "days"} left`;
  const timeColor = done ? GREEN : endingSoon ? AMBER : colors.textMuted;
  return (
    <View style={styles.bottom}>
      <View style={styles.metaItem}>
        <Ionicons
          name={done ? "checkmark-circle" : "time-outline"}
          size={15}
          color={timeColor}
        />
        <Text style={[styles.time, { color: timeColor }]}>{timeText}</Text>
      </View>
      {!done && (
        <View style={styles.reward}>
          <Text style={styles.rewardText}>+{challenge.pointReward} Points</Text>
        </View>
      )}
    </View>
  );
}

type Props = {
  challenge: Challenge;
  usersById: Record<string, User>;
  /** Plus families get both AI and default challenges, so AI ones are tagged. */
  showSource: boolean;
};

export function ChallengeCard({ challenge, usersById, showSource }: Props) {
  const status = challenge.completionStatus;
  const closed = status === "cancelled" || status === "expired";
  const ownerName = usersById[challenge.participants[0]?.id ?? ""]?.name;

  return (
    <Pressable
      style={[styles.card, closed && styles.closed]}
      onPress={() => router.push(`/challenges/${challenge.challengeId}`)}
      accessibilityRole="button"
    >
      <View style={styles.top}>
        <ChallengeIcon challenge={challenge} />
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{challenge.title}</Text>
          <View style={styles.meta}>
            {showSource && <ChallengeSourceBadge challenge={challenge} />}
            <ChallengeOwner challenge={challenge} ownerName={ownerName} />
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </View>
      <ChallengeProgress challenge={challenge} />
      <ChallengeFooter challenge={challenge} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  closed: { opacity: 0.65 },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  titleBlock: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  meta: { flexDirection: "row", alignItems: "center", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 13, color: colors.textMuted },
  progressBlock: { gap: 8 },
  progressText: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  count: { fontSize: 14, fontFamily: fonts.subheading, color: colors.text },
  pct: { fontSize: 14, fontFamily: fonts.heading },
  dots: { flexDirection: "row", gap: 6 },
  dot: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.track,
  },
  bottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  time: { fontSize: 13, fontFamily: fonts.subheading },
  reward: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
  },
  rewardText: {
    fontSize: 13,
    fontFamily: fonts.heading,
    color: colors.primary,
  },
});
