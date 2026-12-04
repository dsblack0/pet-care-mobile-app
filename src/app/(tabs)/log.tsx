import { useCarePlan } from "@/hooks/useCarePlan";
import { useLogPreviewData } from "@/hooks/useLogPreviewData";
import { eligibleTasks } from "@/lib/carePlan";
import { RoutePicker } from "@/components/walk/RoutePicker";
import type { SavedWalk } from "@/lib/savedWalks";
import { WalkRecorder } from "@/components/walk/WalkRecorder";
import { RoutePreview } from "@/components/walk/RoutePreview";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { HomeHeader } from "@/components/home/HomeHeader";
import { ACTIVITIES, ActivityGrid } from "@/components/log/ActivityGrid";
import { DurationPicker } from "@/components/log/DurationPicker";
import { LocationCard } from "@/components/log/LocationCard";
import { MemoryCard } from "@/components/log/MemoryCard";
import { ParticipantsCard } from "@/components/log/ParticipantsCard";
import { SectionHeader } from "@/components/log/SectionHeader";
import { WhenField } from "@/components/log/WhenField";
import { auth, currentUserId } from "@/lib/auth";
import { onAuthStateChanged } from "firebase/auth";
import { colors, fonts } from "@/constants/theme";
import { usePets } from "@/hooks/usePets";
import type { Place } from "@/lib/location";
import { logActivity } from "@/lib/logData";
import { challengeChanges } from "@/lib/challengeAccounting";
import { countsToward } from "@/lib/challengeProgress";
import { getUserReference, getPetReference } from "../../../firebaseServices/memoriesService";
import { Timestamp } from "firebase/firestore";
import type { Memory } from "@/types/firestore";
import { selectedPetStore } from "@/lib/store";

/** Activities where "How long?" applies. */


export default function LogScreen() {


  const [pickingRoute,setPickingRoute]=useState(false);
  const [reference,setReference]=useState<SavedWalk|null>(null);
  const [recording, setRecording] = useState(false);
  const [walkRoute, setWalkRoute] = useState<Memory["walkRoute"]>(null);
  const [activity, setActivity] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | "custom" | null>(null);
  const [otherActivity, setOtherActivity] = useState("");
  const [customMinutes, setCustomMinutes] = useState("");
  const [occurredAt, setOccurredAt] = useState(() => new Date());
  const [participants, setParticipants] = useState<string[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      // Keep a challenge's preselected assignee if this is the same user.
      setParticipants((cur) =>
        user ? (cur.includes(user.uid) ? cur : [user.uid]) : [],
      );
    });
    return unsubscribe;
  }, []);

  const { pets, pet } = usePets();
  const petId = pet?.petId;
  useCarePlan(petId); // Preserve existing weekly care settlement behavior.
  const { data: care, error: previewError } = useLogPreviewData(petId);
  const family = care?.members ?? [];
  const challenges = care?.challenges ?? [];
  const existingMemories = care?.memories ?? [];
  const [careTaskId,setCareTaskId]=useState<string|null>(null);
  const [directCare,setDirectCare]=useState(false);
  const options=eligibleTasks(care?.schedules??[],care?.memories??[],auth.currentUser?.uid??"",activity??"",occurredAt);

  // "Log for this challenge" opens this tab with the activity (and assignee) chosen.
  // Each tap sends a new `t`, so the same activity can be picked again later.
  const params = useLocalSearchParams<{ activity?: string; participant?: string; careTaskId?: string; t?: string }>();
  const [appliedParams, setAppliedParams] = useState<string | undefined>();
  if (params.activity && params.t && params.t !== appliedParams) {
    setAppliedParams(params.t);
    setCareTaskId(params.careTaskId??null);
    setDirectCare(!!params.careTaskId);
    setOccurredAt(new Date());
    setActivity(params.activity);
    setParticipants(
      [...new Set([auth.currentUser?.uid, params.participant].filter(
        (id): id is string => !!id,
      ))],
    );
  }



  const resetForm = () => {
    setActivity(null);
    setCareTaskId(null);
    setDirectCare(false);
    setWalkRoute(null);
    setDuration(null);
    setOtherActivity("");
    setCustomMinutes("");
    setOccurredAt(new Date());
    setParticipants(auth.currentUser ? [auth.currentUser.uid] : []);
    setPlace(null);
    setPhotoUri(null);
    setCaption("");
    setError(null);
  };

  const selectPet = (id: string) => {
    if (id === petId) return;
    setWalkRoute(null);
    setCareTaskId(null);
    setDirectCare(false);
    selectedPetStore.set(id);
    setParticipants([currentUserId()]);
  };

  const toggleParticipant = (userId: string) =>
    setParticipants((cur) =>
      cur.includes(userId)
        ? cur.filter((id) => id !== userId)
        : [...cur, userId],
    );

  const minutes = duration === "custom" ? Number(customMinutes) : (duration ?? undefined);
  const basePoints = 0;
  const bonusPoints = participants.length > 1 ? 5 : 0;
  const validDuration = duration !== "custom" || (Number.isFinite(minutes) && !!minutes && minutes > 0);
  const previewReady = !!care && !previewError && validDuration && participants.length > 0 && occurredAt.getTime() <= Date.now();
  const previewMemory = previewReady && activity && petId ? {
    memoryId: "preview", petId: getPetReference(petId), createdBy: getUserReference(currentUserId()),
    occurredAt: Timestamp.fromDate(occurredAt), activityType: activity,
    participants: participants.map(getUserReference), durationMinutes: minutes ?? null,
  } as Memory : null;
  const projected = previewMemory ? challengeChanges(
    challenges.filter((c) => countsToward(c, previewMemory)),
    [...existingMemories, previewMemory],
  ).filter(c => c.challenge.completionStatus === "in_progress" && c.progress > c.challenge.progress) : [];
  const canSubmit =
    !!pet &&
    !!activity &&
    participants.length > 0 &&
    (activity !== "Other" || !!otherActivity.trim()) &&
    (duration !== "custom" || (Number.isFinite(minutes) && !!minutes && minutes > 0)) &&
    occurredAt.getTime() <= Date.now() &&
    (!careTaskId || (!!care && !previewError && options.some(s=>s.careScheduleId===careTaskId))) &&
    (!directCare || !!careTaskId) &&
    !submitting;

  const submit = async () => {
    if (!pet || !activity || !canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await logActivity({
        careTaskId: careTaskId,
        walkRoute: activity === "Walk" ? walkRoute : null,
        petId: pet.petId,
        createdBy: currentUserId(),
        activityType: activity,
        occurredAt,
        customActivityName: activity === "Other" ? otherActivity.trim() : undefined,
        participants,
        durationMinutes: minutes,
        description: caption.trim() || undefined,
        localPhotoUri: photoUri ?? undefined,
        location: place ?? undefined,
        basePoints,
        bonusPoints,
      });
      resetForm();
      router.navigate("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  };

  // "Walk · 30 min · with Leah · estimated +25 Points"
  const activityLabel = ACTIVITIES.find((a) => a.type === activity)?.label;
  const others = family
    .filter(
      (u) => u.userId !== currentUserId() && participants.includes(u.userId),
    )
    .map((u) => u.name);
  const summary = [
    activity === "Other" ? (otherActivity.trim() || "Other") : (activityLabel ?? "Pick an activity"),
    minutes ? `${minutes} min` : null,
    others.length ? `with ${others.join(" + ")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <HomeHeader
        pet={pet}
        pets={pets}
        onSelectPet={selectPet}
        eyebrow="Log Memory"
        compact
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View>
            <SectionHeader title="Add a memory"  />
            <MemoryCard
              petName={pet?.name ?? "your pet"}
              photoUri={photoUri}
              caption={caption}
              onPhotoChange={setPhotoUri}
              onCaptionChange={setCaption}
            />
          </View>

          <View>
            <SectionHeader
              title={`What did ${pet?.name ?? "your pet"} do?`}
              hint="Required"
            />
            <ActivityGrid
              selected={activity}
              onSelect={value => { if(directCare) return; setCareTaskId(null); setActivity(value); if (value !== "Walk") setWalkRoute(null); }}
              species={pet?.species}
            />
            {activity === "Walk" && <View style={[styles.challengePreview, styles.walkRouteSpacing]}>
              <SectionHeader title="Walk route" hint="Optional" />
              {walkRoute ? <><RoutePreview points={walkRoute.points}/><Text style={styles.challengePreviewDetail}>{(walkRoute.distanceMeters / 1609.344).toFixed(2)} mi recorded</Text><Pressable onPress={() => setWalkRoute(null)}><Text style={styles.challengePreviewName}>Remove route</Text></Pressable></> : <><Text style={styles.challengePreviewDetail}>Log a memory as usual, or record your GPS route.</Text><Pressable style={styles.button} onPress={() => {setReference(null);setRecording(true);}}><Text style={styles.buttonText}>Record walk</Text></Pressable><Pressable style={styles.button} onPress={()=>setPickingRoute(true)}><Text style={styles.buttonText}>Follow a past route</Text></Pressable></>}
            </View>}
            {pickingRoute && petId && auth.currentUser && <RoutePicker uid={auth.currentUser.uid} petId={petId} onClose={()=>setPickingRoute(false)} onChoose={w=>{setReference(w);setPickingRoute(false);setRecording(true);}}/>}
            {recording && <WalkRecorder selectedRoute={reference??undefined} petId={petId??undefined} reference={reference?.route} onCancel={() => setRecording(false)} onBack={() => {setRecording(false);if(reference){setReference(null);setPickingRoute(true);}}} onFinish={route => { setRecording(false); setWalkRoute(route); setOccurredAt(new Date(route.startedAtMs)); setDuration("custom"); setCustomMinutes(String(Math.max(1, Math.round(route.durationSeconds / 60)))); }} />}
            {activity === "Other" && (
              <TextInput style={styles.otherInput} value={otherActivity} onChangeText={setOtherActivity} placeholder="What activity did you do?" placeholderTextColor={colors.textMuted} maxLength={100} accessibilityLabel="Custom activity name" />
            )}
          </View>

          {directCare?<View style={styles.challengePreview}><SectionHeader title="Care task"/><Text style={styles.challengePreviewName}>{care?.schedules.find(s=>s.careScheduleId===careTaskId)?.name??activity}</Text><Text style={styles.challengePreviewDetail}>{!care || previewError ? "Checking task availability…" : options.some(s=>s.careScheduleId===careTaskId)?"Saving this memory will complete your care task.":"This task is not available for the selected date. Return to the Care Plan or choose an eligible date."}</Text></View>:(options.length>0||careTaskId)&&<View style={styles.challengePreview}><SectionHeader title="Complete a care task" hint="Optional"/>
            {options.map(s=><Pressable key={s.careScheduleId} onPress={()=>setCareTaskId(s.careScheduleId)}><Text style={styles.challengePreviewName}>{careTaskId===s.careScheduleId?"✓ ":"○ "}{s.name??s.activityType} · {s.scheduledTime??"Anytime"}</Text></Pressable>)}
            <Pressable onPress={()=>setCareTaskId(null)}><Text style={styles.challengePreviewName}>{careTaskId===null?"✓ ":"○ "}Just log a memory</Text></Pressable>
            {careTaskId&&!options.some(s=>s.careScheduleId===careTaskId)&&<Text style={styles.challengePreviewDetail}>Selected task is no longer available. Choose another or log a normal memory.</Text>}
          </View>}
          <View>
            <SectionHeader
              title="How long?"
              hint="Optional"
            />
            <DurationPicker
              choice={duration}
              customMinutes={customMinutes}
              onChoose={setDuration}
              onCustomChange={setCustomMinutes}
            />
          </View>

          <View>
            <SectionHeader title="When did it happen?" hint="Choose date & time" />
            <WhenField value={occurredAt} onChange={setOccurredAt} />
          </View>

          {family.some((user) => user.userId !== currentUserId()) && <View>
            <SectionHeader
              title="Who participated?"
              hint="Select all that apply"
            />
            <ParticipantsCard
              family={family}
              currentUserId={currentUserId()}
              selected={participants}
              onToggle={toggleParticipant}
            />
          </View>}

          <View>
            <SectionHeader title="Where were you?" hint="Optional" />
            <LocationCard place={place} onChange={setPlace} />
          </View>

          {activity && <View style={styles.challengePreview}>
            <Text style={styles.challengePreviewTitle}>Challenge progress</Text>
            {previewError ? <Text style={styles.challengePreviewDetail}>Unable to refresh progress. Please try again shortly.</Text> : !care ? <Text style={styles.challengePreviewDetail}>Checking challenge progress…</Text> : !previewReady ? <Text style={styles.challengePreviewDetail}>Complete valid activity details to preview progress.</Text> : projected.length ? projected.map(item => (
              <View key={item.challenge.challengeId} style={styles.challengePreviewItem}>
                <Text style={styles.challengePreviewName}>{item.challenge.title}</Text>
                <Text style={styles.challengePreviewDetail}>
                  {item.challenge.progress} → {item.progress} / {item.challenge.goal}{item.complete ? " · Completes challenge!" : ""}
                </Text>
              </View>
            )) : <Text style={styles.challengePreviewDetail}>No active challenges affected by these selections.</Text>}
          </View>}

          <View style={styles.footer}>
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable
              style={[styles.button, !canSubmit && styles.buttonDisabled]}
              onPress={submit}
              disabled={!canSubmit}
              accessibilityRole="button"
            >
              <Ionicons name="checkmark" size={22} color="#FFFFFF" />
              <Text style={styles.buttonText}>
                {submitting ? "Saving…" : "Log Memory"}
              </Text>
            </Pressable>
            <Text style={styles.summary}>
              {summary}

            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: 20, paddingTop: 12, gap: 26, paddingBottom: 40 },
  footer: { gap: 12 },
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
  summary: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
  challengePreview: { padding: 16, borderRadius: 18, backgroundColor: colors.primarySoft, gap: 10 },
  walkRouteSpacing: { marginTop: 12 },
  challengePreviewTitle: { fontFamily: fonts.heading, fontSize: 18, color: colors.primary },
  challengePreviewItem: { padding: 12, borderRadius: 12, backgroundColor: colors.surface, gap: 4 },
  challengePreviewName: { fontFamily: fonts.subheading, color: colors.text },
  challengePreviewDetail: { color: colors.textMuted, fontSize: 13 },
  error: { color: colors.openText, textAlign: "center" },
  otherInput: { marginTop: 12, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 16, minHeight: 52, color: colors.text, fontSize: 16 },
});
