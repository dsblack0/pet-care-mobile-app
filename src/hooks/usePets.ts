import { settleCare } from "@/lib/carePlanData";
import { AppState } from "react-native";
import { useEffect, useState } from "react";

import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { userRef } from "@/lib/db";
import { auth, currentUserId, sessionStore } from "@/lib/auth";
import { fetchPetsForUser } from "@/lib/homeData";
import { accountDeletionStore, dataVersionStore, selectedPetStore } from "@/lib/store";
import type { Pet } from "@/types/firestore";

/** The signed-in user's pets and the selected one. Reloads after writes (e.g. a new pet). */
export function usePets() {
  const [pets, setPets] = useState<Pet[]>([]);
  const selectedPetId = selectedPetStore.useValue();
  const dataVersion = dataVersionStore.useValue();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const uid = auth.currentUser?.uid;
      if (!uid || accountDeletionStore.get()) return;
      const p = await fetchPetsForUser(uid);
      if (!cancelled && auth.currentUser?.uid === uid && !accountDeletionStore.get()) setPets(p);
    })();
    return () => {
      cancelled = true;
    };
  }, [dataVersion]);

  useEffect(() => {
    const uid=currentUserId();
    return onSnapshot(query(collection(db,"userPets"),where("userId","==",userRef(uid))), snapshot=>{
      if(snapshot.metadata.fromCache || accountDeletionStore.get() || auth.currentUser?.uid !== uid) return;
      const ids=new Set(snapshot.docs.map(d=>d.data().petId.id));
      setPets(previous=>previous.filter(p=>ids.has(p.petId)));
      if(selectedPetStore.get() && !ids.has(selectedPetStore.get()!)) selectedPetStore.set(null);
      if(!ids.size && !accountDeletionStore.get() && sessionStore.get()==="ready") sessionStore.set("onboarding");
      dataVersionStore.set(dataVersionStore.get()+1);
    },console.warn);
  }, []);
  const pet = pets.find((p) => p.petId === selectedPetId) ?? pets[0] ?? null;
  useEffect(()=>{if(!pet?.petId)return;const id=pet.petId;const check=()=>void settleCare(id).catch(console.warn);check();const sub=AppState.addEventListener("change",s=>{if(s==="active")check();});return()=>sub.remove();},[pet?.petId]);
  return { pets, pet };
}
