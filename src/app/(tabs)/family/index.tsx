import { CarePlanCard } from "@/components/pet/CarePlanCard";
import { PetDeletion } from "@/components/pet/PetDeletion";
import { isFamilyOwner, removeFamilyMember, leaveFamily, deletePetFamily, refreshAfterDeparture } from "@/lib/familyDeletion";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PetAvatar } from "@/components/pet/PetAvatar";
import { HomeHeader } from "@/components/home/HomeHeader";
import { ProgressBar } from "@/components/home/ProgressBar";
import { SectionHeader } from "@/components/log/SectionHeader";
import { currentUserId } from "@/lib/auth";
import { colors, fonts } from "@/constants/theme";
import {
  getChallengeSettings,
  setChallengeSettings,
  type FamilyPlan,
} from "@/lib/challengePlans";
import type { CareStatus } from "@/lib/care";
import {
  fetchFamilyWeek,
  sendNudge,
  type CoverageRow,
  type FamilyWeek,
  type MemberWeek,
} from "@/lib/familyData";
import { initial } from "@/lib/format";
import { usePets } from "@/hooks/usePets";
import { dataVersionStore, selectedPetStore } from "@/lib/store";
import { createFreePresetChallenges } from "@/lib/weeklyChallenges";

type IconName = ComponentProps<typeof Ionicons>["name"];

// One color per family member, in list order.
const MEMBER_COLORS = [
  { bg: colors.primarySoft, fg: colors.primary },
  { bg: colors.peach, fg: colors.peachText },
  { bg: colors.mint, fg: colors.mintText },
  { bg: colors.butter, fg: colors.butterText },
];

export default function FamilyScreen() {
  const [week, setWeek] = useState<FamilyWeek | null>(null);
  const [nudged, setNudged] = useState<string[]>([]);
  const [familyPlan, setFamilyPlan] = useState<FamilyPlan>("free");
  const [planSaving, setPlanSaving] = useState(false);

  const dataVersion = dataVersionStore.useValue();
  const { pets, pet } = usePets();
  const petId = pet?.petId;
  const [ownerPet, setOwnerPet] = useState<string | null>(null);
  useEffect(() => { let active=true; setOwnerPet(null); if(petId) void isFamilyOwner(petId).then(ok=>{if(active && ok)setOwnerPet(petId);}).catch(console.warn); return ()=>{active=false;}; }, [petId,dataVersion]);
  const owner = !!petId && ownerPet===petId;
  const depart = async () => { const remaining=await refreshAfterDeparture(); router.replace(remaining ? "/" : "/start"); };

  useEffect(() => {
    if (!petId) return;
    (async () => setWeek(await fetchFamilyWeek(petId)))();
  }, [petId, dataVersion]);

  useEffect(() => {
    if (!petId) return;
    void getChallengeSettings(petId)
      .then((settings) => setFamilyPlan(settings.plan))
      .catch(console.warn);
  }, [petId, dataVersion]);

  const selectPet = (id: string) => {
    selectedPetStore.set(id);
    setNudged([]);
  };

  const nudge = async (recipientId: string) => {
    if (!pet) return;
    try {
      await sendNudge(pet.petId, currentUserId(), recipientId, pet.name);
      setNudged((cur) => [...cur, recipientId]);
    } catch (e) {
      Alert.alert(
        "Reminder not sent",
        e instanceof Error ? e.message : "Please try again.",
      );
    }
  };

  const switchPlan = async (plan: FamilyPlan) => {
    if (!petId || planSaving) return;
    setPlanSaving(true);
    try {
      await setChallengeSettings(petId, { plan });
      setFamilyPlan(plan);
      if (plan === "free") await createFreePresetChallenges(petId);
    } catch (e) {
      Alert.alert(
        "Could not update plan",
        e instanceof Error ? e.message : String(e),
      );
    } finally {
      setPlanSaving(false);
    }
  };

  // You first, then everyone else.
  const members = [...(week?.members ?? [])].sort((a, b) =>
    a.user.userId === currentUserId()
      ? -1
      : b.user.userId === currentUserId()
        ? 1
        : 0,
  );

  const meta = week
    ? [
        `${week.contributions} contribution${week.contributions === 1 ? "" : "s"}`,
        `${week.sharedActivities} shared ${week.sharedActivities === 1 ? "activity" : "activities"}`,
        week.goalProgress !== null
          ? `${Math.round(week.goalProgress * 100)}% of family goals`
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={selectPet}
        compact
        switchPet
      />
      {pet && week && (
        <ScrollView contentContainerStyle={styles.content}>
          <View>
            <SectionHeader title={`${pet.name}'s Family`} />
            <View style={[styles.card, styles.summary]}>
              <View style={styles.summaryTop}>
                <PetAvatar pet={pet} size={48} />
                <View style={styles.flex}>
                  <Text style={styles.summaryTitle}>
                    A shared week with {pet.name}
                  </Text>
                  <Text style={styles.muted}>
                    Everyone helped in a different way—care, play and memories
                    all count.
                  </Text>
                </View>
              </View>
              <Text style={styles.meta}>{meta}</Text>
              {week.goalProgress !== null && (
                <ProgressBar value={week.goalProgress} />
              )}
              <View style={styles.stats}>
                <Stat value={week.walks} one="walk" many="walks" />
                <View style={styles.statDivider} />
                <Stat value={week.feeds} one="feed" many="feeds" />
                <View style={styles.statDivider} />
                <Stat value={week.memories} one="memory" many="memories" />
              </View>
            </View>
          </View>

          <View>
            <View style={styles.sectionRow}>
              <SectionHeader title={`${pet.name}'s Details`} />
              <Pressable onPress={() => router.push("/family/edit-pet")}><Text style={styles.link}><Ionicons name="pencil" size={14} /> Edit</Text></Pressable>
            </View>
            <View style={[styles.card, styles.summary]}>
              {[["Species", pet.species], ["Breed", pet.breed], ["Age", pet.age], ["Birthday", pet.birthday], ["Sex", pet.gender], ["Weight", pet.weight]].filter(([, value]) => value != null && value !== "").map(([label, value]) => (
                <View key={label} style={styles.sectionRow}><Text style={styles.muted}>{label}</Text><Text style={styles.memberName}>{value}</Text></View>
              ))}
            </View>
          </View>
          <CarePlanCard petId={pet.petId} title={`${pet.name}’s Care Plan`}/>
          <View>
            <SectionHeader
              title="Family members"
              hint={`${members.length} ${members.length === 1 ? "person" : "people"}`}
            />
            <View style={styles.card}>
              {members.map((m, i) => (
                <View key={m.user.userId}>
                <MemberRow
                  key={m.user.userId}
                  member={m}
                  color={MEMBER_COLORS[i % MEMBER_COLORS.length]}
                  isYou={m.user.userId === currentUserId()}
                  nudged={nudged.includes(m.user.userId)}
                  onNudge={() => nudge(m.user.userId)}
                  last={i === members.length - 1}
                />
                {owner && m.user.userId !== currentUserId() && <PetDeletion label="Remove member" title={`Remove ${m.user.name}?`} message={`They will lose access to ${pet.name}'s family. Previously shared memories, pictures and routes will remain. They need a new invitation to rejoin.`} action={async()=>{await removeFamilyMember(pet.petId,m.user.userId);}} />}
                </View>
              ))}
            </View>
          </View>

          <View>
            <SectionHeader title="Family challenge plan" hint={pet.name} />
            <View style={[styles.card, styles.planCard]}>
              {(["free", "plus"] as const).map((plan) => (
                <Pressable
                  key={plan}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: familyPlan === plan }}
                  disabled={planSaving}
                  onPress={() => void switchPlan(plan)}
                  style={styles.preferenceRow}
                >
                  <Ionicons
                    name={
                      familyPlan === plan
                        ? "radio-button-on"
                        : "radio-button-off"
                    }
                    size={24}
                    color={colors.primary}
                  />
                  <Text style={styles.planLabel}>
                    {plan === "free"
                      ? "Free — preset challenges"
                      : "Pawmily Plus — Apple AI challenges"}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            style={styles.button}
            onPress={() => router.push("/family/invite")}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
            <Text style={styles.buttonText}>Invite to Family</Text>
          </Pressable>

          <View>
            <View style={styles.sectionRow}>
              <SectionHeader title="Today's Coverage" />
              <Text style={styles.link}>Collaborative view</Text>
            </View>
            <View style={styles.card}>
              {week.coverage.length === 0 && (
                <Text style={[styles.muted, styles.empty]}>
                  No care scheduled today.
                </Text>
              )}
              {week.coverage.map((row, i) => (
                <CoverageItem
                  key={row.schedule.careScheduleId}
                  row={row}
                  last={i === week.coverage.length - 1}
                />
              ))}
            </View>
          </View>
          {!owner && <PetDeletion button label="Leave family" title={`Leave ${pet.name}'s family?`} message="You will lose access to this family. Your previously shared memories, pictures and routes will remain. You need a new invitation to rejoin." action={async()=>{await leaveFamily(pet.petId);await depart();}} />}
          {owner && <PetDeletion button label="Delete pet family" title={`Delete ${pet.name}'s family?`} message="This permanently removes the pet, memories, routes, challenges, rewards, schedules, memberships and invitations from Pawmily. Uploaded image files may remain in cloud storage. This cannot be undone." confirmation={pet.name} action={async(typed)=>{await deletePetFamily(pet.petId,typed);await depart();}} />}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Stat({
  value,
  one,
  many,
}: {
  value: number;
  one: string;
  many: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>
        {value} {value === 1 ? one : many}
      </Text>
      <Text style={styles.statLabel}>this week</Text>
    </View>
  );
}

function MemberRow({
  member,
  color,
  isYou,
  nudged,
  onNudge,
  last,
}: {
  member: MemberWeek;
  color: { bg: string; fg: string };
  isYou: boolean;
  nudged: boolean;
  onNudge: () => void;
  last: boolean;
}) {
  return (
    <View style={[styles.memberRow, !last && styles.divider]}>
      <View style={[styles.avatar, { backgroundColor: color.bg }]}>
        <Text style={[styles.avatarText, { color: color.fg }]}>
          {initial(member.user.name)}
        </Text>
      </View>
      <View style={styles.flex}>
        <Text style={styles.memberName}>
          {isYou ? "You" : member.user.name}
        </Text>
        {(member.user.age !== null || member.user.gender) && (
          <Text style={styles.memberSub}>
            {[
              member.user.age === null ? null : `Age ${member.user.age}`,
              member.user.gender
                ? `${member.user.gender[0].toUpperCase()}${member.user.gender.slice(1)}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        )}
        <Text style={styles.memberLine}>
          {member.usuallyHelpsWith
            ? `Usually helps with: ${member.usuallyHelpsWith}`
            : "Hasn't logged anything yet"}
        </Text>
        <Text style={styles.memberSub}>
          {member.thisWeek ?? "Nothing this week"} this week
        </Text>
      </View>
      <View style={[styles.acts, { backgroundColor: color.bg }]}>
        <Text style={[styles.actsValue, { color: color.fg }]}>
          {member.acts}
        </Text>
        <Text style={[styles.actsLabel, { color: color.fg }]}>
          {member.acts === 1 ? "act" : "acts"}
        </Text>
      </View>
      <Pressable
        style={[styles.nudge, (isYou || nudged) && styles.nudgeDisabled]}
        onPress={onNudge}
        disabled={isYou || nudged}
        accessibilityRole="button"
        accessibilityLabel={`Nudge ${member.user.name}`}
      >
        <Ionicons
          name={nudged ? "checkmark" : "notifications-outline"}
          size={18}
          color={colors.primary}
        />
        <Text style={styles.nudgeText}>{nudged ? "Sent" : "Nudge"}</Text>
      </Pressable>
    </View>
  );
}

const PART_ICON: Record<string, IconName> = {
  Morning: "partly-sunny-outline",
  Afternoon: "sunny-outline",
  Evening: "moon-outline",
};

const COVERAGE_STYLE: Record<CareStatus, { bg: string; fg: string }> = {
  Done: { bg: colors.doneBg, fg: colors.doneText },
  Open: { bg: colors.openBg, fg: colors.openText },
  Later: { bg: colors.track, fg: colors.textMuted },
};

function CoverageItem({ row, last }: { row: CoverageRow; last: boolean }) {
  const icon = PART_ICON[row.label.split(" ")[0]] ?? "time-outline";
  const pill =
    row.status === "Done"
      ? `${row.doneBy} · done`
      : row.status === "Open"
        ? "Still needed"
        : "Unclaimed";
  const style = COVERAGE_STYLE[row.status];
  return (
    <View style={[styles.coverageRow, !last && styles.divider]}>
      <Ionicons name={icon} size={22} color={colors.text} />
      <Text style={styles.coverageLabel}>{row.label}</Text>
      <Text
        style={[styles.pill, { backgroundColor: style.bg, color: style.fg }]}
      >
        {pill}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 12, gap: 24, paddingBottom: 40 },
  flex: { flex: 1 },
  card: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
  },
  muted: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  planCard: { paddingTop: 14, paddingBottom: 10 },
  preferenceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  planLabel: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
  },
  sectionRow: { flexDirection: "row", justifyContent: "space-between" },
  link: {
    fontSize: 14,
    fontFamily: fonts.subheading,
    color: colors.primary,
    marginTop: 4,
  },
  empty: { paddingVertical: 16 },

  summary: { paddingVertical: 16, gap: 12 },
  summaryTop: { flexDirection: "row", gap: 14 },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTitle: {
    fontSize: 19,
    fontFamily: fonts.heading,
    color: colors.text,
    marginBottom: 2,
  },
  meta: { fontSize: 13, color: colors.textMuted },
  stats: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  statLabel: { fontSize: 12, color: colors.textMuted },
  statDivider: { width: 1, height: 28, backgroundColor: colors.border },

  memberRow: {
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
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontFamily: fonts.heading },
  memberName: { fontSize: 16, fontFamily: fonts.heading, color: colors.text },
  memberLine: { fontSize: 13, color: colors.text },
  memberSub: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  acts: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  actsValue: { fontSize: 17, fontFamily: fonts.heading, lineHeight: 19 },
  actsLabel: { fontSize: 10 },
  nudge: {
    width: 52,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  nudgeDisabled: { opacity: 0.4 },
  nudgeText: {
    fontSize: 10,
    fontFamily: fonts.subheading,
    color: colors.primary,
  },

  button: {
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonText: { fontSize: 17, fontFamily: fonts.heading, color: "#FFFFFF" },

  coverageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  coverageLabel: {
    flex: 1,
    fontSize: 16,
    fontFamily: fonts.subheading,
    color: colors.text,
  },
  pill: {
    fontSize: 13,
    fontFamily: fonts.subheading,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    overflow: "hidden",
  },
});
