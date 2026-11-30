import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AvatarStack } from "@/components/challenges/AvatarStack";
import { ChallengeIcon } from "@/components/challenges/ChallengeIcon";
import { ChallengeSourceBadge } from "@/components/challenges/ChallengeSourceBadge";
import { DropdownMenu } from "@/components/DropdownMenu";
import { HomeHeader } from "@/components/home/HomeHeader";
import { ProgressBar } from "@/components/home/ProgressBar";
import { SectionHeader } from "@/components/log/SectionHeader";
import { colors, fonts } from "@/constants/theme";
import { useIsPetOwner } from "@/hooks/useIsPetOwner";
import { currentUserId } from "@/lib/auth";
import { usePets } from "@/hooks/usePets";
import {
  challengeKind,
  fetchChallenges,
  fetchRewards,
  type ChallengesPage,
  type RewardsPage,
} from "@/lib/challengesData";
import { daysLeft } from "@/lib/format";
import { getChallengeSettings, type FamilyPlan } from "@/lib/challengePlans";
import {
  ensureWeeklyChallenges,
  regenerateFamilyChallenges,
} from "@/lib/weeklyChallenges";
import { toDate } from "@/lib/homeData";
import { dataVersionStore, selectedPetStore } from "@/lib/store";
import type { Challenge, User } from "@/types/firestore";

type Section = "active" | "history";
type Who = "everyone" | "mine";

export default function ChallengesScreen() {
  const { pets, pet } = usePets();
  const dataVersion = dataVersionStore.useValue();
  const [familyPlan, setFamilyPlan] = useState<FamilyPlan>("free");
  const [generating, setGenerating] = useState(false);
  const [page, setPage] = useState<ChallengesPage | null>(null);
  const [xp, setXp] = useState<RewardsPage | null>(null);
  const [view, setView] = useState<Section>("active");
  const [who, setWho] = useState<Who>("everyone");
  const petId = pet?.petId;
  const isOwner = useIsPetOwner(petId);

  useEffect(() => {
    if (!petId) return;
    (async () => {
      const [c, r] = await Promise.all([
        fetchChallenges(petId),
        fetchRewards(petId),
      ]);
      setPage(c);
      setXp(r);
    })();
  }, [petId, dataVersion]);

  useEffect(() => {
    if (!petId) return;
    let live = true;
    const check = async () => {
      try {
        const settings = await getChallengeSettings(petId);
        if (live) setFamilyPlan(settings.plan);
        await ensureWeeklyChallenges(petId);
      } catch (e) {
        console.warn("Weekly challenges:", e);
      }
    };
    void check();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => {
      live = false;
      listener.remove();
    };
  }, [petId, dataVersion]);
  const regenerate = async () => {
    if (!petId || generating) return;
    if (Platform.OS !== "ios") {
      Alert.alert("Feature not available on Android");
      return;
    }
    setGenerating(true);
    try {
      const result = await regenerateFamilyChallenges(petId);
      Alert.alert(
        "Challenges",
        result === "generated"
          ? "New family challenges are ready!"
          : "Challenges are already being generated.",
      );
    } catch (e) {
      Alert.alert(
        "Could not generate challenges",
        e instanceof Error ? e.message : String(e),
      );
    } finally {
      setGenerating(false);
    }
  };

  const me = currentUserId();
  const list = (
    view === "active" ? (page?.active ?? []) : (page?.history ?? [])
  ).filter(
    (c) => who === "everyone" || c.participants.some((r) => r.id === me),
  );

  const recent = page?.completed[0];
  const next = xp?.level ? xp.level.nextLevelPoints : 0;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={(id) => selectedPetStore.set(id)}
        eyebrow="Challenges"
        compact
      />
      {pet && page && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.card, styles.levelCard]}>
            <View style={styles.levelTop}>
              <Text style={styles.levelTitle}>
                Level {pet.level}
                {xp?.level ? ` · ${xp.level.title}` : ""}
              </Text>
              {next > 0 && (
                <Text style={styles.muted}>
                  {pet.totalPoints.toLocaleString()} / {next.toLocaleString()}{" "}
                  Points
                </Text>
              )}
            </View>
            {next > 0 && <ProgressBar value={pet.totalPoints / next} />}
          </View>

          <View style={styles.manage}>
            <View style={styles.manageRow}>
              <Text style={styles.sectionTitle}>Your challenges</Text>
              {isOwner && (
                <Pressable
                  style={styles.addButton}
                  onPress={() => router.push("/challenges/edit")}
                  accessibilityRole="button"
                >
                  <Ionicons name="add" size={18} color="#FFFFFF" />
                  <Text style={styles.addText}>Add</Text>
                </Pressable>
              )}
              <DropdownMenu
                style={styles.iconButton}
                accessibilityLabel="More challenge options"
                items={[
                  {
                    label: "Challenge preferences",
                    onPress: () => router.push("/challenges/preferences"),
                  },
                  ...(familyPlan === "plus"
                    ? [
                        {
                          label: generating
                            ? "Generating challenges…"
                            : "Regenerate challenges",
                          onPress: () => void regenerate(),
                        },
                      ]
                    : []),
                ]}
              >
                <Ionicons
                  name="ellipsis-horizontal"
                  size={20}
                  color={colors.text}
                />
              </DropdownMenu>
            </View>

            <View style={styles.filterRow}>
              <View style={styles.segment}>
                <SegmentHalf
                  label={`Active (${page.active.length})`}
                  on={view === "active"}
                  onPress={() => setView("active")}
                />
                <SegmentHalf
                  label={`History (${page.history.length})`}
                  on={view === "history"}
                  onPress={() => setView("history")}
                />
              </View>
              <DropdownMenu
                style={styles.whoButton}
                align="right"
                accessibilityLabel={`Showing ${who === "everyone" ? "everyone's" : "only my"} challenges`}
                items={[
                  {
                    label: "Everyone",
                    selected: who === "everyone",
                    onPress: () => setWho("everyone"),
                  },
                  {
                    label: "Only mine",
                    selected: who === "mine",
                    onPress: () => setWho("mine"),
                  },
                ]}
              >
                <Ionicons
                  name={who === "everyone" ? "people-outline" : "person-outline"}
                  size={16}
                  color={colors.text}
                />
                <Text style={styles.whoText}>
                  {who === "everyone" ? "Everyone" : "Only mine"}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={14}
                  color={colors.textMuted}
                />
              </DropdownMenu>
            </View>

            <View style={styles.list}>
              {list.length === 0 && (
                <Text style={styles.muted}>
                  {who === "mine"
                    ? "None of these challenges include you."
                    : "Nothing here yet."}
                </Text>
              )}
              {list.map((c) => (
                <ChallengeCard
                  key={c.challengeId}
                  challenge={c}
                  usersById={page.usersById}
                  showSource={familyPlan === "plus"}
                />
              ))}
            </View>
          </View>

          {view === "active" && recent && (
            <View>
              <View style={styles.sectionRow}>
                <SectionHeader title="Recently completed" />
              </View>
              <View style={[styles.card, styles.recent]}>
                <View style={styles.recentTop}>
                  <View style={styles.check}>
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={colors.doneText}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.recentTitle}>{recent.title}</Text>
                    <Text style={styles.muted}>
                      Completed{" "}
                      {recent.completedAt
                        ? toDate(recent.completedAt).toLocaleDateString(
                            "en-US",
                            {
                              weekday: "long",
                            },
                          )
                        : ""}{" "}
                      · +{recent.pointReward} Points
                    </Text>
                  </View>
                </View>
                {!!recent.description && (
                  <Text style={styles.muted}>{recent.description}</Text>
                )}
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function SegmentHalf({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.half, on && styles.halfOn]}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
    >
      <Text style={[styles.halfText, on && styles.halfTextOn]}>{label}</Text>
    </Pressable>
  );
}

function ChallengeCard({
  challenge,
  usersById,
  showSource,
}: {
  challenge: Challenge;
  usersById: Record<string, User>;
  /** Free families only get default challenges, so the tag adds nothing there. */
  showSource: boolean;
}) {
  const kind = challengeKind(challenge);
  // "Challenge" adds nothing on the Challenges tab; the daily label is shortened.
  const label =
    kind.label === "Challenge"
      ? null
      : kind.label === "Anyone can contribute"
        ? "Shared challenge"
        : kind.label;
  const left = daysLeft(toDate(challenge.endDate));
  const status = challenge.completionStatus;
  const names = challenge.completedBy.map((r) => usersById[r.id]?.name ?? "?");

  return (
    <Pressable
      style={[styles.card, styles.challenge]}
      onPress={() => router.push(`/challenges/${challenge.challengeId}`)}
      accessibilityRole="button"
    >
      <View style={styles.challengeTop}>
        <ChallengeIcon challenge={challenge} />
        <View style={styles.flex}>
          {(label || showSource) && (
            <View style={styles.kindRow}>
              {label && <Text style={styles.kind}>{label.toUpperCase()}</Text>}
              {showSource && <ChallengeSourceBadge challenge={challenge} />}
            </View>
          )}
          <Text style={styles.challengeTitle}>{challenge.title}</Text>
        </View>
      </View>
      <Text style={styles.muted}>
        {challenge.progress} of {challenge.goal} {kind.unit}
      </Text>
      <ProgressBar
        value={challenge.goal > 0 ? challenge.progress / challenge.goal : 0}
      />
      <View style={styles.challengeBottom}>
        <View style={styles.bottomLeft}>
          <AvatarStack names={names} />
          <Text style={styles.muted}>
            {status === "completed"
              ? "Completed"
              : status === "cancelled"
                ? "Cancelled"
                : status === "expired"
                  ? "Expired"
                  : `${left} ${left === 1 ? "day" : "days"} left`}
          </Text>
        </View>
        <Text style={styles.points}>+{challenge.pointReward} Points</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 8, gap: 20, paddingBottom: 40 },
  flex: { flex: 1, gap: 4 },
  muted: { fontSize: 13, color: colors.textMuted },
  card: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 16,
  },
  levelCard: { gap: 10, paddingVertical: 14 },
  levelTop: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  levelTitle: { fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  manage: { gap: 14 },
  manageRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  sectionTitle: {
    flex: 1,
    fontSize: 20,
    fontFamily: fonts.heading,
    color: colors.text,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  addButton: {
    height: 40,
    marginRight: 4,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addText: { fontSize: 15, fontFamily: fonts.heading, color: "#FFFFFF" },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  segment: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 20,
    backgroundColor: colors.track,
  },
  half: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    justifyContent: "center",
  },
  halfOn: { backgroundColor: colors.surface },
  halfText: {
    fontSize: 14,
    fontFamily: fonts.subheading,
    color: colors.textMuted,
  },
  halfTextOn: { color: colors.text },
  whoButton: {
    height: 40,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  whoText: { fontSize: 14, fontFamily: fonts.subheading, color: colors.text },
  list: { gap: 12 },
  challenge: { gap: 8, paddingVertical: 12 },
  challengeTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  kindRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  kind: {
    fontSize: 11,
    fontFamily: fonts.heading,
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  challengeTitle: {
    fontSize: 16,
    fontFamily: fonts.heading,
    color: colors.text,
  },
  challengeBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bottomLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  points: { fontSize: 14, fontFamily: fonts.heading, color: colors.primary },
  sectionRow: { flexDirection: "row", justifyContent: "space-between" },
  link: {
    fontSize: 14,
    fontFamily: fonts.subheading,
    color: colors.primary,
    marginTop: 4,
  },
  recent: { gap: 10 },
  recentTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  check: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.doneBg,
    alignItems: "center",
    justifyContent: "center",
  },
  recentTitle: { fontSize: 16, fontFamily: fonts.heading, color: colors.text },
});
