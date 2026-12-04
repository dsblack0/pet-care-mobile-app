import {beforeEach,expect,it,jest} from '@jest/globals';
import {saveTask,settleCare,type TaskInput} from '@/lib/carePlanData';
import {dayKey,weekDays,scheduled} from '@/lib/carePlan';
import {dataVersionStore} from '@/lib/store';
import {__all,__get,__seed,DocumentReference,Timestamp} from '../../../test/fakeFirestore';
import type {CareSchedule} from '@/types/firestore';
jest.mock('@/lib/auth',()=>({currentUserId:()=> 'u'}));
const petId=new DocumentReference('pets','p'), userId=new DocumentReference('users','u');
const today=dayKey(new Date());
const input:TaskInput={name:'Breakfast',activityType:'Feed',recurrence:'daily',startDay:today,assignedTo:'u',scheduledTime:null,weekdays:[],notes:''};
const old={...input,careScheduleId:'old',petId,plannedAt:1} as CareSchedule;
beforeEach(()=>{__seed('pets','p',{totalPoints:10,level:1});__seed('userPets','link',{petId,userId});});
it('creates a new task and updates the pet revision',async()=>{const version=dataVersionStore.get();await saveTask('p',input);expect(__all('careSchedules')).toEqual([[expect.any(String),expect.objectContaining({...input,petId,plannedAt:expect.any(Number),completedMemoryIds:{}})]]);expect(__get('pets','p')?.carePlanRevision).toEqual(expect.any(Number));expect(dataVersionStore.get()).toBe(version+1);});
it('rejects blank task names and missing family access',async()=>{await expect(saveTask('p',{...input,name:' '})).rejects.toThrow('Check task details');await expect(saveTask('missing',{...input,assignedTo:null})).rejects.toThrow('Family access');expect(__all('careSchedules')).toEqual([]);});
it('rejects a stale schedule version',async()=>{__seed('careSchedules','old',{...old,endDay:today});await expect(saveTask('p',input,old,today)).rejects.toThrow('Task changed');expect(__all('careSchedules')).toHaveLength(1);});
it('moves compatible linked completion to the edited occurrence',async()=>{
 __seed('careSchedules','old',{...old,completedMemoryIds:{[today]:'m'}});__seed('memories','m',{petId,createdBy:userId,activityType:'Feed',careScheduleId:new DocumentReference('careSchedules','old'),occurredAt:Timestamp.fromDate(new Date(today+'T08:00:00'))});
 await saveTask('p',{...input,name:'New breakfast'},old,today,'single');const [id,data]=__all('careSchedules').find(([,s])=>s.name==='New breakfast')!;expect(data.completedMemoryIds).toEqual({[today]:'m'});expect(__get('memories','m')?.careScheduleId).toEqual(new DocumentReference('careSchedules',id));
});
it('keeps an incompatible memory without marking the edited task complete',async()=>{
 __seed('careSchedules','old',{...old,completedMemoryIds:{[today]:'m'}});__seed('memories','m',{petId,createdBy:userId,activityType:'Feed',careScheduleId:new DocumentReference('careSchedules','old'),occurredAt:Timestamp.fromDate(new Date(today+'T08:00:00'))});await saveTask('p',{...input,activityType:'Play'},old,today,'single');const [,data]=__all('careSchedules').find(([,s])=>s.activityType==='Play')!;expect(data.completedMemoryIds).toEqual({});expect(__get('memories','m')?.careScheduleId).toEqual(new DocumentReference('careSchedules','old'));
});
it('settles a completed week once and reverses a stale bonus',async()=>{
 const last=new Date();last.setDate(last.getDate()-7);const days=weekDays(last);__seed('careSchedules','s',{...input,petId,startDay:days[0],endDay:weekDays()[0],plannedAt:1});__seed('levels','1',{levelNum:1,nextLevelPoints:15});
 for(const [i,d] of days.slice(0,5).entries())__seed('memories',`m${i}`,{petId,createdBy:userId,activityType:'Feed',careScheduleId:new DocumentReference('careSchedules','s'),occurredAt:Timestamp.fromDate(new Date(d+'T08:00:00'))});
 await settleCare('p');expect(__get('pets','p')).toMatchObject({totalPoints:15,level:2,careBonusWeeks:{[days[0]]:5}});const version=dataVersionStore.get();await settleCare('p');expect(dataVersionStore.get()).toBe(version);
 __seed('memories','m0',{petId,createdBy:userId,activityType:'Play',occurredAt:Timestamp.fromDate(new Date(days[0]+'T08:00:00'))});await settleCare('p');expect(__get('pets','p')).toMatchObject({totalPoints:10,level:1,careBonusWeeks:{[days[0]]:0}});
});
it('ignores missing pets and leaves an empty ledger unchanged',async()=>{const version=dataVersionStore.get();await settleCare('missing');await settleCare('p');expect(dataVersionStore.get()).toBe(version);expect(__get('pets','p')?.totalPoints).toBe(10);});
