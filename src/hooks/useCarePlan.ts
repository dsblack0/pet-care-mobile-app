import {useEffect,useState} from "react";
import {AppState} from "react-native";
import {getSchedulesForPet,getMemoriesForPet,getFamily} from "@/lib/db";
import {settleCare} from "@/lib/carePlanData";
import {dataVersionStore} from "@/lib/store";
import type {CareSchedule,Memory,User} from "@/types/firestore";
export function useCarePlan(petId?:string){
 const version=dataVersionStore.useValue();
 const [data,setData]=useState<{petId:string;schedules:CareSchedule[];memories:Memory[];members:User[]}|null>(null);
 const [error,setError]=useState("");
 useEffect(()=>{if(!petId)return;let live=true;
 const load=async()=>{try{const [schedules,memories,members]=await Promise.all([getSchedulesForPet(petId),getMemoriesForPet(petId),getFamily(petId)]);if(live){setData({petId,schedules,memories,members});setError("");}await settleCare(petId);}catch(e){if(live)setError(String(e));}};
 void load();const sub=AppState.addEventListener("change",s=>{if(s==="active")void load();});return()=>{live=false;sub.remove();};},[petId,version]);
 return {data:data?.petId===petId?data:null,error};
}
