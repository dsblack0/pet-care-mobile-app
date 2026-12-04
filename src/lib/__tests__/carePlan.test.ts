import {describe,it,expect} from "@jest/globals";
import {careDays,weekDays,eligibleTasks,scheduled} from "@/lib/carePlan";
import type {CareSchedule,Memory} from "@/types/firestore";
const task={careScheduleId:"a",activityType:"Feed",recurrence:"daily",startDay:"2026-11-29",assignedTo:"u",plannedAt:1} as CareSchedule;
const memory=(day:string,uid="u")=>({careScheduleId:{id:"a"},activityType:"Feed",createdBy:{id:uid},occurredAt:{toDate:()=>new Date(day+"T12:00:00"),toMillis:()=>new Date(day+"T12:00:00").getTime()}} as unknown as Memory);
describe("care plan",()=>{
 it("starts Sunday and counts five nonconsecutive days with one task",()=>{const days=weekDays(new Date(2026,11,3));expect(days[0]).toBe("2026-11-29");expect(careDays([task],[0,1,3,4,6].map(i=>memory(days[i])),days).filter(d=>d.complete)).toHaveLength(5);});
 it("does not count empty days or other members",()=>{expect(careDays([],[],["2026-11-29"])[0].complete).toBe(false);expect(careDays([task],[memory("2026-11-29","other")],["2026-11-29"])[0].complete).toBe(false);});
 it("filters assigned and completed tasks",()=>{expect(eligibleTasks([task],[],"other","Feed",new Date(2026,10,29))).toHaveLength(0);expect(eligibleTasks([task],[memory("2026-11-29")],"u","Feed",new Date(2026,10,29))).toHaveLength(0);});
});

 describe('schedule boundaries and completion',()=>{
  it('uses an exclusive end date and respects the start date',()=>{
   const s={...task,endDay:'2026-12-03'};
   expect(scheduled(s,'2026-11-28')).toBe(false);
   expect(scheduled(s,'2026-11-29')).toBe(true);
   expect(scheduled(s,'2026-12-03')).toBe(false);
  });
  it('supports one-time and custom weekday tasks',()=>{
   expect(scheduled({...task,recurrence:'once'},'2026-11-30')).toBe(false);
   expect(scheduled({...task,recurrence:'once'},'2026-11-29')).toBe(true);
   expect(scheduled({...task,recurrence:'custom',weekdays:[1,3]},'2026-11-30')).toBe(true);
   expect(scheduled({...task,recurrence:'custom',weekdays:[1,3]},'2026-12-01')).toBe(false);
  });
  it('preserves weekly, monthly and yearly anchors after a split',()=>{
   const s={...task,startDay:'2026-12-01',recurrenceAnchor:'2026-11-29'};
   expect(scheduled({...s,recurrence:'weekly'},'2026-12-06')).toBe(true);
   expect(scheduled({...s,recurrence:'weekly'},'2026-12-01')).toBe(false);
   expect(scheduled({...s,recurrence:'monthly'},'2026-12-29')).toBe(true);
   expect(scheduled({...s,recurrence:'monthly'},'2026-12-01')).toBe(false);
   expect(scheduled({...s,recurrence:'yearly'},'2027-11-29')).toBe(true);
   expect(scheduled({...s,recurrence:'yearly'},'2027-12-29')).toBe(false);
  });
  it('allows anyone to complete an unassigned task regardless of scheduled time',()=>{
   const s={...task,assignedTo:null,scheduledTime:'23:59'};
   expect(eligibleTasks([s],[],'other','Feed',new Date(2026,10,29,1))).toHaveLength(1);
   expect(careDays([s],[memory('2026-11-29','other')],['2026-11-29'])[0].complete).toBe(true);
  });
  it('rejects memories occurring before planning and mismatched activities',()=>{
   const s={...task,plannedAt:new Date(2026,10,29,13).getTime()};
   expect(careDays([s],[memory('2026-11-29')],['2026-11-29'])[0].complete).toBe(false);
   expect(eligibleTasks([s],[],'u','Feed',new Date(2026,10,29,12))).toHaveLength(0);
   expect(careDays([task],[{...memory('2026-11-29'),activityType:'Walk'}],['2026-11-29'])[0].complete).toBe(false);
  });
  it('requires all tasks and does not count duplicate memories twice',()=>{
   const second={...task,careScheduleId:'b'};
   const m=memory('2026-11-29');
   expect(careDays([task,second],[m,m],['2026-11-29'])[0]).toMatchObject({done:1,complete:false});
  });
 });
