import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fetchPointsTable, fetchFamily, logActivity, type LogActivityInput } from '@/lib/logData';
import { uploadImage } from '@/lib/storage';
import { dataVersionStore } from '@/lib/store';
import {
  __all,
  __seed,
  DocumentReference,
  GeoPoint,
  Timestamp,
} from '../../../test/fakeFirestore';

// Image uploads go to Cloudinary; the tests only check the returned URL is saved.
jest.mock('@/lib/storage', () => ({
  uploadImage: jest.fn(async () => 'https://images.example/memory.jpg'),
}));

jest.mock('@/lib/auth', () => ({ currentUserId: () => 'alex' }));

const PET = 'pet1';
const ALEX = 'alex';
const petRef = new DocumentReference('pets', PET);

function input(overrides: Partial<LogActivityInput> = {}): LogActivityInput {
  return {
    petId: PET,
    createdBy: ALEX,
    activityType: 'Walk',
    occurredAt: new Date(),
    participants: [ALEX],
    basePoints: 20,
    bonusPoints: 0,
    ...overrides,
  };
}

const savedMemories = () => __all('memories').map(([, data]) => data);

// logActivity adds the log's points to the pet in the same transaction, so the pet must exist.
beforeEach(() => {
  __seed('pets', PET, { name: 'Milo', species: 'Dog', totalPoints: 0, level: 1 });
  for (const uid of [ALEX, 'b', 'c']) {
    __seed('userPets', `member_${uid}`, { petId: petRef, userId: new DocumentReference('users', uid) });
  }
});


it('loads family members for the selected pet',async()=>{__seed('users',ALEX,{name:'Alex'});expect((await fetchFamily(PET)).map(u=>u.userId)).toEqual([ALEX]);});
it('rejects a deleted pet without saving a memory',async()=>{__seed('userPets','missing_member',{petId:new DocumentReference('pets','missing'),userId:new DocumentReference('users',ALEX)});await expect(logActivity(input({petId:'missing'}))).rejects.toThrow('Pet no longer exists');expect(savedMemories()).toEqual([]);});
it('does not save a memory after upload failure',async()=>{jest.mocked(uploadImage).mockRejectedValueOnce(new Error('upload failed'));await expect(logActivity(input({localPhotoUri:'file:///failed.jpg'}))).rejects.toThrow('upload failed');expect(savedMemories()).toEqual([]);});
it('persists route only for walking activities',async()=>{const walkRoute={points:[{latitude:0,longitude:0},{latitude:0,longitude:.001}],distanceMeters:111,durationSeconds:60,startedAtMs:1000};await logActivity(input({walkRoute}));await logActivity(input({activityType:'Other',walkRoute,customActivityName:'Puzzle'}));expect(savedMemories()[0].walkRoute).toEqual(walkRoute);expect(savedMemories()[1].walkRoute).toBeUndefined();expect(savedMemories()[1].customActivityName).toBe('Puzzle');});
it('awards the together bonus only once for multiple participants',async()=>{const m=await logActivity(input({participants:[ALEX,'b','c'],basePoints:999,bonusPoints:999}));expect(m.basePoints).toBe(0);expect(m.bonusPoints).toBe(5);});

it('rejects a forged author or nonmember participant',async()=>{
 await expect(logActivity(input({createdBy:'b'}))).rejects.toThrow('Only current family members');
 await expect(logActivity(input({participants:[ALEX,'outsider']}))).rejects.toThrow('Only current family members');
 expect(savedMemories()).toEqual([]);
});
it('links an explicit planned task once and rejects a second completion',async()=>{
 const date=new Date(2026,10,29,12);
 __seed('careSchedules','planned',{petId:petRef,activityType:'Walk',startDay:'2026-11-29',recurrence:'daily',assignedTo:ALEX,plannedAt:1,scheduledTime:'23:59'});
 const first=await logActivity(input({occurredAt:date,careTaskId:'planned'}));
 expect(first.careScheduleId?.id).toBe('planned');
 await expect(logActivity(input({occurredAt:date,careTaskId:'planned'}))).rejects.toThrow('no longer available');
 expect(savedMemories()).toHaveLength(1);
});
it('rejects an explicitly selected task assigned to someone else',async()=>{
 __seed('careSchedules','planned',{petId:petRef,activityType:'Walk',startDay:'2026-11-29',recurrence:'daily',assignedTo:'b',plannedAt:1});
 await expect(logActivity(input({occurredAt:new Date(2026,10,29,12),careTaskId:'planned'}))).rejects.toThrow('no longer available');
 expect(savedMemories()).toEqual([]);
});
