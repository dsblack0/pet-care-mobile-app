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

/** Ending soon and completed get their own colors; green stays for progress. */
const AMBER = "#A85A14";


/** What one unit of progress is, e.g. "0 / 30 minutes". */
export function unitFor(c: Pick<Challenge, "goal" | "goalType">): string {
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

/** Who a challenge is for: "Shared", "Assigned to Alex", or "Individual". */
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
        {shared
          ? "Shared"
          : ownerName
            ? `Assigned to ${ownerName}`
            : "Individual"}
      </Text>
    </View>
  );
}

/** "2 / 7 days" and the percentage, over one thin bar. */
export function ChallengeProgress({ challenge }: { challenge: Challenge }) {
  const done = challenge.completionStatus === "completed";
  const ratio = challenge.goal > 0 ? challenge.progress / challenge.goal : 0;
  const pct = Math.min(100, Math.round(ratio * 100));
  // Honey when done; sage while in progress.
  const accent = done ? colors.honey : colors.sage;
  const remaining = challenge.goal - challenge.progress;
  const showHint = challenge.completionStatus === "in_progress" && remaining > 0;
  return (
    <View style={styles.progressBlock}>
      <View style={styles.progressText}>
        <Text style={styles.count}>
          {challenge.progress} / {challenge.goal} {unitFor(challenge)}
          {showHint && <Text style={styles.hint}> · {remaining} to go</Text>}
        </Text>
        <Text style={[styles.pct, done && { color: colors.doneText }]}>{pct}%</Text>
      </View>
      <ProgressBar value={ratio} height={6} color={accent} />
    </View>
  );
}

/** Days left (amber when ending soon), or how it ended; plus the reward. */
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
  const timeColor = done ? colors.doneText : endingSoon ? AMBER : colors.textMuted;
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
        <Text style={styles.reward}>{challenge.pointReward} pts</Text>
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
  // The whole card is one button, so screen readers hear one summary.
  const summary = [
    challenge.title,
    challenge.participants.length > 1
      ? "Shared"
      : ownerName
        ? `Assigned to ${ownerName}`
        : "",
    `${challenge.progress} of ${challenge.goal} done`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        closed && styles.closed,
        pressed && styles.pressed,
      ]}
      onPress={() => router.push(`/challenges/${challenge.challengeId}`)}
      accessibilityRole="button"
      accessibilityLabel={summary}
      accessibilityHint="Opens the challenge details"
    >
      <View style={styles.top}>
        <ChallengeIcon challenge={challenge} />
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{challenge.title}</Text>
          <View style={styles.meta}>
            <ChallengeOwner challenge={challenge} ownerName={ownerName} />
            {showSource && <ChallengeSourceBadge challenge={challenge} />}
          </View>
        </View>
        <Ionicons
          name="chevron-forward"
          size={22}
          color={colors.primary}
          style={styles.chevron}
        />
      </View>
      <ChallengeProgress challenge={challenge} />
      <ChallengeFooter challenge={challenge} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  closed: { opacity: 0.65 },
  pressed: { backgroundColor: colors.primarySoft, transform: [{ scale: 0.98 }] },
  chevron: { marginTop: 1 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  titleBlock: { flex: 1, gap: 3 },
  title: { fontSize: 17, fontFamily: fonts.heading, color: colors.text },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 13, color: colors.textMuted },
  progressBlock: { gap: 6 },
  progressText: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  count: { fontSize: 14, fontFamily: fonts.subheading, color: colors.text },
  hint: { color: colors.textMuted },
  pct: { fontSize: 13, fontFamily: fonts.subheading, color: colors.textMuted },
  bottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  time: { fontSize: 13, fontFamily: fonts.subheading },
  reward: { fontSize: 13, fontFamily: fonts.subheading, color: colors.primary },
});
