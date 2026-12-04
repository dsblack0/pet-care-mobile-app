import {describe,it,expect} from "@jest/globals";
import {careDays,weekDays,eligibleTasks} from "@/lib/carePlan";
import type {CareSchedule,Memory} from "@/types/firestore";
const task={careScheduleId:"a",activityType:"Feed",recurrence:"daily",startDay:"2026-11-29",assignedTo:"u",plannedAt:1} as CareSchedule;
const memory=(day:string,uid="u")=>({careScheduleId:{id:"a"},activityType:"Feed",createdBy:{id:uid},occurredAt:{toDate:()=>new Date(day+"T12:00:00"),toMillis:()=>new Date(day+"T12:00:00").getTime()}} as unknown as Memory);
describe("care plan",()=>{
 it("starts Sunday and counts five nonconsecutive days with one task",()=>{const days=weekDays(new Date(2026,11,3));expect(days[0]).toBe("2026-11-29");expect(careDays([task],[0,1,3,4,6].map(i=>memory(days[i])),days).filter(d=>d.complete)).toHaveLength(5);});
 it("does not count empty days or other members",()=>{expect(careDays([],[],["2026-11-29"])[0].complete).toBe(false);expect(careDays([task],[memory("2026-11-29","other")],["2026-11-29"])[0].complete).toBe(false);});
 it("filters assigned and completed tasks",()=>{expect(eligibleTasks([task],[],"other","Feed",new Date(2026,10,29))).toHaveLength(0);expect(eligibleTasks([task],[memory("2026-11-29")],"u","Feed",new Date(2026,10,29))).toHaveLength(0);});
});
