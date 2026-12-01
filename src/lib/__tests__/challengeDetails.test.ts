import { beforeEach, expect, it, jest } from '@jest/globals';
import { challengeKind, fetchChallengeDetail, fetchRewards, fetchChallenges, cancelChallenge, updateChallenge } from '@/lib/challengesData';
import type { Challenge } from '@/types/firestore';
import { __seed, DocumentReference, Timestamp } from '../../../test/fakeFirestore';
jest.mock('@/lib/auth',()=>({currentUserId:()=> 'u'}));
const petId=new DocumentReference('pets','p');
const user=(id:string)=>new DocumentReference('users',id);
const ts=(n:number)=>Timestamp.fromMillis(n);
beforeEach(()=>{
  __seed('pets','p',{name:'Milo',totalPoints:100,level:2});
  __seed('users','u',{name:'Alex'}); __seed('users','v',{name:'Emma'});
  __seed('challenges','c',{petId,participants:[user('u'),user('v'),user('missing')],completedBy:[user('u')],activityTypes:['Walk'],startDate:ts(1000),endDate:ts(5000),completionStatus:'in_progress'});
});
it.each([['unique_participants',false,'Participation','family members'],['shared_activities',false,'Together','shared activities'],['daily',true,'Together','shared activities'],['minutes',false,'Collective','minutes'],['daily',false,'Anyone can contribute','days logged'],['other',false,'Challenge','done']] as const)('describes %s (joint=%s)',(goalType,jointActivity,label,unit)=>{
  expect(challengeKind({goalType,jointActivity} as Challenge)).toEqual({label,unit});
});
it('returns null for missing challenge and pet',async()=>{
  expect(await fetchChallengeDetail('missing')).toBeNull(); expect(await fetchRewards('missing')).toBeNull();
});
it('shows latest matching contribution within inclusive dates and ignores missing users',async()=>{
  for(const [id,time,activity] of [['early',999,'Walk'],['first',1000,'Walk'],['latest',5000,'Walk'],['late',5001,'Walk'],['wrong',4999,'Play']] as const) __seed('memories',id,{petId,occurredAt:ts(time),activityType:activity,participants:[user('u')]});
  const detail=await fetchChallengeDetail('c');
  expect(detail?.rows.map(r=>[r.user.userId,r.done,r.latest?.memoryId??null])).toEqual([['u',true,'latest'],['v',false,null]]);
});
it('sorts rewards and computes the level at which each unlocks',async()=>{
  __seed('levels','l2',{levelNum:2,nextLevelPoints:200}); __seed('levels','l1',{levelNum:1,nextLevelPoints:100}); __seed('levels','l3',{levelNum:3,nextLevelPoints:300});
  __seed('rewards','high',{pointRequirement:200}); __seed('rewards','equal',{pointRequirement:100}); __seed('rewards','low',{pointRequirement:20});
  const page=await fetchRewards('p');
  expect(page?.level?.levelNum).toBe(2); expect(page?.nextLevel?.levelNum).toBe(3); expect(page?.levelStart).toBe(100);
  expect(page?.unlocked.map(r=>r.rewardId)).toEqual(['low','equal']); expect(page?.upcoming.map(r=>[r.reward.rewardId,r.level])).toEqual([['high',3]]);
});
it('handles missing level configuration',async()=>{
  __seed('rewards','high',{pointRequirement:200}); const page=await fetchRewards('p');
  expect(page).toMatchObject({level:null,nextLevel:null,levelStart:0,upcoming:[{level:1}]});
});
it('sorts active challenges by deadline and history by newest deadline',async()=>{
  for(const [id,status,end,completed] of [['a','in_progress',3000,0],['b','completed',6000,2000],['d','completed',7000,3000],['e','expired',8000,0]] as const) __seed('challenges',id,{petId,completionStatus:status,endDate:ts(end),completedAt:completed?ts(completed):null});
  const page=await fetchChallenges('p'); expect(page.active.map(c=>c.challengeId)).toEqual(['a','c']); expect(page.completed.map(c=>c.challengeId)).toEqual(['d','b']); expect(page.history.map(c=>c.challengeId)).toEqual(['e','d','b']);
});
it('rejects cancellation and editing of missing challenges',async()=>{
  await expect(cancelChallenge('missing')).rejects.toThrow(); await expect(updateChallenge('missing',{title:'Valid',description:'',goal:2,participantIds:['u']})).rejects.toThrow();
});
