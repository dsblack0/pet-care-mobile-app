import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppState } from "react-native";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { getChallengesForPet, getMemoriesForPet, getSchedulesForPet, getFamily, petRef } from "@/lib/db";
import { dataVersionStore } from "@/lib/store";
import type { Challenge, Memory, CareSchedule, User } from "@/types/firestore";

type PreviewData = { petId: string; challenges: Challenge[]; memories: Memory[]; schedules: CareSchedule[]; members: User[] };

/** Refresh the same inputs used by logActivity, only while the Log tab is visible. */
export function useLogPreviewData(petId?: string) {
  const version = dataVersionStore.useValue();
  const [data, setData] = useState<PreviewData | null>(null);
  const [error, setError] = useState("");
  useFocusEffect(useCallback(() => {
    if (!petId) return;
    let live = true;
    let request = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      const id = ++request;
      try {
        const [challenges, memories, schedules, members] = await Promise.all([
          getChallengesForPet(petId), getMemoriesForPet(petId), getSchedulesForPet(petId), getFamily(petId),
        ]);
        if (live && id === request) {
          setData({ petId, challenges, memories, schedules, members });
          setError("");
        }
      } catch (e) {
        if (live && id === request) setError(String(e));
      }
    };
    const refresh = () => {
      if (!live) return;
      ++request;
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 100);
    };
    setData(null);
    setError("");
    void load();
    const listeners = ["challenges", "memories", "careSchedules", "userPets"].map(name =>
      onSnapshot(query(collection(db, name), where("petId", "==", petRef(petId))), refresh,
        () => { refresh(); }),
    );
    const app = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    return () => {
      live = false;
      if (timer !== undefined) clearTimeout(timer);
      listeners.forEach(unsubscribe => unsubscribe());
      app.remove();
    };
  }, [petId, version]));
  return { data: data?.petId === petId ? data : null, error };
}
