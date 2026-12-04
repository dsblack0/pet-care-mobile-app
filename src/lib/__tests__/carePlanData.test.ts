import {beforeEach,describe,it,expect,jest} from '@jest/globals';
import {careLedger,saveTask} from '@/lib/carePlanData';
import {dayKey,scheduled,weekDays} from '@/lib/carePlan';
import {__seed,__all,DocumentReference,Timestamp} from '../../../test/fakeFirestore';
import type {CareSchedule,Memory} from '@/types/firestore';
jest.mock('@/lib/auth',()=>({currentUserId:()=> 'alex'}));
const petId=new DocumentReference('pets','pet');
const userId=new DocumentReference('users','alex');
const task={careScheduleId:'a',petId,activityType:'Feed',name:'Breakfast',recurrence:'daily',startDay:'2026-11-29',assignedTo:'alex',scheduledTime:'23:00',plannedAt:1} as unknown as CareSchedule;
const days=weekDays(new Date(2026,10,29));
const memories=days.slice(0,5).map(d=>({careScheduleId:new DocumentReference('careSchedules','a'),activityType:'Feed',createdBy:userId,petId,occurredAt:Timestamp.fromDate(new Date(d+'T08:00:00'))} as unknown as Memory));
beforeEach(()=>{__seed('pets','pet',{totalPoints:10,level:1});__seed('userPets','member',{petId,userId});});
describe('weekly care ledger',()=>{
 it('waits until Sunday and awards only once',()=>{
  expect(careLedger([task],memories,{},new Date(2026,11,5,23,59)).delta).toBe(0);
  const result=careLedger([task],memories,{},new Date(2026,11,6));
  expect(result).toEqual({ledger:{'2026-11-29':5},delta:5});
  expect(careLedger([task],memories,result.ledger,new Date(2026,11,6)).delta).toBe(0);
 });
 it('reverses and restores the bonus when a memory is removed or restored',()=>{
  const now=new Date(2026,11,6);
  const reversed=careLedger([task],memories.slice(1),{'2026-11-29':5},now);
  expect(reversed).toEqual({ledger:{'2026-11-29':0},delta:-5});
  expect(careLedger([task],memories,reversed.ledger,now).delta).toBe(5);
 });
});
describe('schedule changes',()=>{
 const today=dayKey(new Date());
 const old={...task,startDay:today};
 const nextDay=new Date(today+'T12:00:00');nextDay.setDate(nextDay.getDate()+1);
 const tomorrow=dayKey(nextDay);
 const input={activityType:'Feed',name:'Updated',recurrence:'daily',startDay:today,assignedTo:'alex',scheduledTime:'23:59',weekdays:[],notes:''} as const;
 const rows=()=>__all('careSchedules').map(([id,data])=>({...data,careScheduleId:id} as unknown as CareSchedule));
 const names=(day:string)=>rows().filter(s=>scheduled(s,day)).map(s=>s.name);
 beforeEach(()=>{__seed('careSchedules','a',old);});
 it('edits only the selected occurrence and resumes the original routine',async()=>{
  await saveTask('pet',{...input,weekdays:[]},old,today,'single');
  expect(names(today)).toEqual(['Updated']);expect(names(tomorrow)).toEqual(['Breakfast']);
 });
 it('removes only the selected occurrence',async()=>{
  await saveTask('pet',null,old,today,'single');expect(names(today)).toEqual([]);expect(names(tomorrow)).toEqual(['Breakfast']);
 });
 it('removes remaining occurrences through Saturday and resumes Sunday',async()=>{
  await saveTask('pet',null,old,today,'week');
  const week=weekDays(new Date());expect(names(week[6])).toEqual([]);
  const sunday=new Date(week[6]+'T12:00:00');sunday.setDate(sunday.getDate()+1);expect(names(dayKey(sunday))).toEqual(['Breakfast']);
 });
 it('removes all future occurrences',async()=>{
  await saveTask('pet',null,old,today,'future');expect(names(today)).toEqual([]);expect(names(tomorrow)).toEqual([]);
 });
 it('rejects changes to previous dates',async()=>{
  await expect(saveTask('pet',null,old,'2000-01-01','future')).rejects.toThrow('Only today and future');expect(names(today)).toEqual(['Breakfast']);
 });
 it('rejects assignment to a nonmember',async()=>{
  await expect(saveTask('pet',{...input,weekdays:[],assignedTo:'outsider'},old,today,'single')).rejects.toThrow('assignment');
 });
});
