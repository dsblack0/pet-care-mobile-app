import { DocumentReference } from "firebase/firestore";

export interface CareSchedule {
  careScheduleId: string;
  petId: DocumentReference;
  activityType: string;
  scheduledTime: string | null;
  recurrence: "daily" | "weekly" | "monthly" | "yearly" | "once" | "custom";
  name?: string;
  assignedTo?: string | null;
  startDay?: string;
  endDay?: string;
  recurrenceAnchor?: string;
  weekdays?: number[];
  notes?: string;
  plannedAt?: number;
}

export type NewCareSchedule = Omit<CareSchedule, "careScheduleId">;

export const createCareSchedule = (
  petId: DocumentReference,
  activityType: string,
  scheduledTime: string | null = null,
  recurrence: "daily" | "weekly" | "monthly" | "yearly" = "daily",
): NewCareSchedule => {
  return {
    petId,
    activityType,
    scheduledTime,
    recurrence,
  };
};
