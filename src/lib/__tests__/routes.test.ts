import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { distance, readyFix, parseFix, cleanWalk, ingestWalkFixes, readWalk, writeWalk, type Session } from '@/lib/walkSession';
import { bearing, guidance } from '@/lib/routeGuidance';
import { savedWalks, saveWalk, removeSavedWalk, validPoints, routeDateName, routeDisplayName } from '@/lib/savedWalks';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LocationObject } from 'expo-location';

jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-location', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  return { __esModule: true, default: {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => { data.set(key, value); },
    removeItem: async (key: string) => { data.delete(key); },
    clear: async () => { data.clear(); },
  }};
});
const p = (latitude: number, longitude = 0) => ({ latitude, longitude });
const route = { points: [p(0), p(.001)], distanceMeters: 111, durationSeconds: 60, startedAtMs: 1000 };
const session = (): Session => ({ ...route, points: [], distanceMeters: 0, owner: 'a', running: true, lastAt: 0, activeSince: 1000, lastAccuracy: 5, gap: true });
const loc = (latitude: number, timestamp: number, accuracy = 5): LocationObject => ({ timestamp, coords: { latitude, longitude: 0, accuracy, altitude: null, altitudeAccuracy: null, heading: null, speed: null } });
beforeEach(async () => { await AsyncStorage.clear(); });
describe('GPS recording', () => {
  it('calculates distance in meters symmetrically', () => { expect(distance(p(0), p(.001))).toBeCloseTo(111.195, 1); expect(distance(p(.001), p(0))).toBe(distance(p(0), p(.001))); });
  it.each([loc(91, 1000), loc(0, 1000, 0), loc(0, NaN), loc(NaN, 1000)])('rejects invalid fixes %#', fix => expect(parseFix(fix)).toBeNull());
  it('requires fresh consistent fixes before starting', () => { const a = parseFix(loc(0, 8000))!, b = parseFix(loc(.00001, 9000))!; expect(readyFix([a], 10000)).toBeUndefined(); expect(readyFix([a,b], 10000)).toEqual(b); expect(readyFix([a,b], 15000)).toBeUndefined(); expect(readyFix([a, {...b, point:p(.01)}], 10000)).toBeUndefined(); });
  it('rejects duplicate timestamps, poor accuracy and wrong owner', async () => { await writeWalk(session()); await ingestWalkFixes([loc(0,2000)], 'b'); expect((await readWalk())!.points).toHaveLength(0); await ingestWalkFixes([loc(0,2000),loc(.001,2000),loc(.001,3000,40)], 'a'); expect((await readWalk())!.points).toHaveLength(1); });
  it('does not bridge long signal gaps', async () => { await writeWalk(session()); await ingestWalkFixes([loc(0,2000),loc(.001,30000)]); const s=(await readWalk())!; expect(s.points[1].breakBefore).toBe(true); expect(s.distanceMeters).toBe(0); });
  it('removes isolated spikes and recomputes distance', () => { const s={...session(),points:[p(0),p(.001),p(.00001),{...p(.01),breakBefore:true},p(.011)]}; const result=cleanWalk(s); expect(result.points).toHaveLength(4); expect(result.distanceMeters).toBeCloseTo(distance(p(0),p(.00001))+distance(p(.01),p(.011)),5); });
});
describe('route guidance', () => {
  it('projects onto the middle of a route', () => { const g=guidance(route.points,p(.0005)); expect(g.offset).toBeCloseTo(0); expect(g.along/g.total).toBeCloseTo(.5); expect(g.remaining).toBeCloseTo(g.total/2); });
  it('reports a distant location as off route without advancing previous progress', () => { const g=guidance(route.points,p(.0005,.001),0); expect(g.offset).toBeGreaterThan(100); expect(g.along).toBe(0); });
  it('supports reverse direction', () => { expect(guidance([...route.points].reverse(),p(.001)).along).toBeCloseTo(0); expect(guidance([...route.points].reverse(),p(0)).remaining).toBeCloseTo(0); });
  it('does not match across breaks', () => { const g=guidance([p(0),{...p(.001),breakBefore:true}],p(.0005)); expect(g.offset).toBe(Infinity); expect(g.total).toBe(0); });
  it('identifies right and left turns', () => { expect(bearing(p(0),p(0,.001))).toBeCloseTo(90); expect(guidance([p(0),p(.001),p(.001,.001)],p(0)).instruction).toBe('Turn right'); expect(guidance([p(0),p(.001),p(.001,-.001)],p(0)).instruction).toBe('Turn left'); });
});
describe('saved routes', () => {
  it('filters invalid coordinates while preserving breaks', () => { const good={...p(0),breakBefore:true}; expect(validPoints([good,p(91),p(0,181),p(NaN)])).toEqual([good]); expect(validPoints(undefined)).toEqual([]); });
  it('isolates bookmarks by user and pet', async () => { await saveWalk('a','pet',{id:'1',name:'Campus',route}); expect(await savedWalks('a','pet')).toHaveLength(1); expect(await savedWalks('b','pet')).toEqual([]); expect(await savedWalks('a','other')).toEqual([]); });
  it('renames without duplicating and can remove a bookmark', async () => { await saveWalk('a','pet',{id:'1',name:'Old',route}); await saveWalk('a','pet',{id:'1',name:'New',route}); expect(await savedWalks('a','pet')).toEqual([{id:'1',name:'New',route}]); await removeSavedWalk('a','pet','1'); expect(await savedWalks('a','pet')).toEqual([]); });
  it('rejects routes with fewer than two valid points', async () => { await expect(saveWalk('a','pet',{id:'1',name:'Short',route:{...route,points:[p(0),p(91)]}})).rejects.toThrow('too few GPS points'); });
  it.each(['','  ','Walk · old','Past walk'])('uses recording date for legacy name %s', name => expect(routeDisplayName({id:'1',name,route})).toBe(routeDateName(route)));
  it('preserves custom names and distinguishes times', () => { expect(routeDisplayName({id:'1',name:' Campus ',route})).toBe('Campus'); expect(routeDateName({...route,startedAtMs:route.startedAtMs+3600000})).not.toBe(routeDateName(route)); });
});

it('reacquires a route when previous progress is too far away',()=>{
 const g=guidance([p(0),p(.001)],p(.0005),1000);expect(g.along).toBeCloseTo(g.total/2);expect(g.offset).toBeCloseTo(0);
});
it('handles empty routes and repeated coordinates',()=>{
 expect(guidance([],p(0))).toMatchObject({total:0,remaining:0,offset:Infinity,instruction:'No continuous route'});expect(guidance([p(0),p(0)],p(0))).toMatchObject({total:0,remaining:0,offset:0});
});
it('looks beyond closely spaced points to identify a turn',()=>{
 const g=guidance([p(0),p(.0002),p(.00021),p(.00021,.00001),p(.00021,.0003)],p(0));expect(g.instruction).toBe('Turn right');expect(g.turnDistance).toBeGreaterThan(0);
});
