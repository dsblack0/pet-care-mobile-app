import { beforeEach, expect, it, jest } from '@jest/globals';
import { ensureWeeklyChallenges, regenerateFamilyChallenges } from '@/lib/weeklyChallenges';
import { fetchChallengePreferences } from '@/lib/challengePreferencesData';
import { __all, __get, __seed, DocumentReference } from '../../../test/fakeFirestore';
import { currentWeek } from '@/lib/format';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('@/lib/challengePreferencesData', () => ({ fetchChallengePreferences: jest.fn() }));
const preferences = jest.mocked(fetchChallengePreferences);

beforeEach(() => {
  preferences.mockReset();
  __seed('pets','p',{name:'Milo',species:'Dog'});
  __seed('users','u',{name:'Alex'});
  __seed('userPets','link',{petId:new DocumentReference('pets','p'),userId:new DocumentReference('users','u')});
  __seed('pets/p/settings','challenges',{plan:'plus',weeklyCount:2});
});

it('releases its lease when reading preferences fails before native generation', async () => {
  preferences.mockRejectedValueOnce(new Error('Preferences unavailable'));
  await expect(regenerateFamilyChallenges('p')).rejects.toThrow('Preferences unavailable');
  expect(__get('pets/p/challengeWeeks','current')).toMatchObject({status:'failed',leaseUntil:0});
  expect(__all('challenges')).toHaveLength(0);
});

it('falls back to presets after a transient Plus generation failure', async () => {
  preferences.mockRejectedValueOnce(new Error('Preferences unavailable'));
  preferences.mockResolvedValueOnce({saved:null} as Awaited<ReturnType<typeof fetchChallengePreferences>>);
  const warning = jest.spyOn(console,'warn').mockImplementation(() => {});
  try {
    await ensureWeeklyChallenges('p');
    expect(warning).toHaveBeenCalled();
    expect(__all('challenges')).toHaveLength(2);
    for (const [, challenge] of __all('challenges')) {
      expect(challenge.generatedBy).toBe('free-preset');
      expect(challenge.generationWeek).toBe(currentWeek());
    }
    expect(__get('pets/p/challengeWeeks','current')).toMatchObject({status:'complete',leaseUntil:0});
  } finally { warning.mockRestore(); }
});
