import { clearSignUpDraft } from "@/lib/signUpData";
import { resetOnboardingAfterDeletion } from "@/lib/onboardingData";
import { dayKey } from "@/lib/carePlan";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteUser, signOut as firebaseSignOut, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { collection, doc, getDocs, getDoc, query, where, writeBatch, runTransaction, type DocumentReference } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { auth, currentUserId, sessionStore } from '@/lib/auth';
import { getUserPetsForPet, getUserPetsForUser, petRef, userRef } from '@/lib/db';
import { deleteMemory } from '@/lib/deleteMemory';
import { fetchPetsForUser } from '@/lib/homeData';
import { accountDeletionStore, dataVersionStore, selectedPetStore, logFeedbackStore } from '@/lib/store';
import { readWalk, pauseWalk, writeWalk } from '@/lib/walkSession';

const rows = (name: string, field: string, value: unknown) => getDocs(query(collection(db, name), where(field, '==', value)));
const bump = () => dataVersionStore.set(dataVersionStore.get() + 1);
export const PET_COLLECTIONS = ['memories','challenges','careSchedules','invitations','challengePreferences','petRewards','nudges','recaps'] as const;
async function erase(refs: DocumentReference[]) {
  const unique = [...new Map(refs.map(r => [r.path,r])).values()];
  for (let i=0;i<unique.length;i+=400) {
    const batch=writeBatch(db); unique.slice(i,i+400).forEach(r=>batch.delete(r)); await batch.commit();
  }
}
export async function isFamilyOwner(petId:string) {
  const uid=currentUserId(); return (await getUserPetsForPet(petId)).some(m=>m.userId.id===uid && m.role==='owner');
}
async function requireOwner(petId:string) { if (!await isFamilyOwner(petId)) throw Error('Only the family owner can do this.'); }
async function clearLocal(uid:string, petId?:string, allPetUsers=false) {
  const keys=await AsyncStorage.getAllKeys();
  const matching=keys.filter(k=>k.startsWith('pawmily.savedWalks.v1:') && (allPetUsers || k.startsWith(`pawmily.savedWalks.v1:${uid}:`)) && (!petId || k.endsWith(`:${petId}`)));
  if(petId) matching.push(`petcare.seenLevel.${petId}`);
  else matching.push('petcare.pendingInvitationToken');
  await AsyncStorage.multiRemove(matching);
  // The existing recorder stores an account ID, not a pet ID. Only clear it on account deletion.
  if(!petId && (await readWalk())?.owner===uid) { await pauseWalk(); await writeWalk(null); }
  logFeedbackStore.set(null);
}
export async function refreshAfterDeparture() {
  const pets=await fetchPetsForUser(currentUserId());
  if(!pets.some(p=>p.petId===selectedPetStore.get())) selectedPetStore.set(pets[0]?.petId??null);
  sessionStore.set(pets.length?'ready':'onboarding'); bump(); return pets.length>0;
}
async function unlink(petId:string, target:string, ownerAction:boolean) {
  const actor=currentUserId();
  if(ownerAction && actor===target) throw Error('Owners cannot remove themselves.');
  if(!ownerAction && actor!==target) throw Error('You can only leave for yourself.');
  const links=await getUserPetsForPet(petId);
  const targets=links.filter(m=>m.userId.id===target);
  const owners=links.filter(m=>m.userId.id===actor && m.role==='owner');
  if(ownerAction && !owners.length) throw Error('Only the family owner can remove members.');
  if(targets.some(m=>m.role==='owner')) throw Error('Owners must transfer ownership or delete the family first. Ownership transfer is not available yet.');
  const care=await rows("careSchedules","petId",petRef(petId));
  const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);const effective=dayKey(tomorrow);
  const pref=await rows('challengePreferences','petId',petRef(petId));
  const user=await getDoc(userRef(target));
  const invites=await rows('invitations','petId',petRef(petId));
  await runTransaction(db,async tx=>{
    const [pet,profile,...members]=await Promise.all([tx.get(petRef(petId)),tx.get(userRef(target)),...links.map(m=>tx.get(doc(db,'userPets',m.userPetId)))]);
    const active=members.filter(m=>m.exists());
    if(ownerAction && !active.some(m=>m.data()?.userId.id===actor && m.data()?.role==='owner')) throw Error('Owner access required.');
    const remove=active.filter(m=>m.data()?.userId.id===target);
    if(remove.some(m=>m.data()?.role==='owner')) throw Error('Cannot remove an owner.');
    if(!remove.length) return;
    for(const s of care.docs){const d=s.data();if(d.assignedTo!==target||d.endDay)continue;
      if(d.recurrence==="once"&&d.startDay<effective)continue;
      tx.update(s.ref,{endDay:effective});
      const template={...d};delete template.completedMemoryIds;
      tx.set(doc(collection(db,"careSchedules")),{...template,assignedTo:null,startDay:d.startDay>effective?d.startDay:effective,plannedAt:Date.now()});
    }
    // Future preferences and outstanding invitations are cleaned in the same commit.
    for(const p of pref.docs) {
      const d=p.data();
      tx.update(p.ref,{userIds:(d.userIds??[]).filter((r:DocumentReference)=>r.id!==target),participantsByActivity:Object.fromEntries(Object.entries(d.participantsByActivity??{}).map(([a,ids])=>[a,(ids as (string|DocumentReference)[]).filter(r=>(typeof r==='string'?r:r.id)!==target)]))});
    }
    invites.docs.filter(i=>!i.data().acceptanceStatus && (i.data().senderId?.id===target || i.data().toEmailAddress===user.data()?.email)).forEach(i=>tx.delete(i.ref));
    remove.forEach(m=>tx.delete(m.ref));
    if(pet.exists()) tx.update(pet.ref,{numberOfMembers:Math.max(0,active.length-remove.length)});
    if(profile.exists()) tx.update(profile.ref,{numberOfPets:Math.max(0,Number(profile.data().numberOfPets??0)-1)});
  });
  if(actor===target) await clearLocal(actor,petId);
  bump();
}
export const removeFamilyMember=(petId:string,uid:string)=>unlink(petId,uid,true);
export const leaveFamily=(petId:string)=>unlink(petId,currentUserId(),false);
export async function deletePetFamily(petId:string, confirmation:string) {
  await requireOwner(petId);
  const pet=await getDoc(petRef(petId));
  if(!pet.exists() || confirmation!==pet.data().name) throw Error('Enter the exact pet name.');
  const links=await getUserPetsForPet(petId);
  const related=await Promise.all(PET_COLLECTIONS.map(c=>rows(c,'petId',petRef(petId))));
  const children=await Promise.all(['settings','challengeWeeks'].map(c=>getDocs(collection(db,'pets',petId,c))));
  const cooldowns=await getDocs(collection(db,'nudgeCooldowns'));
  if(links.length+new Set(links.map(l=>l.userId.id)).size+1>450) throw Error("Family too large for atomic membership cleanup.");
  await requireOwner(petId);
  await erase([...related,...children].flatMap(s=>s.docs.map(d=>d.ref)).concat(cooldowns.docs.filter(d=>d.id.startsWith(`${petId}_`)).map(d=>d.ref)));
  // Keep the owner link until the final atomic commit, so failed cleanup can be retried.
  const ids=[...new Set(links.map(l=>l.userId.id))];
  if(links.length+ids.length+1>450) throw Error('Family too large for atomic membership cleanup.');
  await runTransaction(db,async tx=>{
    const [p,...snapshots]=await Promise.all([tx.get(petRef(petId)),...links.map(l=>tx.get(doc(db,'userPets',l.userPetId))),...ids.map(id=>tx.get(userRef(id)))]);
    const memberships=snapshots.slice(0,links.length).filter(s=>s.exists());
    if(!memberships.some(s=>s.data()?.userId.id===currentUserId() && s.data()?.role==='owner')) throw Error('Owner access required.');
    memberships.forEach(s=>tx.delete(s.ref));
    snapshots.slice(links.length).forEach(s=>{if(s.exists() && memberships.some(m=>m.data()?.userId.id===s.id)) tx.update(s.ref,{numberOfPets:Math.max(0,Number(s.data()?.numberOfPets??0)-1)});});
    tx.delete(p.ref);
  });
  await clearLocal(currentUserId(),petId,true); bump();
}
export async function deleteAccount(password:string,confirmation:string) {
  const user=auth.currentUser;
  if(!user?.email || confirmation!=='DELETE') throw Error('Confirm account deletion first.');
  const uid=user.uid;
  accountDeletionStore.set(true);
  try {
    await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password));
    const owned=await getUserPetsForUser(uid);
    for(const petId of new Set(owned.filter(l=>l.role==='owner').map(l=>l.petId.id))) {
      const pet=await getDoc(petRef(petId));
      if(!pet.exists()) throw Error('An owned pet record is missing. Account deletion cannot continue.');
      await deletePetFamily(petId,pet.data().name);
    }
    const links=await getUserPetsForUser(uid);
    if(links.some(l=>l.role==='owner')) throw Error('An owned family remains. Please retry account deletion.');
    const authored=await rows('memories','createdBy',userRef(uid));
    for(const memory of authored.docs) {
      const petId=memory.data().petId.id;
      // Recaps containing a deleted memory may contain its exported picture.
      const recaps=await getDocs(query(collection(db,'recaps'),where('memoriesUsed','array-contains',memory.ref)));
      await erase(recaps.docs.map(r=>r.ref));
      await deleteMemory(petId,memory.id);
    }
    for(const petId of new Set(links.map(l=>l.petId.id))) await unlink(petId,uid,false);
    // Keep other authors' memories and historical participant references intact.
    const related=await Promise.all([rows('invitations','senderId',userRef(uid)),rows('invitations','toEmailAddress',user.email.toLowerCase()),rows('nudges','senderId',userRef(uid)),rows('nudges','recipientId',userRef(uid)),rows('recaps','createdBy',userRef(uid)),rows('pushTokens','userId',userRef(uid)),getDocs(collection(db,'users',uid,'pushDevices'))]);
    await erase(related.flatMap(s=>s.docs.map(d=>d.ref)));
    await clearLocal(uid);
    const cooldowns=await getDocs(collection(db,'nudgeCooldowns'));
    await erase(cooldowns.docs.filter(d=>d.id.split('_').slice(1).includes(uid)).map(d=>d.ref));
    await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password));
    await erase([userRef(uid)]);
    await deleteUser(user);
    await firebaseSignOut(auth);
    clearSignUpDraft();
    resetOnboardingAfterDeletion();
    selectedPetStore.set(null); sessionStore.set('signedOut');
  } finally {
    accountDeletionStore.set(false);
  }
}
