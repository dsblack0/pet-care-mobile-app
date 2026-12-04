// Data access for the Log Activity screen, backed by Firestore. Memories are built with the
// team's models/ and firebaseServices/ helpers.
import {
  collection,
  doc,
  GeoPoint,
  Timestamp,
  runTransaction,
} from "firebase/firestore";

import {
  getFamily,
  getUserPetsForPet,
  getMemoriesForPet,
  getPoints,
  getLevels,
  getChallengesForPet,
  getSchedulesForPet,
} from "@/lib/db";
import { currentUserId } from "@/lib/auth";
import { resolveLocationForSave } from "@/lib/location";
import { challengeChanges, levelForTotal } from "@/lib/challengeAccounting";
import { countsToward } from "@/lib/challengeProgress";
import { eligibleTasks, dayKey } from "@/lib/carePlan";
import { settleCare } from "@/lib/carePlanData";
import { uploadImage } from "@/lib/storage";
import { dataVersionStore, logFeedbackStore, type LogFeedbackItem } from "@/lib/store";
import type { Memory, User } from "@/types/firestore";
import { db } from "../../firebaseConfig";
import {
  getCareScheduleReference,
  getPetReference,
  getUserReference,
} from "../../firebaseServices/memoriesService";
import { createMemory } from "../../models/memories";

/** Family for a pet: userPets by petId -> users. */
export async function fetchFamily(petId: string): Promise<User[]> {
  return getFamily(petId);
}

/** points.action -> pointsGained. */
export async function fetchPointsTable(): Promise<Record<string, number>> {
  return Object.fromEntries(
    (await getPoints()).map((p) => [p.action, p.pointsGained]),
  );
}

/** What the Log Activity form collects. IDs are plain strings; refs are made here. */
export type LogActivityInput = {
  walkRoute?: Memory["walkRoute"];
  careTaskId?: string | null;
  petId: string;
  createdBy: string;
  activityType: string;
  occurredAt: Date;
  participants: string[];
  durationMinutes?: number;
  customActivityName?: string;
  description?: string;
  /** Local image from the picker. Uploaded to Storage; only its path is saved. */
  localPhotoUri?: string;
  /** Where it happened, if the user added their location. */
  location?: { latitude: number; longitude: number; label?: string };
  basePoints: number;
  bonusPoints: number;
};

export async function logActivity(input: LogActivityInput): Promise<Memory> {
  const uid = currentUserId();
  const links = await getUserPetsForPet(input.petId);
  const active = new Set(links.map(l=>l.userId.id));
  if (input.createdBy !== uid || !active.has(uid) || input.participants.some(id=>!active.has(id))) throw new Error("Only current family members can log activities.");
  const locationLabel = await resolveLocationForSave(input.location);
  // A new Firestore document id, generated locally, so the photo can be named after it.
  const memoryId = doc(collection(db, "memories")).id;

  // Upload first so a failed upload never leaves a memory pointing at a missing image.
  const photoPath = input.localPhotoUri
    ? await uploadImage(input.localPhotoUri, `memories/${memoryId}.jpg`)
    : null;

  const [careSchedules,careMemories]=await Promise.all([getSchedulesForPet(input.petId),getMemoriesForPet(input.petId)]);
  const candidates=eligibleTasks(careSchedules,careMemories,uid,input.activityType,input.occurredAt);
  const schedule=input.careTaskId===undefined?candidates.find(s=>!s.startDay):candidates.find(s=>s.careScheduleId===input.careTaskId);
  if(input.careTaskId&&!schedule)throw Error("This care task is no longer available.");

  const newMemory = createMemory(
    getPetReference(input.petId),
    getUserReference(input.createdBy),
    Timestamp.fromDate(input.occurredAt),
    input.description ?? "",
    input.activityType,
    input.participants.map(getUserReference),
    photoPath,
    input.location
      ? new GeoPoint(input.location.latitude, input.location.longitude)
      : null,
    schedule ? getCareScheduleReference(schedule.careScheduleId) : null,
    input.durationMinutes ?? null,
    0,
    input.participants.length > 1 ? 5 : 0,
  );

  // Commit the memory and the family point/level change atomically.
  // Re-running a failed transaction never awards points without the memory.
  const [levels, existingMemories, challenges] = await Promise.all([
    getLevels(), getMemoriesForPet(input.petId), getChallengesForPet(input.petId),
  ]);
  const earned = input.participants.length > 1 ? 5 : 0;
  let feedback: LogFeedbackItem[] = [];
  await runTransaction(db, async (tx) => {
    const petDocument = doc(db, "pets", input.petId);
    const petSnapshot = await tx.get(petDocument);
    const careSnap=schedule?await tx.get(doc(db,"careSchedules",schedule.careScheduleId)):null;
    const careDay=dayKey(input.occurredAt);
    const linkedId=careSnap?.data()?.completedMemoryIds?.[careDay];
    const linked=linkedId?await tx.get(doc(db,"memories",linkedId)):null;
    if(schedule && (!careSnap?.exists() || !eligibleTasks([{...careSnap.data(),careScheduleId:careSnap.id} as typeof schedule],linked?.exists()?[{...linked.data(),memoryId:linked.id} as Memory]:[],uid,input.activityType,input.occurredAt).length))throw Error("Care task already completed or changed.");
    const memberSnapshots = await Promise.all(links.filter(l=>l.userId.id===uid || input.participants.includes(l.userId.id)).map(l=>tx.get(doc(db,"userPets",l.userPetId))));
    const current = new Set(memberSnapshots.filter(s=>s.exists()).map(s=>s.data()?.userId.id));
    if (!current.has(uid) || input.participants.some(id=>!current.has(id))) throw new Error("Family membership changed. Please reopen the form.");
    const challengeDocs = await Promise.all(challenges.filter((c) => c.completionStatus !== "cancelled").map((c) => tx.get(doc(db, "challenges", c.challengeId))));
    if (!petSnapshot.exists()) throw new Error("Pet no longer exists.");
    const loggedMemory = { memoryId, ...newMemory } as Memory;
    const allMemories = [...existingMemories, loggedMemory];
    // Only challenges this log counts toward are recounted; the rest are left alone.
    const changes = challengeChanges(
      challenges.filter((c) => countsToward(c, loggedMemory)),
      allMemories,
    );
    feedback = changes
      .filter((c) => c.challenge.completionStatus === "in_progress" && c.progress > c.challenge.progress)
      .map((c) => ({
        challengeId: c.challenge.challengeId,
        title: c.challenge.title,
        progress: c.progress,
        goal: c.challenge.goal,
        goalType: c.challenge.goalType,
        pointReward: Number(c.challenge.pointReward ?? 0),
        completed: c.complete,
      }));
    const challengeDelta = challengeDocs.reduce((sum, snap) => {
      const change = changes.find(c => c.challenge.challengeId === snap.id);
      if (!snap.exists() || snap.data().completionStatus === "cancelled" || !change) return sum;
      return sum + (Number(change.complete) - Number(snap.data().completionStatus === "completed")) * Math.max(0, Number(snap.data().pointReward ?? 0));
    }, 0);
    const newTotal = Math.max(0, Number(petSnapshot.data().totalPoints ?? 0) + earned + challengeDelta);
    const nextLevel = levelForTotal(levels, newTotal);
    tx.set(doc(db, "memories", memoryId), {
      ...newMemory,
      ...(input.activityType === "Walk" && input.walkRoute ? { walkRoute: input.walkRoute } : {}),
      ...(input.customActivityName ? { customActivityName: input.customActivityName } : {}),
      ...(locationLabel ? { locationLabel } : {}),
    });
    if(careSnap)tx.update(careSnap.ref,{[`completedMemoryIds.${careDay}`]:memoryId});
    tx.update(petDocument, { totalPoints: newTotal, level: nextLevel, carePlanRevision: doc(collection(db,"memories")).id });
    for (const snapshot of challengeDocs) {
      if (!snapshot.exists() || snapshot.data().completionStatus === "cancelled") continue;
      const change = changes.find(c => c.challenge.challengeId === snapshot.id);
      if (!change) continue;
      tx.update(snapshot.ref, {
        progress: change.progress,
        completedBy: change.completedBy.map(getUserReference),
        completionStatus: change.complete ? "completed" : "in_progress",
        completedAt: change.complete ? (snapshot.data().completedAt ?? Timestamp.now()) : null,
      });
    }
  });
  const memory: Memory = { memoryId, ...newMemory, walkRoute: input.activityType === "Walk" ? input.walkRoute : null };
  logFeedbackStore.set(feedback);
  await settleCare(input.petId).catch(console.warn);
  dataVersionStore.set(dataVersionStore.get() + 1);
  return memory;
}
