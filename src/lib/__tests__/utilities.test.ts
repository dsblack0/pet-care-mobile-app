import { describe, expect, it, jest } from '@jest/globals';
import * as f from '@/lib/format';
import { activitiesFor, presetTemplates, speciesKey } from '@/constants/species';
import { createStore, dataVersionStore } from '@/lib/store';
import { getChallengeSettings, setChallengeSettings, defaultSettings } from '@/lib/challengePlans';
import { __seed } from '../../../test/fakeFirestore';

describe('calendar and labels', () => {
  const now = new Date(2026, 10, 30, 12);
  it('formats local times and dates', () => {
    expect(f.formatTime(now)).toBe('12:00 PM');
    expect(f.formatScheduledTime('18:05')).toBe('6:05 PM');
    expect(f.formatShortDate(now)).toBe('Mon, Nov 30');
    expect(f.localDayKey(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
  it('distinguishes relative days', () => {
    expect(f.formatRelativeDay(now, now)).toBe('12:00 PM');
    expect(f.formatRelativeDay(new Date(2026, 10, 29), now)).toBe('Yesterday');
    expect(f.formatRelativeDay(new Date(2026, 10, 27), now)).toBe('Fri');
    expect(f.formatRelativeDay(new Date(2026, 10, 1), now)).toBe('Nov 1');
    expect(f.isSameDay(now, new Date(2026, 10, 30))).toBe(true);
    expect(f.isSameDay(now, new Date(2026, 10, 29))).toBe(false);
    expect(f.daysLeft(new Date(2026, 11, 2), now)).toBe(2);
    expect(f.daysLeft(new Date(2026, 10, 1), now)).toBe(0);
  });
  it('uses Sunday through Saturday even across months', () => {
    expect(f.currentWeek(now)).toBe('2026-11-29');
    expect(f.weekStart('2026-11-29')).toEqual(new Date(2026, 10, 29));
    expect(f.weekEnd('2026-11-29')).toEqual(new Date(2026, 11, 5, 23, 59, 59, 999));
  });
  it('formats known and custom activities', () => {
    expect(['Feed','Walk','Play','Train','Groom','Other'].map(f.activityLabel)).toEqual(['Fed','Walked','Played','Trained','Groomed','Other']);
    expect(f.initial('  milo')).toBe('M');
    expect(f.initial(' ')).toBe('');
  });
});
describe('species', () => {
  it.each([[' Dog ','dog'],['CAT','cat'],['Rabbit','rabbit'],['Bunny','rabbit'],['Bird','other'],[null,'other']])('normalizes %s', (input, key) => {
    expect(speciesKey(input)).toBe(key);
  });
  it.each(['Dog','Cat','Rabbit','Other'])('provides eligible presets for %s', species => {
    const activities = activitiesFor(species);
    expect(activities.includes('Walk')).toBe(species === 'Dog');
    for (const preset of presetTemplates(species,'Milo')) {
      expect(activities).toContain(preset.activity);
      expect(preset.title).toContain('Milo');
      expect(preset.goal).toBeGreaterThan(0);
    }
  });
});
describe('settings and shared state', () => {
  it('defaults missing settings', async () => expect(await getChallengeSettings('p')).toEqual(defaultSettings));
  it('normalizes settings and clamps count', async () => {
    __seed('pets/p/settings','challenges',{plan:'plus',weeklyCount:99,restrictions:['rest',42],verifiedMedicationPlan:true});
    expect(await getChallengeSettings('p')).toEqual({plan:'plus',weeklyCount:7,restrictions:['rest'],verifiedMedicationPlan:true});
    __seed('pets/p/settings','challenges',{plan:'unknown',weeklyCount:-4});
    expect(await getChallengeSettings('p')).toEqual({...defaultSettings,weeklyCount:1});
  });
  it('writes settings and notifies subscribers', async () => {
    const version = dataVersionStore.get();
    await setChallengeSettings('p',{plan:'plus',weeklyCount:5});
    expect(await getChallengeSettings('p')).toMatchObject({plan:'plus',weeklyCount:5});
    expect(dataVersionStore.get()).toBe(version+1);
  });
  it('keeps independent store values and supports updates', () => {
    const first = createStore(0);
    const second = createStore(10);
    expect(first.get()).toBe(0);
    first.set(2);
    expect(first.get()).toBe(2);
    expect(second.get()).toBe(10);
  });
});
