import { beforeEach, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';
import { ensureWeeklyChallenges, expireFinishedChallenges, regenerateFamilyChallenges, createFreePresetChallenges } from '@/lib/weeklyChallenges';
import { currentWeek } from '@/lib/format';
import { __all, __get, __seed, DocumentReference, Timestamp } from '../../../test/fakeFirestore';
jest.mock('react-native',()=>({Platform:{OS:'android'}}));
jest.mock('@/lib/appleChallengeEngine',()=>({generateApple:jest.fn()}));
beforeEach(()=>{
  (Platform as {OS:string}).OS='android';
  __seed('pets','p',{name:'Milo',species:'Cat'});
  __seed('users','u',{name:'Alex'});
  __seed('userPets','link',{petId:new DocumentReference('pets','p'),userId:new DocumentReference('users','u')});
});
it('generates presets once per week',async()=>{
  await ensureWeeklyChallenges('p');
  expect(__all('challenges')).toHaveLength(3);
  for(const [,c] of __all('challenges')) {expect(c.generationWeek).toBe(currentWeek());expect(c.activityTypes).not.toContain('Walk');}
  await ensureWeeklyChallenges('p'); expect(__all('challenges')).toHaveLength(3);
});
it('expires only overdue active challenges',async()=>{
  for(const [id,status,offset] of [['old','in_progress',-10000],['done','completed',-10000],['future','in_progress',10000]] as const) __seed('challenges',id,{petId:new DocumentReference('pets','p'),completionStatus:status,endDate:Timestamp.fromDate(new Date(Date.now()+offset))});
  await expireFinishedChallenges('p'); expect(__get('challenges','old')?.completionStatus).toBe('expired'); expect(__get('challenges','done')?.completionStatus).toBe('completed'); expect(__get('challenges','future')?.completionStatus).toBe('in_progress');
});
it('rejects unsupported AI and free plan generation',async()=>{
  await expect(regenerateFamilyChallenges('p')).rejects.toThrow('Android');
  (Platform as {OS:string}).OS='ios';
  await expect(regenerateFamilyChallenges('p')).rejects.toThrow('Pawmily Plus');
});
it('does not generate while another device holds a lease',async()=>{
  __seed('pets/p/challengeWeeks','current',{status:'generating',leaseUntil:Date.now()+60000});
  await ensureWeeklyChallenges('p'); expect(__all('challenges')).toHaveLength(0);
});
it('rejects missing pets and families without eligible members',async()=>{
  await expect(createFreePresetChallenges('missing')).rejects.toThrow('Pet not found');
  __seed('pets','empty',{name:'Solo',species:'Dog'});
  await expect(createFreePresetChallenges('empty')).rejects.toThrow('eligible');
});
it('releases the generation lease after a failed preset generation',async()=>{
  await expect(ensureWeeklyChallenges('missing')).rejects.toThrow('Pet not found');
  expect(__get('pets/missing/challengeWeeks','current')).toMatchObject({status:'failed',leaseUntil:0});
});
it('respects a completed generation lease even without challenge documents',async()=>{
  __seed('pets/p/challengeWeeks','current',{week:currentWeek(),status:'complete'});
  await ensureWeeklyChallenges('p'); expect(__all('challenges')).toHaveLength(0);
});
it('replaces active generated challenges but preserves completed ones',async()=>{
  for(const [id,status] of [['old','in_progress'],['done','completed']]) __seed('challenges',id,{petId:new DocumentReference('pets','p'),completionStatus:status,generatedBy:'free-preset',endDate:Timestamp.now()});
  await createFreePresetChallenges('p');
  expect(__get('challenges','old')?.completionStatus).toBe('cancelled');
  expect(__get('challenges','done')?.completionStatus).toBe('completed');
});
