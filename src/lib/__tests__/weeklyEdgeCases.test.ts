import { beforeEach, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';
import { ensureWeeklyChallenges, regenerateFamilyChallenges } from '@/lib/weeklyChallenges';
import { currentWeek } from '@/lib/format';
import { __all, __get, __seed, DocumentReference, Timestamp } from '../../../test/fakeFirestore';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
const pet = new DocumentReference('pets', 'p');
const user = new DocumentReference('users', 'u');
beforeEach(() => {
  (Platform as { OS: string }).OS = 'ios';
  __seed('pets', 'p', { name: 'Milo', species: 'Dog' });
  __seed('users', 'u', { name: 'Alex' });
  __seed('userPets', 'link', { petId: pet, userId: user });
  __seed('pets/p/settings', 'challenges', { plan: 'plus', weeklyCount: 2 });
});
function seedChallenge(id: string, fields: Record<string, unknown>) {
  __seed('challenges', id, {
    petId: pet, title: id, participants: [user], progress: 0, goal: 3,
    goalType: 'daily', activityTypes: ['Feed'], generatedBy: 'free-preset',
    completionStatus: 'in_progress',
    startDate: Timestamp.fromDate(new Date(Date.now() - 86400000)),
    endDate: Timestamp.fromDate(new Date(Date.now() + 86400000)),
    ...fields,
  });
}
it('does not fall back to presets while an automatic Plus generation is busy', async () => {
  __seed('pets/p/challengeWeeks', 'current', { status: 'generating', leaseUntil: Date.now() + 60000, nonce: 'other-device' });
  await ensureWeeklyChallenges('p');
  expect(__all('challenges')).toHaveLength(0);
  expect(__get('pets/p/challengeWeeks', 'current')).toMatchObject({ status: 'generating', nonce: 'other-device' });
});
it('allows replacement when the only current-week suggestions are cancelled or manual', async () => {
  (Platform as { OS: string }).OS = 'android';
  seedChallenge('cancelled', { generationWeek: currentWeek(), completionStatus: 'cancelled' });
  seedChallenge('manual', { generationWeek: currentWeek(), generatedBy: 'manual' });
  await ensureWeeklyChallenges('p');
  expect(__all('challenges')).toHaveLength(4);
  expect(__get('challenges', 'manual')?.completionStatus).toBe('in_progress');
  expect(__get('challenges', 'cancelled')?.completionStatus).toBe('cancelled');
});
it('recovers with presets when Plus generation is unavailable after preparing history and preferences', async () => {
  __seed('challengePreferences', 'pref', { petId: pet, activityTypes: ['Feed'], userIds: [user], participantsByActivity: { Feed: ['u', 'outsider'] } });
  seedChallenge('started', { progress: 1 });
  seedChallenge('untouched', {});
  seedChallenge('completed', { completionStatus: 'completed', progress: 3 });
  seedChallenge('historical', { completionStatus: 'cancelled', activityTypes: ['Other'], goalType: 'legacy', cancelReason: 'Changed plan' });
  const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    await ensureWeeklyChallenges('p');
    expect(warning).toHaveBeenCalled();
    expect(__get('pets/p/challengeWeeks', 'current')).toMatchObject({ status: 'complete', leaseUntil: 0 });
    expect(__get('challenges', 'completed')?.completionStatus).toBe('completed');
    expect(__get('challenges', 'historical')?.completionStatus).toBe('cancelled');
    const generated = __all('challenges').filter(([id]) => !['started', 'untouched', 'completed', 'historical'].includes(id));
    expect(generated).toHaveLength(2);
    for (const [, c] of generated) {
      expect(c.generatedBy).toBe('free-preset');
      expect(c.activityTypes).toEqual(['Feed']);
      expect(c.participants).toEqual([user]);
    }
  } finally { warning.mockRestore(); }
});
it('releases an expired Plus lease when generation cannot load the native engine', async () => {
  __seed('pets/p/challengeWeeks', 'current', { status: 'generating', leaseUntil: Date.now() - 1000, nonce: 'stale' });
  await expect(regenerateFamilyChallenges('p')).rejects.toThrow();
  expect(__get('pets/p/challengeWeeks', 'current')).toMatchObject({ status: 'failed', leaseUntil: 0 });
  expect(__all('challenges')).toHaveLength(0);
});
