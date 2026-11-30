import { DocumentReference, Timestamp, GeoPoint } from "firebase/firestore";

export type WalkPoint = { latitude: number; longitude: number; breakBefore?: boolean };
export type WalkRoute = { points: WalkPoint[]; distanceMeters: number; durationSeconds: number; startedAtMs: number };

export interface Memory {
  walkRoute?: WalkRoute | null;
  memoryId: string;
  petId: DocumentReference;
  createdBy: DocumentReference;
  createdAt: Timestamp;
  occurredAt: Timestamp;
  photoPath: string | null;
  description: string;
  location: GeoPoint | null;
  activityType: string;
  customActivityName?: string;
  locationLabel?: string;
  participants: DocumentReference[];
  careScheduleId: DocumentReference | null;
  durationMinutes: number | null;
  basePoints: number;
  bonusPoints: number;
}

export type NewMemory = Omit<Memory, "memoryId">;

export const createMemory = (
  petId: DocumentReference,
  createdBy: DocumentReference,
  occurredAt: Timestamp,
  description: string,
  activityType: string,
  participants: DocumentReference[],
  photoPath: string | null = null,
  location: GeoPoint | null = null,
  careScheduleId: DocumentReference | null = null,
  durationMinutes: number | null = null,
  basePoints: number = 0,
  bonusPoints: number = 0,
): NewMemory => {
  return {
    petId,
    createdBy,
    createdAt: Timestamp.now(),
    occurredAt,
    photoPath,
    description,
    location,
    activityType,
    participants,
    careScheduleId,
    durationMinutes,
    basePoints,
    bonusPoints,
  };
};
