import { collection, doc, getDoc, runTransaction } from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { getSchedulesForPet,getMemoriesForPet,getLevels,getUserPetsForPet,petRef } from "@/lib/db";
import { currentUserId } from "@/lib/auth";
import { dataVersionStore } from "@/lib/store";
import { levelForTotal } from "@/lib/challengeAccounting";
import { careDays,dayKey,dayDate,weekDays,scheduled,matches } from "@/lib/carePlan";
import type { CareSchedule,Memory } from "@/types/firestore";
export type TaskInput = Pick<CareSchedule,"activityType"|"scheduledTime"|"recurrence"|"name"|"assignedTo"|"startDay"|"weekdays"|"notes">;
export type TaskScope = "single"|"week"|"future";
export async function saveTask(petId:string,input:TaskInput|null,old?:CareSchedule,selectedDay?:string,scope:TaskScope="future") {
 const uid=currentUserId(), links=await getUserPetsForPet(petId);
 const today=dayKey(new Date());
 const effective=old?(selectedDay??today):input?.startDay??today;
 if(effective<today || (old&&!scheduled(old,effective))) throw Error("Only today and future scheduled tasks can be changed.");
 if(input && (!input.name?.trim() || (input.assignedTo&&!links.some(l=>l.userId.id===input.assignedTo)))) throw Error("Check task details and assignment.");
 await runTransaction(db,async tx=>{
 const pet=await tx.get(petRef(petId));
 const members=await Promise.all(links.filter(l=>l.userId.id===uid||l.userId.id===input?.assignedTo).map(l=>tx.get(doc(db,"userPets",l.userPetId))));
 const prior=old?await tx.get(doc(db,"careSchedules",old.careScheduleId)):null;
 if(!pet.exists()||!members.some(m=>m.exists()&&m.data()?.userId.id===uid)) throw Error("Family access required.");
 if(input?.assignedTo&&!members.some(m=>m.exists()&&m.data()?.userId.id===input.assignedTo)) throw Error("Assignee is no longer a member.");
 const previous=prior?.data();
 if(prior&&(!prior.exists()||previous?.petId.id!==petId||!scheduled({...previous,careScheduleId:prior.id} as CareSchedule,effective)||previous?.endDay!==old?.endDay))throw Error("Task changed. Reload.");
 const nextRef=doc(collection(db,"careSchedules"));
 const tailRef=doc(collection(db,"careSchedules"));
 const boundary=dayDate(scope==="week"?weekDays(dayDate(effective))[6]:effective);boundary.setDate(boundary.getDate()+1);
 const limit=scope==="future"?previous?.endDay:dayKey(boundary);
 const end=previous?.endDay&&(!limit||previous.endDay<limit)?previous.endDay:limit;
 const tail=!!(previous&&scope!=="future"&&end&&(!previous.endDay||end<previous.endDay)&&previous.recurrence!=="once");
 const next=input?{...input,petId:petRef(petId),startDay:effective,recurrence:old&&scope==="single"?"once":input.recurrence,plannedAt:previous?.plannedAt??(old?0:Date.now()),recurrenceAnchor:previous?.recurrenceAnchor??previous?.startDay??effective,...(end?{endDay:end}:{})}:null;
 const linkedEntries=Object.entries(previous?.completedMemoryIds??{}).filter(([d])=>d>=effective) as [string,string][];
 const linked=await Promise.all(linkedEntries.map(([,id])=>tx.get(doc(db,"memories",id))));
 const nextIds:Record<string,string>={},tailIds:Record<string,string>={};
 const tailData=tail?{...previous,startDay:end,recurrenceAnchor:previous?.recurrenceAnchor??previous?.startDay??effective}:null;
 linked.forEach((snap,i)=>{if(!snap.exists())return;const [d,id]=linkedEntries[i];const m={...snap.data(),memoryId:id} as Memory;const target=tailData&&end&&d>=end?tailData:next&&(!end||d<end)?next:null;const ref=target===tailData?tailRef:nextRef;if(target&&m.careScheduleId?.id===prior?.id&&scheduled({...target,careScheduleId:ref.id} as CareSchedule,d)&&matches({...target,careScheduleId:prior!.id} as CareSchedule,m,d)){(target===tailData?tailIds:nextIds)[d]=id;tx.update(snap.ref,{careScheduleId:ref});}});
 if(prior)tx.update(prior.ref,{endDay:effective});
 if(next)tx.set(nextRef,{...next,completedMemoryIds:nextIds});
 if(tailData)tx.set(tailRef,{...tailData,completedMemoryIds:tailIds});
 tx.update(pet.ref,{carePlanRevision:Date.now()});
 });
 dataVersionStore.set(dataVersionStore.get()+1);
}
// Ledger stored on pet; transaction makes repeated evaluation idempotent.
export function careLedger(schedules:CareSchedule[],memories:Memory[],previous:Record<string,number>,now=new Date()){
 const ledger={...previous};const current=weekDays(now)[0];
 const starts=schedules.filter(s=>s.startDay).map(s=>s.startDay!).sort();
 if(starts.length){const cursor=dayDate(weekDays(dayDate(starts[0]))[0]);
 while(dayKey(cursor)<current){const days=weekDays(cursor);ledger[days[0]]=careDays(schedules,memories,days).filter(d=>d.complete).length>=5?5:0;cursor.setDate(cursor.getDate()+7);}}
 const delta=Object.values(ledger).reduce((a,b)=>a+b,0)-Object.values(previous).reduce((a,b)=>a+b,0);
 return {ledger,delta};
}
export async function settleCare(petId:string){
 const before=await getDoc(petRef(petId));if(!before.exists())return;
 const [schedules,memories,levels]=await Promise.all([getSchedulesForPet(petId),getMemoriesForPet(petId),getLevels()]);
 let changed=false;
 await runTransaction(db,async tx=>{const ref=petRef(petId),snap=await tx.get(ref);if(!snap.exists()||snap.data().carePlanRevision!==before.data().carePlanRevision)return;
 const ss=await Promise.all(schedules.map(s=>tx.get(doc(db,"careSchedules",s.careScheduleId))));
 const ms=await Promise.all(memories.map(m=>tx.get(doc(db,"memories",m.memoryId))));
 const data=snap.data(),previous=data.careBonusWeeks??{},result=careLedger(ss.filter(s=>s.exists()).map(s=>({...s.data(),careScheduleId:s.id} as CareSchedule)),ms.filter(m=>m.exists()).map(m=>({...m.data(),memoryId:m.id} as Memory)),previous);
 if(JSON.stringify(previous)===JSON.stringify(result.ledger))return;
 const total=Math.max(0,Number(data.totalPoints??0)+result.delta);
 tx.update(ref,{careBonusWeeks:result.ledger,totalPoints:total,level:levelForTotal(levels,total)});changed=true;});
 if(changed)dataVersionStore.set(dataVersionStore.get()+1);
}
