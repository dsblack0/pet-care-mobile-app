import { expect, it } from '@jest/globals';
import { fetchUser, fetchUsers, fetchPetsForUser, fetchPetHome, fetchLevels } from '@/lib/homeData';
import { getPet } from '@/lib/db';
import { __seed, DocumentReference, Timestamp } from '../../../test/fakeFirestore';
const ref = (collection: string,id: string) => new DocumentReference(collection,id);
it('loads users, deduplicates IDs and skips missing pets', async () => {
  __seed('users','u',{name:'Alex'});
  __seed('pets','z',{name:'Zoe'}); __seed('pets','a',{name:'Ada'});
  for(const id of ['z','a','missing']) __seed('userPets',id,{userId:ref('users','u'),petId:ref('pets',id)});
  expect(await fetchUser('missing')).toBeNull();
  expect(await fetchUser('u')).toMatchObject({name:'Alex'});
  expect(Object.keys(await fetchUsers(['u','u','missing']))).toEqual(['u']);
  expect((await fetchPetsForUser('u')).map(p=>p.name)).toEqual(['Ada','Zoe']);
});
it('returns empty dashboard defaults', async () => {
  __seed('pets','p',{name:'Milo'});
  expect(await fetchPetHome((await getPet('p'))!)).toEqual({level:null,levelStart:0,nextReward:null,photoUrl:null,challenge:null,schedules:[],memories:[],usersById:{}});
});
it('selects the earliest active challenge and next locked reward', async () => {
  __seed('pets','p',{name:'Milo',level:2,totalPoints:100});
  __seed('levels','1',{levelNum:1,nextLevelPoints:80}); __seed('levels','2',{levelNum:2,nextLevelPoints:200});
  for(const n of [300,100,150]) __seed('rewards',String(n),{pointRequirement:n});
  __seed('users','u',{name:'Alex'});
  for(const [id,day,status] of [['late',20,'in_progress'],['early',10,'in_progress'],['done',1,'completed']] as const) __seed('challenges',id,{petId:ref('pets','p'),participants:[ref('users','u')],endDate:Timestamp.fromDate(new Date(2026,11,day)),completionStatus:status});
  const result = await fetchPetHome((await getPet('p'))!);
  expect(result.level?.levelNum).toBe(2); expect(result.levelStart).toBe(80);
  expect(result.nextReward?.pointRequirement).toBe(150); expect(result.challenge?.challengeId).toBe('early');
  expect(result.usersById.u.name).toBe('Alex'); expect(await fetchLevels()).toHaveLength(2);
});
