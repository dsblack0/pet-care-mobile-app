import { expect,it } from '@jest/globals';
import * as memories from '../../../firebaseServices/memoriesService';
import * as preferences from '../../../firebaseServices/challengePreferencesService';
import { createMemory } from '../../../models/memories';
import { createChallengePreference } from '../../../models/challengePreferences';
import { __get, Timestamp } from '../../../test/fakeFirestore';
it('creates and persists a memory with default optional fields',async()=>{
  const pet=memories.getPetReference('p'), user=memories.getUserReference('u');
  const memory=createMemory(pet,user,Timestamp.now(),'Park','Walk',[user]);
  const id=await memories.saveMemory(memory);
  expect(__get('memories',id)).toMatchObject({petId:pet,createdBy:user,description:'Park',photoPath:null,basePoints:0,bonusPoints:0});
  expect(memories.getCareScheduleReference('s').path).toBe('careSchedules/s');
});
it('persists challenge preferences using the correct document references',async()=>{
  const pet=preferences.getPetReference('p'), user=preferences.getUserReference('u');
  expect(pet.path).toBe('pets/p'); expect(user.path).toBe('users/u');
  const pref=createChallengePreference(pet,[user],['Walk']);
  const id=await preferences.saveChallengePreference(pref); expect(__get('challengePreferences',id)).toEqual(pref);
});
