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

import { ActivityChoiceGrid } from "@/components/challenges/ActivityChoiceGrid";
import { HomeHeader } from "@/components/home/HomeHeader";
import { ParticipantsCard } from "@/components/log/ParticipantsCard";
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
        <ScrollView contentContainerStyle={styles.content}>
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

          <View>
            <SectionHeader title="Challenges per week" />
            <Text style={styles.intro}>
              Choose how many challenges your family receives each week (1–7).
            </Text>
            <View style={styles.countRow}>
              <Pressable
                style={[
                  styles.countButton,
                  weeklyCount <= 1 && styles.buttonDisabled,
                ]}
                onPress={() =>
                  setWeeklyCount((count) => Math.max(1, count - 1))
                }
                disabled={weeklyCount <= 1}
                accessibilityRole="button"
                accessibilityLabel="Decrease weekly challenge count"
              >
                <Ionicons name="remove" size={24} color={colors.primary} />
              </Pressable>
              <Text style={styles.countValue}>{weeklyCount}</Text>
              <Pressable
                style={[
                  styles.countButton,
                  weeklyCount >= 7 && styles.buttonDisabled,
                ]}
                onPress={() =>
                  setWeeklyCount((count) => Math.min(7, count + 1))
                }
                disabled={weeklyCount >= 7}
                accessibilityRole="button"
                accessibilityLabel="Increase weekly challenge count"
              >
                <Ionicons name="add" size={24} color={colors.primary} />
              </Pressable>
            </View>
          </View>

          {activityTypes.map((activity) => (
            <View key={activity}>
              <SectionHeader
                title={`Who takes part in ${activity.toLowerCase()} challenges?`}
                hint="Select at least one"
              />
              <ParticipantsCard
                family={family}
                currentUserId={currentUserId()}
                selected={participantsByActivity[activity] ?? []}
                onToggle={(id) =>
                  setParticipantsByActivity((cur) => ({
                    ...cur,
                    [activity]: toggle(cur[activity] ?? [], id),
                  }))
                }
              />
            </View>
          ))}

          <View style={styles.footer}>
            {canRegenerate && (
              <View style={styles.regenCard}>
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
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: 40 },
  content: { padding: 20, paddingTop: 12, gap: 26, paddingBottom: 40 },
  intro: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: -6,
    marginBottom: 12,
  },
  footer: { gap: 12 },
  regenCard: {
    gap: 8,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  regenTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  regenLabel: { flex: 1, fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  regenNote: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  countRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
  },
  countButton: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  countValue: {
    minWidth: 38,
    textAlign: "center",
    fontSize: 26,
    fontFamily: fonts.heading,
    color: colors.text,
  },
  button: {
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { fontSize: 18, fontFamily: fonts.heading, color: "#FFFFFF" },
  hint: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
  error: { color: colors.openText, textAlign: "center" },
});
