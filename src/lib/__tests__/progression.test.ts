import { describe, expect, it } from '@jest/globals';
import { countsToward, progressFromMemories } from '@/lib/challengeProgress';
import { challengeChanges, levelForTotal } from '@/lib/challengeAccounting';
import { canCreateCollage, isCollageReward } from '@/lib/collageReward';
import { memoryActivityName } from '@/lib/memoryActivityName';
import type { Challenge, Memory, Level } from '@/types/firestore';
import { __seed, Timestamp, DocumentReference } from '../../../test/fakeFirestore';
const stamp=(day:number,hour=12)=>Timestamp.fromDate(new Date(2026,10,day,hour));
const ref=(id:string)=>new DocumentReference('users',id);
const challenge=(overrides:Partial<Challenge>={}):Challenge=>({startDate:stamp(1),createdAt:stamp(2),endDate:stamp(7),participants:[ref('a'),ref('b')],activityTypes:['Walk'],goalType:'count',goal:2,pointReward:50,completionStatus:'active',...overrides} as unknown as Challenge);
const memory=(overrides:Partial<Memory>={}):Memory=>({occurredAt:stamp(3),activityType:'Walk',participants:[ref('a')],durationMinutes:10,...overrides} as unknown as Memory);
describe('challenge matching and accounting',()=>{
 it('checks creation time, end time, activity and participant',()=>{const c=challenge(); expect(countsToward(c,memory())).toBe(true); for(const m of [memory({occurredAt:stamp(1)}),memory({occurredAt:stamp(8)}),memory({activityType:'Feed'}),memory({participants:[ref('c')]})]) expect(countsToward(c,m)).toBe(false);});
 it('includes exact time boundaries',()=>{const c=challenge(); expect(countsToward(c,memory({occurredAt:c.createdAt}))).toBe(true); expect(countsToward(c,memory({occurredAt:c.endDate}))).toBe(true);});
 it('counts local days rather than logs',()=>expect(progressFromMemories(challenge({goalType:'daily'}),[memory(),memory({occurredAt:stamp(3,18)}),memory({occurredAt:stamp(4)})]).progress).toBe(2));
 it('sums nonnegative durations',()=>expect(progressFromMemories(challenge({goalType:'minutes'}),[memory(),memory({durationMinutes:-5}),memory({durationMinutes:null})]).progress).toBe(10));
 it('counts unique eligible participants',()=>expect(progressFromMemories(challenge({goalType:'unique_participants'}),[memory(),memory({participants:[ref('a'),ref('b'),ref('c')]})]).progress).toBe(2));
 it('requires two eligible participants for shared activity',()=>expect(progressFromMemories(challenge({goalType:'shared_activities'}),[memory(),memory({participants:[ref('a'),ref('c')]}),memory({participants:[ref('a'),ref('b')]})]).progress).toBe(1));
 it('awards, reverses and restores reward only on transitions',()=>{const logs=[memory(),memory()]; const c=challenge(); const completed=challenge({completionStatus:'completed'}); expect(challengeChanges([c],logs)[0].pointDelta).toBe(50); expect(challengeChanges([completed],logs)[0].pointDelta).toBe(0); expect(challengeChanges([completed],[memory()])[0].pointDelta).toBe(-50); expect(challengeChanges([c],logs)[0].pointDelta).toBe(50);});
 it('does not reopen cancelled or expired challenges',()=>expect(challengeChanges([challenge({completionStatus:'cancelled'}),challenge({completionStatus:'expired'})],[memory(),memory()])).toEqual([]));
 it('calculates level at thresholds and after point deduction',()=>{const levels=[{levelNum:2,nextLevelPoints:200},{levelNum:1,nextLevelPoints:100}] as Level[]; expect(levelForTotal(levels,200)).toBe(3); expect(levelForTotal(levels,100)).toBe(2); expect(levelForTotal(levels,99)).toBe(1);});
});
describe('collage reward',()=>{
 it('matches the configured reward name case-insensitively',()=>{expect(isCollageReward({name:' Collage COUTURE '})).toBe(true); expect(isCollageReward({name:'Other'})).toBe(false);});
 it('locks, unlocks and relocks using live threshold and pet points',async()=>{__seed('pets','p',{totalPoints:99}); __seed('rewards','r',{name:'Collage Couture',pointRequirement:100}); expect(await canCreateCollage('p')).toBe(false); __seed('pets','p',{totalPoints:100}); expect(await canCreateCollage('p')).toBe(true); __seed('rewards','r',{name:'Collage Couture',pointRequirement:150}); expect(await canCreateCollage('p')).toBe(false); __seed('pets','p',{totalPoints:150}); expect(await canCreateCollage('p')).toBe(true); __seed('pets','p',{totalPoints:149}); expect(await canCreateCollage('p')).toBe(false);});
 it('denies missing pet or missing reward',async()=>{expect(await canCreateCollage('missing')).toBe(false); __seed('pets','p',{totalPoints:1000}); expect(await canCreateCollage('p')).toBe(false);});
});
it('custom Other names are display-only',()=>{expect(memoryActivityName(memory({activityType:'Other',customActivityName:' Picnic '}))).toBe('Picnic'); expect(memoryActivityName(memory({activityType:'Walk',customActivityName:'Picnic'}))).toBe('Walked'); expect(countsToward(challenge(),memory({activityType:'Other',customActivityName:'Walk'}))).toBe(false);});
