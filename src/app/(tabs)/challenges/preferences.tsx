import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  ActivityChoiceGrid,
  choiceLabel,
} from "@/components/challenges/ActivityChoiceGrid";
import { HomeHeader } from "@/components/home/HomeHeader";
import { SectionHeader } from "@/components/log/SectionHeader";
import { currentUserId } from "@/lib/auth";
import { activitiesFor } from "@/constants/species";
import { colors, fonts } from "@/constants/theme";
import { usePets } from "@/hooks/usePets";
import {
  CHALLENGE_ACTIVITIES,
  fetchChallengePreferences,
  saveChallengePreferences,
} from "@/lib/challengePreferencesData";
import { selectedPetStore } from "@/lib/store";
import {
  getChallengeSettings,
  setChallengeSettings,
  type FamilyPlan,
} from "@/lib/challengePlans";
import { regenerateFamilyChallenges } from "@/lib/weeklyChallenges";
import type { User } from "@/types/firestore";

const toggle = (list: string[], item: string) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

export default function ChallengePreferencesScreen() {
  const { pets, pet } = usePets();
  const petId = pet?.petId;

  const [family, setFamily] = useState<User[]>([]);
  const [weeklyCount, setWeeklyCount] = useState(3);
  const [activityTypes, setActivityTypes] = useState<string[]>([]);
  const [participantsByActivity, setParticipantsByActivity] = useState<
    Record<string, string[]>
  >({});
  const [plan, setPlan] = useState<FamilyPlan | null>(null);
  const [regenerate, setRegenerate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<"saving" | "generating" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!petId) return;
    let cancelled = false;
    (async () => {
      try {
        const [page, settings] = await Promise.all([
          fetchChallengePreferences(petId),
          getChallengeSettings(petId),
        ]);
        if (cancelled) return;
        setFamily(page.family);
        setWeeklyCount(settings.weeklyCount);
        setPlan(settings.plan);
        setActivityTypes(page.saved?.activityTypes ?? []);
        // Until preferences are saved, everyone in the family takes part.
        setParticipantsByActivity(
          Object.fromEntries(
            (page.saved?.activityTypes ?? CHALLENGE_ACTIVITIES).map(
              (activity) => [
                activity,
                page.saved?.participantsByActivity?.[activity] ??
                  page.saved?.userIds ??
                  page.family.map((u) => u.userId),
              ],
            ),
          ),
        );
        setError(null);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const canSave =
    !!petId &&
    activityTypes.length > 0 &&
    activityTypes.every((a) => (participantsByActivity[a] ?? []).length > 0) &&
    !saving;
  // Regenerating needs Plus and Apple's on-device model, like the menu option.
  const canRegenerate = plan === "plus" && Platform.OS === "ios";

  const save = async () => {
    if (!petId || !canSave) return;
    setSaving("saving");
    setError(null);
    let saved = false;
    try {
      const chosen = Object.fromEntries(
        activityTypes.map((a) => [a, participantsByActivity[a] ?? []]),
      );
      await saveChallengePreferences(
        petId,
        [...new Set(Object.values(chosen).flat())],
        activityTypes,
        chosen,
      );
      await setChallengeSettings(petId, { weeklyCount });
      saved = true;
      if (canRegenerate && regenerate) {
        setSaving("generating");
        const result = await regenerateFamilyChallenges(petId);
        if (result === "busy")
          throw new Error(
            "Someone in your family is already generating challenges. Try again in a few minutes.",
          );
      }
      router.back();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(saved ? `Preferences saved, but challenges weren't regenerated. ${message}` : message);
      setSaving(null);
    }
  };

  const me = currentUserId();
  // Only families with more than one person have anyone to choose between.
  const showWho = family.length > 1 && activityTypes.length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={(id) => {
          setLoading(true);
          selectedPetStore.set(id);
        }}
        eyebrow="Challenge Preferences"
        compact
        showBack
      />
      {loading ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : (
        <>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
          >
            <View>
              <SectionHeader
                title={`What should ${pet?.name ?? "your pet"}’s challenges focus on?`}
              />
              <Text style={styles.intro}>Pick at least one.</Text>
              <ActivityChoiceGrid
                options={CHALLENGE_ACTIVITIES.filter((type) =>
                  activitiesFor(pet?.species).includes(type),
                )}
                selected={activityTypes}
                onToggle={(type) => {
                  setActivityTypes((cur) => toggle(cur, type));
                  setParticipantsByActivity((cur) => ({
                    ...cur,
                    [type]: cur[type] ?? family.map((u) => u.userId),
                  }));
                }}
              />
            </View>

            <View style={[styles.card, styles.countCard]}>
              <Text style={styles.countLabel}>Challenges per week</Text>
              <View style={styles.stepper}>
                <Pressable
                  style={[
                    styles.stepButton,
                    weeklyCount <= 1 && styles.buttonDisabled,
                  ]}
                  onPress={() =>
                    setWeeklyCount((count) => Math.max(1, count - 1))
                  }
                  disabled={weeklyCount <= 1}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease weekly challenge count"
                >
                  <Ionicons name="remove" size={18} color={colors.primary} />
                </Pressable>
                <Text style={styles.countValue}>{weeklyCount}</Text>
                <Pressable
                  style={[
                    styles.stepButton,
                    weeklyCount >= 7 && styles.buttonDisabled,
                  ]}
                  onPress={() =>
                    setWeeklyCount((count) => Math.min(7, count + 1))
                  }
                  disabled={weeklyCount >= 7}
                  accessibilityRole="button"
                  accessibilityLabel="Increase weekly challenge count"
                >
                  <Ionicons name="add" size={18} color={colors.primary} />
                </Pressable>
              </View>
            </View>

            {showWho && (
              <View>
                <SectionHeader
                  title="Who takes part"
                  hint="Tap names to include them"
                />
                <View style={styles.card}>
                  {activityTypes.map((activity, i) => {
                    const chosen = participantsByActivity[activity] ?? [];
                    return (
                      <View
                        key={activity}
                        style={[styles.whoRow, i > 0 && styles.divider]}
                      >
                        <Text style={styles.whoActivity}>
                          {choiceLabel(activity)}
                        </Text>
                        <View style={styles.names}>
                          {family.map((u) => {
                            const on = chosen.includes(u.userId);
                            const name = u.userId === me ? "You" : u.name;
                            return (
                              <Pressable
                                key={u.userId}
                                style={[styles.name, on && styles.nameOn]}
                                onPress={() =>
                                  setParticipantsByActivity((cur) => ({
                                    ...cur,
                                    [activity]: toggle(
                                      cur[activity] ?? [],
                                      u.userId,
                                    ),
                                  }))
                                }
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: on }}
                                accessibilityLabel={`${name}, ${choiceLabel(activity)}`}
                              >
                                <Text
                                  style={[
                                    styles.nameText,
                                    on && styles.nameTextOn,
                                  ]}
                                >
                                  {name}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        {chosen.length === 0 && (
                          <Text style={styles.whoError}>
                            Pick at least one person.
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
            {canRegenerate && (
              <View style={[styles.card, styles.regenCard]}>
                <View style={styles.regenTop}>
                  <Text style={styles.regenLabel}>
                    Regenerate this week&apos;s challenges
                  </Text>
                  <Switch
                    value={regenerate}
                    onValueChange={setRegenerate}
                    trackColor={{ false: colors.track, true: colors.primary }}
                    ios_backgroundColor={colors.track}
                    accessibilityLabel="Regenerate this week's challenges"
                  />
                </View>
                <Text style={styles.regenNote}>
                  Replaces suggested challenges nobody has started yet. Started
                  and manually added challenges will stay.
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Pinned so saving never needs a scroll to the bottom. */}
          <View style={styles.footer}>
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable
              style={[styles.button, !canSave && styles.buttonDisabled]}
              onPress={save}
              disabled={!canSave}
              accessibilityRole="button"
            >
              <Ionicons name="checkmark" size={22} color="#FFFFFF" />
              <Text style={styles.buttonText}>
                {saving === "generating"
                  ? "Generating challenges…"
                  : saving
                    ? "Saving…"
                    : canRegenerate && regenerate
                      ? "Save & regenerate"
                      : "Save preferences"}
              </Text>
            </Pressable>
            <Text style={styles.hint}>
              {canRegenerate && regenerate
                ? "Applies to this week's suggested challenges."
                : "Applies to future suggested challenges."}
            </Text>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  loading: { marginTop: 40 },
  content: { padding: 20, paddingTop: 12, gap: 24, paddingBottom: 24 },
  intro: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: -6,
    marginBottom: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
  },
  countCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  countLabel: { fontSize: 16, fontFamily: fonts.subheading, color: colors.text },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  countValue: {
    minWidth: 20,
    textAlign: "center",
    fontSize: 18,
    fontFamily: fonts.heading,
    color: colors.text,
  },
  whoRow: { paddingVertical: 12, gap: 8 },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  whoActivity: { fontSize: 15, fontFamily: fonts.subheading, color: colors.text },
  names: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  name: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
  },
  nameOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  nameText: { fontSize: 14, fontFamily: fonts.subheading, color: colors.textMuted },
  nameTextOn: { color: colors.primary },
  whoError: { fontSize: 13, color: colors.openText },
  footer: {
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    // The tab bar's raised Log button sticks up about 26pt.
    paddingBottom: 30,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  regenCard: { gap: 6, paddingVertical: 12 },
  regenTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  regenLabel: { flex: 1, fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  regenNote: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  button: {
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { fontSize: 17, fontFamily: fonts.heading, color: "#FFFFFF" },
  hint: { fontSize: 13, color: colors.textMuted, textAlign: "center" },
  error: { color: colors.openText, textAlign: "center" },
});
