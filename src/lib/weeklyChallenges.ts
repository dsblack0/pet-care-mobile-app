import { Platform } from "react-native";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { getChallengeSettings } from "@/lib/challengePlans";
import { fetchChallengePreferences } from "@/lib/challengePreferencesData";
import {
  getChallengesForPet,
  getPet,
  getUserPetsForPet,
  getUsersById,
  petRef,
  userRef,
} from "@/lib/db";
import { currentWeek, weekEnd, weekStart } from "@/lib/format";
import { dataVersionStore } from "@/lib/store";
import { activitiesFor, presetTemplates, speciesKey } from "@/constants/species";
import type {
  GenerationInput,
  Category,
  GoalType,
} from "@/lib/appleChallengeEngine";

const categories: Record<string, Category> = {
  Feed: "feeding",
  Walk: "walking",
  Train: "training",
  Play: "play",
  Groom: "grooming",
  Medication: "medication",
};
function stateRef(petId: string) {
  return doc(db, "pets", petId, "challengeWeeks", "current");
}
const statusError = "Feature not available on Android";
/** Each Plus week has this many default challenges; the AI writes the rest. */
const DEFAULTS_PER_WEEK = 2;

/** The species' default challenges this family can do with its saved preferences. */
function availableDefaults(
  pet: { species: string; name: string },
  pref: Awaited<ReturnType<typeof fetchChallengePreferences>>,
  members: string[],
) {
  const enabled = pref.saved?.activityTypes?.length
    ? pref.saved.activityTypes
    : ["Feed", "Walk", "Train", "Play", "Groom"];
  return presetTemplates(pet.species, pet.name).filter(
    (t) =>
      enabled.includes(t.activity) &&
      (pref.saved?.participantsByActivity?.[t.activity] ?? members).length,
  );
}
export async function regenerateFamilyChallenges(
  petId: string,
  manual = true,
): Promise<"generated" | "already-generated" | "busy"> {
  if (Platform.OS !== "ios") throw new Error(statusError);
  const settings = await getChallengeSettings(petId);
  if (settings.plan !== "plus")
    throw new Error("Switch this family to Pawmily Plus first.");
  const pet = await getPet(petId);
  if (!pet) throw new Error("Pet not found");
  const week = currentWeek();
  const state = stateRef(petId);
  // A lease prevents two devices from generating the same week concurrently.
  // Stale leases can be retried after five minutes.
  const nonce = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const claim = await runTransaction(db, async (tx) => {
    const snap = await tx.get(state);
    const d = snap.data() ?? {};
    if (!manual && d.week === week && d.status === "complete")
      return "already-generated";
    if (
      d.status === "generating" &&
      typeof d.leaseUntil === "number" &&
      d.leaseUntil > Date.now()
    )
      return "busy";
    tx.set(
      state,
      { week, status: "generating", nonce, leaseUntil: Date.now() + 300000 },
      { merge: true },
    );
    return "claimed";
  });
  if (claim !== "claimed") return claim;
  try {
    const pref = await fetchChallengePreferences(petId);
    const members = (await getUserPetsForPet(petId)).map(
      (link) => link.userId.id,
    );
    const existing = await getChallengesForPet(petId);
    // Members' ages and interests help the AI pick fitting challenges.
    const users = Object.values(await getUsersById(members));
    const memberAges = users
      .map((u) => (u.age !== null ? String(u.age) : (u.ageRange ?? null)))
      .filter((a): a is string => !!a);
    const interestCounts = new Map<string, number>();
    for (const u of users)
      for (const i of u.interests ?? [])
        interestCounts.set(i, (interestCounts.get(i) ?? 0) + 1);
    const familyInterests = [...interestCounts]
      .sort((a, b) => b[1] - a[1])
      .map(([i]) => i);
    const enabled = pref.saved?.activityTypes ?? [
      "Feed",
      "Walk",
      "Train",
      "Play",
      "Groom",
    ];
    const preferences = Object.entries(categories).map(
      ([activity, category]) => ({
        category,
        enabled:
          enabled.includes(activity) &&
          activitiesFor(pet.species).includes(activity),
        memberIds: (
          pref.saved?.participantsByActivity?.[activity] ??
          pref.saved?.userIds ??
          members
        ).filter((id) => members.includes(id)),
      }),
    );
    // This week's suggested challenges. Ones someone has started are kept;
    // only untouched ones are replaced, and the new set fills the remaining slots.
    const thisWeek = existing.filter(
      (c) =>
        c.completionStatus === "in_progress" &&
        c.generatedBy !== "manual" &&
        c.startDate.toDate() <= weekEnd(week),
    );
    const started = thisWeek.filter((c) => c.progress > 0);
    const replaceable = thisWeek.filter((c) => c.progress <= 0);
    const slots = Math.max(0, settings.weeklyCount - started.length);
    const aiCount = Math.max(0, slots - DEFAULTS_PER_WEEK);
    const defaultCount = slots - aiCount;
    const history = existing
      .filter((c) => c.completionStatus !== "in_progress")
      .sort((a, b) => a.startDate.toMillis() - b.startDate.toMillis())
      .slice(-20);
    const input: GenerationInput = {
      petId,
      petName: pet.name,
      petSpecies:
        speciesKey(pet.species) === "other"
          ? undefined
          : (speciesKey(pet.species) as "dog" | "cat" | "rabbit"),
      petBreed: pet.breed ?? undefined,
      petAgeYears: pet.age,
      petRestrictions: settings.restrictions,
      memberAges,
      familyInterests,
      weekStart: week,
      preferences,
      weeklyCount: aiCount,
      verifiedMedicationPlan: settings.verifiedMedicationPlan,
      recentChallengeTitles: existing.slice(-20).map((c) => c.title),
      recentChallenges: history.map((c) => ({
        title: c.title,
        category: categories[c.activityTypes[0]] ?? "play",
        status: c.completionStatus === "completed" ? "completed" : "canceled",
        goalType: ([
          "unique_participants",
          "duration",
          "unique_activities",
          "daily",
        ].includes(c.goalType)
          ? c.goalType
          : "unique_activities") as GoalType,
        goal: c.goal,
        progress: c.progress,
        reason: c.cancelReason ?? undefined,
      })),
    };
    // Native module is only imported on iOS, never in Android's module graph at runtime.
    const { generateApple } = await import("@/lib/appleChallengeEngine");
    const aiChallenges = aiCount ? (await generateApple(input)).challenges : [];
    if (aiChallenges.length !== aiCount)
      throw new Error(
        `Generated ${aiChallenges.length} of ${aiCount} AI challenges; nothing was saved.`,
      );
    // Fill the rest with default challenges for activities the AI and kept challenges didn't use.
    const aiActivities = new Set(
      [...aiChallenges, ...started].flatMap((c) => c.activityTypes),
    );
    const defaults = availableDefaults(pet, pref, members).filter(
      (t) => !aiActivities.has(t.activity),
    );
    if (defaultCount > 0 && !defaults.length)
      throw new Error(
        "Turn on more challenge activities in Preferences so default challenges don't repeat AI ones.",
      );
    const chosenDefaults = Array.from(
      { length: defaultCount },
      (_, i) => defaults[i % defaults.length],
    );
    // Persist as the app's existing Firestore schema, with DocumentReferences and Timestamps.
    const batch = writeBatch(db);
    const start = Timestamp.fromDate(weekStart(week));
    const end = Timestamp.fromDate(weekEnd(week));
    for (const c of replaceable)
      batch.update(doc(db, "challenges", c.challengeId), {
        completionStatus: "cancelled",
      });
    for (const c of aiChallenges) {
      const challengeRef = doc(collection(db, "challenges"));
      batch.set(challengeRef, {
        petId: petRef(petId),
        participants: c.participants.map(userRef),
        completedBy: [],
        completedAt: null,
        title: c.title,
        description: "",
        completionStatus: "in_progress",
        createdAt: Timestamp.now(),
        startDate: start,
        endDate: end,
        progress: 0,
        goal: c.goal,
        goalType: c.goalType,
        activityTypes: c.activityTypes,
        jointActivity: c.jointActivity,
        pointReward: c.pointReward,
        generatedBy: "apple-foundation-models",
        generationWeek: week,
      });
    }
    for (const t of chosenDefaults) {
      batch.set(doc(collection(db, "challenges")), {
        petId: petRef(petId),
        participants: (
          pref.saved?.participantsByActivity?.[t.activity] ?? members
        )
          .filter((id) => members.includes(id))
          .map(userRef),
        completedBy: [],
        completedAt: null,
        title: t.title,
        description: "",
        completionStatus: "in_progress",
        createdAt: Timestamp.now(),
        startDate: start,
        endDate: end,
        progress: 0,
        goal: t.goal,
        goalType: t.goalType,
        activityTypes: [t.activity],
        jointActivity: false,
        pointReward: 100,
        generatedBy: "free-preset",
        generationWeek: week,
      });
    }
    // Only the lease holder may commit; a second generator cannot overwrite newer results.
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(state);
      if (snap.data()?.nonce !== nonce)
        throw new Error(
          "Another family member took over challenge generation.",
        );
      // Firestore transaction cannot atomically commit a separate batch. Mark 'publishing'
      // and keep the lease, then finish after the batch is written.
      tx.update(state, {
        status: "publishing",
        leaseUntil: Date.now() + 300000,
      });
    });
    await batch.commit();
    await setDoc(
      state,
      {
        week,
        status: "complete",
        nonce,
        leaseUntil: 0,
        generatedAt: Timestamp.now(),
      },
      { merge: true },
    );
    dataVersionStore.set(dataVersionStore.get() + 1);
    return "generated";
  } catch (error) {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(state);
      if (snap.data()?.nonce === nonce)
        tx.update(state, { status: "failed", leaseUntil: 0 });
    }).catch(() => {});
    throw error;
  }
}
/** Mark unfinished challenges whose end date has passed as expired. */
export async function expireFinishedChallenges(petId: string): Promise<void> {
  const now = Date.now();
  const finished = (await getChallengesForPet(petId)).filter(
    (c) =>
      c.completionStatus === "in_progress" && c.endDate.toMillis() < now,
  );
  if (!finished.length) return;
  const batch = writeBatch(db);
  for (const c of finished)
    batch.update(doc(db, "challenges", c.challengeId), {
      completionStatus: "expired",
    });
  await batch.commit();
  dataVersionStore.set(dataVersionStore.get() + 1);
}

/**
 * Run when the Challenges tab opens. Expires last week's challenges, then makes
 * this week's set if there isn't one yet: AI on Plus where the Apple model
 * works, species presets everywhere else or when AI generation fails.
 */
export async function ensureWeeklyChallenges(petId: string): Promise<void> {
  await expireFinishedChallenges(petId);
  const week = currentWeek();
  const hasSet = (await getChallengesForPet(petId)).some(
    (c) =>
      c.generationWeek === week &&
      c.generatedBy !== "manual" &&
      c.completionStatus !== "cancelled",
  );
  if (hasSet) return;

  const settings = await getChallengeSettings(petId);
  if (settings.plan === "plus" && Platform.OS === "ios") {
    try {
      await regenerateFamilyChallenges(petId, false);
      return;
    } catch (e) {
      console.warn("AI challenges failed; using presets:", e);
    }
  }

  // Same lease as AI generation, so two phones don't both make presets.
  const state = stateRef(petId);
  const nonce = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const claimed = await runTransaction(db, async (tx) => {
    const d = (await tx.get(state)).data() ?? {};
    if (d.week === week && d.status === "complete") return false;
    if (
      d.status === "generating" &&
      typeof d.leaseUntil === "number" &&
      d.leaseUntil > Date.now()
    )
      return false;
    tx.set(
      state,
      { week, status: "generating", nonce, leaseUntil: Date.now() + 300000 },
      { merge: true },
    );
    return true;
  });
  if (!claimed) return;
  try {
    await createFreePresetChallenges(petId);
    await setDoc(
      state,
      { week, status: "complete", nonce, leaseUntil: 0 },
      { merge: true },
    );
  } catch (e) {
    await setDoc(state, { status: "failed", leaseUntil: 0 }, { merge: true });
    throw e;
  }
}

/** Species preset challenges: the Free plan, and the fallback when AI can't run. */
export async function createFreePresetChallenges(petId: string): Promise<void> {
  const settings = await getChallengeSettings(petId);
  const pet = await getPet(petId);
  if (!pet) throw new Error("Pet not found");
  const pref = await fetchChallengePreferences(petId);
  const members = (await getUserPetsForPet(petId)).map(
    (link) => link.userId.id,
  );
  const templates = availableDefaults(pet, pref, members);
  if (!templates.length)
    throw new Error(
      "Choose at least one eligible challenge activity in Preferences.",
    );
  const chosen = Array.from(
    { length: settings.weeklyCount },
    (_, i) => templates[i % templates.length],
  );
  const old = await getChallengesForPet(petId);
  const batch = writeBatch(db);
  for (const c of old.filter(
    (c) => c.completionStatus === "in_progress" && c.generatedBy !== "manual",
  )) {
    batch.update(doc(db, "challenges", c.challengeId), {
      completionStatus: "cancelled",
    });
  }
  const week = currentWeek();
  const start = Timestamp.fromDate(weekStart(week));
  const end = Timestamp.fromDate(weekEnd(week));
  for (const t of chosen) {
    batch.set(doc(collection(db, "challenges")), {
      petId: petRef(petId),
      participants: (
        pref.saved?.participantsByActivity?.[t.activity] ?? members
      )
        .filter((id) => members.includes(id))
        .map(userRef),
      completedBy: [],
      completedAt: null,
      title: t.title,
      description: "",
      completionStatus: "in_progress",
      createdAt: Timestamp.now(),
      startDate: start,
      endDate: end,
      progress: 0,
      goal: t.goal,
      goalType: t.goalType,
      activityTypes: [t.activity],
      jointActivity: false,
      pointReward: 100,
      generatedBy: "free-preset",
      generationWeek: week,
    });
  }
  await batch.commit();
  dataVersionStore.set(dataVersionStore.get() + 1);
}
