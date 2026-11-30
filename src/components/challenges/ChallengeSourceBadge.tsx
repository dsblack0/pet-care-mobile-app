import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/constants/theme";
import { challengeSource } from "@/lib/challengesData";
import type { Challenge } from "@/types/firestore";

const LOOK: Record<
  "ai" | "custom",
  { label: string; icon: ComponentProps<typeof Ionicons>["name"] }
> = {
  ai: { label: "AI suggestion", icon: "sparkles-outline" },
  custom: { label: "Added by owner", icon: "create-outline" },
};

/** Quiet note on who made a challenge. Default challenges are the norm, so they get none. */
export function ChallengeSourceBadge({ challenge }: { challenge: Challenge }) {
  const source = challengeSource(challenge);
  if (source !== "ai" && source !== "custom") return null;
  const look = LOOK[source];
  return (
    <View style={styles.row}>
      <Ionicons name={look.icon} size={12} color={colors.textMuted} />
      <Text style={styles.text}>{look.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 3 },
  text: { fontSize: 13, fontFamily: fonts.subheading, color: colors.textMuted },
});
