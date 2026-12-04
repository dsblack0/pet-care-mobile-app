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


function seedChallenge(id:string, overrides:Record<string,unknown>={}) {
  __seed('challenges',id,{petId:petRef,title:id,participants:[new DocumentReference('users',ALEX)],activityTypes:['Walk'],goalType:'unique_activities',goal:2,progress:0,pointReward:50,completionStatus:'in_progress',startDate:Timestamp.fromMillis(Date.now()-86400000),endDate:Timestamp.fromMillis(Date.now()+86400000),...overrides});
}
it('updates progress and awards a reward exactly once',async()=>{
 seedChallenge('goal'); await logActivity(input());
 expect(__all('challenges')[0][1]).toMatchObject({progress:1,completionStatus:'in_progress',completedAt:null});
 await logActivity(input()); const completed=__all('challenges')[0][1];
 expect(completed).toMatchObject({progress:2,completionStatus:'completed'});
 expect(completed.completedAt).not.toBeNull();
 await logActivity(input()); expect(__all('pets')[0][1].totalPoints).toBe(50);
 expect(__all('challenges')[0][1].completedAt).toEqual(completed.completedAt);
});
it('leaves unrelated and cancelled challenges unchanged',async()=>{
 seedChallenge('feed',{activityTypes:['Feed']}); seedChallenge('cancelled',{completionStatus:'cancelled'});
 await logActivity(input()); for(const [,c] of __all('challenges')) expect(c.progress).toBe(0);
 expect(__all('pets')[0][1].totalPoints).toBe(0);
});
it('does not award negative challenge rewards',async()=>{
 seedChallenge('negative',{goal:1,pointReward:-50}); await logActivity(input());
 expect(__all('pets')[0][1].totalPoints).toBe(0);
 expect(__all('challenges')[0][1].completionStatus).toBe('completed');
});
it('allows the same schedule on a different day',async()=>{
 __seed('careSchedules','daily',{petId:petRef,activityType:'Walk'});
 const first=await logActivity(input({occurredAt:new Date(2026,10,1,12)}));
 const second=await logActivity(input({occurredAt:new Date(2026,10,2,12)}));
 expect(first.careScheduleId?.id).toBe('daily'); expect(second.careScheduleId?.id).toBe('daily');
});
