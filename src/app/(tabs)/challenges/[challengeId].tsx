import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  ChallengeFooter,
  ChallengeOwner,
  ChallengeProgress,
} from "@/components/challenges/ChallengeCard";
import { ChallengeIcon } from "@/components/challenges/ChallengeIcon";
import { ChallengeSourceBadge } from "@/components/challenges/ChallengeSourceBadge";
import { HomeHeader } from "@/components/home/HomeHeader";
import { SectionHeader } from "@/components/log/SectionHeader";
import { currentUserId } from "@/lib/auth";
import { colors, fonts } from "@/constants/theme";
import { useIsPetOwner } from "@/hooks/useIsPetOwner";
import { usePets } from "@/hooks/usePets";
import {
  CANCEL_REASONS,
  cancelChallenge,
  fetchChallengeDetail,
  type ChallengeDetail,
  type ContributionRow,
} from "@/lib/challengesData";
import { activityLabel, daysLeft, initial, isSameDay } from "@/lib/format";
import { toDate } from "@/lib/homeData";
import { dataVersionStore, selectedPetStore } from "@/lib/store";

const MEMBER_COLORS = [
  { bg: colors.primarySoft, fg: colors.primary },
  { bg: colors.peach, fg: colors.peachText },
  { bg: colors.mint, fg: colors.mintText },
  { bg: colors.butter, fg: colors.butterText },
];

export default function ChallengeProgressScreen() {
  const { challengeId } = useLocalSearchParams<{ challengeId: string }>();
  const { pets, pet } = usePets();
  const dataVersion = dataVersionStore.useValue();
  const [detail, setDetail] = useState<ChallengeDetail | null>(null);
  const [confirming, setConfirming] = useState(false);
  const isOwner = useIsPetOwner(detail?.challenge.petId.id);

  useEffect(() => {
    if (!challengeId) return;
    (async () => setDetail(await fetchChallengeDetail(challengeId)))();
  }, [challengeId, dataVersion]);

  // A challenge belongs to one pet; switching pets goes back to the list.
  const selectPet = (id: string) => {
    selectedPetStore.set(id);
    router.back();
  };

  // Cancel opens a popup asking why; picking a reason cancels.
  const cancel = async (reason: string) => {
    if (!detail) return;
    try {
      await cancelChallenge(detail.challenge.challengeId, reason);
      router.back();
    } catch (e) {
      setConfirming(false);
      Alert.alert(
        "Could not cancel",
        e instanceof Error ? e.message : String(e),
      );
    }
  };

  const c = detail?.challenge;
  const left = c ? daysLeft(toDate(c.endDate)) : 0;
  const active = c?.completionStatus === "in_progress";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={selectPet}
        eyebrow="Challenge Progress"
        compact
        showBack
      />
      {c && detail && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.card, styles.summary]}>
            <View style={styles.summaryTop}>
              <ChallengeIcon challenge={c} />
              <View style={styles.flex}>
                <Text style={styles.title}>{c.title}</Text>
                <View style={styles.kindRow}>
                  <ChallengeOwner
                    challenge={c}
                    ownerName={
                      detail.rows.find(
                        (r) => r.user.userId === c.participants[0]?.id,
                      )?.user.name
                    }
                  />
                  <ChallengeSourceBadge challenge={c} />
                </View>
              </View>
            </View>
            {!!c.description && (
              <Text style={styles.description}>{c.description}</Text>
            )}
            <ChallengeProgress challenge={c} />
            <ChallengeFooter challenge={c} />
          </View>

          <View>
            <SectionHeader title="Family contribution" />
            <View style={styles.card}>
              {detail.rows.map((row, i) => (
                <MemberRow
                  key={row.user.userId}
                  row={row}
                  color={MEMBER_COLORS[i % MEMBER_COLORS.length]}
                  stillTime={active && left > 0}
                  last={i === detail.rows.length - 1}
                />
              ))}
            </View>
          </View>

          {active && (
            <Pressable
              style={styles.logButton}
              onPress={() => {
                const assignee = c.participants.length === 1 ? c.participants[0].id : undefined;
                router.navigate({
                  pathname: "/log",
                  params: {
                    activity: c.activityTypes[0],
                    t: String(Date.now()),
                    ...(assignee && assignee !== currentUserId() ? { participant: assignee } : {}),
                  },
                });
              }}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={22} color="#FFFFFF" />
              <Text style={styles.logButtonText}>Log for this challenge</Text>
            </Pressable>
          )}

          {active && isOwner && (
            <Pressable
              style={styles.edit}
              onPress={() =>
                router.push({
                  pathname: "/challenges/edit",
                  params: { challengeId: c.challengeId },
                })
              }
              accessibilityRole="button"
            >
              <Ionicons
                name="create-outline"
                size={20}
                color={colors.primary}
              />
              <Text style={styles.editText}>Edit challenge</Text>
            </Pressable>
          )}

          {active && isOwner && (
            <Pressable
              style={styles.cancel}
              onPress={() => setConfirming(true)}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Cancel challenge</Text>
            </Pressable>
          )}

          <Modal
            visible={confirming}
            transparent
            animationType="fade"
            onRequestClose={() => setConfirming(false)}
          >
            <View style={styles.backdrop}>
              <View style={styles.popup}>
                <Text style={styles.popupTitle}>Cancel this challenge?</Text>
                <Text style={styles.popupBody}>
                  Pick a reason. It helps future challenges fit better.
                </Text>
                <View style={styles.reasonList}>
                  {CANCEL_REASONS.map((reason, i) => (
                    <Pressable
                      key={reason}
                      style={[styles.reasonRow, i > 0 && styles.reasonDivider]}
                      onPress={() => {
                        setConfirming(false);
                        void cancel(reason);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Cancel challenge: ${reason}`}
                    >
                      <Text style={styles.reasonText}>{reason}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable
                  style={styles.keepButton}
                  onPress={() => setConfirming(false)}
                  accessibilityRole="button"
                >
                  <Text style={styles.keepText}>Keep challenge</Text>
                </Pressable>
              </View>
            </View>
          </Modal>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function MemberRow({
  row,
  color,
  stillTime,
  last,
}: {
  row: ContributionRow;
  color: { bg: string; fg: string };
  stillTime: boolean;
  last: boolean;
}) {
  let line: string;
  if (row.latest) {
    const d = toDate(row.latest.occurredAt);
    const day = isSameDay(d, new Date())
      ? "today"
      : d.toLocaleDateString("en-US", { weekday: "long" });
    const minutes = row.latest.durationMinutes
      ? ` · ${row.latest.durationMinutes} min`
      : "";
    line = `${activityLabel(row.latest.activityType)} ${day}${minutes}`;
  } else if (row.done) {
    line = "Done this week";
  } else {
    line = stillTime ? "Still has time this week" : "Didn't make it this time";
  }

  return (
    <View style={[styles.row, !last && styles.divider]}>
      <View style={[styles.avatar, { backgroundColor: color.bg }]}>
        <Text style={[styles.avatarText, { color: color.fg }]}>
          {initial(row.user.name)}
        </Text>
      </View>
      <View style={styles.flex}>
        <Text style={styles.name}>
          {row.user.userId === currentUserId() ? "You" : row.user.name}
        </Text>
        <Text style={styles.muted}>{line}</Text>
      </View>
      <Ionicons
        name={row.done ? "checkmark" : "close"}
        size={22}
        color={row.done ? colors.doneText : colors.openText}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 8, gap: 24, paddingBottom: 40 },
  flex: { flex: 1, gap: 2 },
  muted: { fontSize: 13, color: colors.textMuted },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
  },
  summary: { paddingVertical: 16, gap: 14 },
  summaryTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  kindRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  title: { fontSize: 22, fontFamily: fonts.heading, color: colors.text },
  description: { fontSize: 15, lineHeight: 21, color: colors.text },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 17, fontFamily: fonts.heading },
  name: { fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  cancel: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#F2B8A8",
    backgroundColor: "#FCE4DC",
    alignItems: "center",
    justifyContent: "center",
  },
  edit: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logButton: {
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logButtonText: { fontSize: 16, fontFamily: fonts.heading, color: "#FFFFFF" },
  editText: { fontSize: 16, fontFamily: fonts.heading, color: colors.primary },
  cancelText: { fontSize: 16, fontFamily: fonts.heading, color: "#B5442A" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 24,
  },
  popup: {
    borderRadius: 24,
    backgroundColor: colors.surface,
    padding: 20,
    gap: 16,
  },
  popupTitle: { fontSize: 20, fontFamily: fonts.heading, color: colors.text },
  popupBody: {
    marginTop: -8,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textMuted,
  },
  reasonList: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: "hidden",
  },
  reasonRow: { height: 52, paddingHorizontal: 16, justifyContent: "center" },
  reasonDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  reasonText: { fontSize: 16, fontWeight: "600", color: "#B5442A" },
  keepButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  keepText: { fontSize: 16, fontFamily: fonts.heading, color: "#FFFFFF" },
});
