import type { CareSchedule, Memory } from "@/types/firestore";
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export const dayDate = (key: string) => new Date(key+"T12:00:00");
export function weekDays(date = new Date()) {
  const start = new Date(date); start.setDate(start.getDate()-start.getDay());
  return Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return dayKey(d);});
}
export function scheduled(s: CareSchedule, day: string) {
  if (s.startDay && day<s.startDay || s.endDay && day>=s.endDay) return false;
  if (!s.startDay) return true; // legacy schedules
  const d=dayDate(day), start=dayDate(s.recurrenceAnchor??s.startDay);
  switch(s.recurrence) {
    case "once": return day===s.startDay;
    case "custom": return !!s.weekdays?.includes(d.getDay());
    case "weekly": return d.getDay()===start.getDay();
    case "monthly": return d.getDate()===start.getDate();
    case "yearly": return d.getDate()===start.getDate()&&d.getMonth()===start.getMonth();
    default:return true;
  }
}
export function matches(s: CareSchedule,m: Memory,day: string) {
  return m.careScheduleId?.id===s.careScheduleId && m.activityType===s.activityType &&
    dayKey(m.occurredAt.toDate())===day && (!s.assignedTo || s.assignedTo===m.createdBy.id) &&
    (!s.plannedAt || m.occurredAt.toMillis()>=s.plannedAt);
}
export function careDays(schedules: CareSchedule[], memories: Memory[], days: string[]) {
  return days.map(day=>{
    const tasks=schedules.filter(s=>scheduled(s,day));
    const done=tasks.filter(s=>memories.some(m=>matches(s,m,day))).length;
    return {day,tasks,done,complete:tasks.length>0&&done===tasks.length};
  });
}
export function eligibleTasks(schedules: CareSchedule[], memories: Memory[], uid:string, activity:string, date:Date) {
  const day=dayKey(date);
  return schedules.filter(s=>scheduled(s,day)&&s.activityType===activity&&(!s.assignedTo||s.assignedTo===uid)&&(!s.plannedAt||date.getTime()>=s.plannedAt)&&!memories.some(m=>matches(s,m,day)));
}
