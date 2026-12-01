import { beforeEach, expect, it, jest } from '@jest/globals';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { getCurrentPlace, LocationPermissionError, readableLocationLabel, reverseGeocodePlace, resolveLocationForSave } from '@/lib/location';
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-location', () => ({ Accuracy: { Balanced: 3 }, requestForegroundPermissionsAsync: jest.fn(), getForegroundPermissionsAsync: jest.fn(), getCurrentPositionAsync: jest.fn(), reverseGeocodeAsync: jest.fn() }));
const request = Location.requestForegroundPermissionsAsync as jest.Mock;
const permission = Location.getForegroundPermissionsAsync as jest.Mock;
const position = Location.getCurrentPositionAsync as jest.Mock;
const geocode = Location.reverseGeocodeAsync as jest.Mock;
const coords = { latitude: 40.44, longitude: -79.95 };
beforeEach(() => {
  jest.resetAllMocks();
  (Platform as { OS: string }).OS = 'android';
  request.mockImplementation(async () => ({ status: 'granted' }));
  permission.mockImplementation(async () => ({ status: 'granted' }));
  position.mockImplementation(async () => ({ coords }));
  geocode.mockImplementation(async () => [{ streetNumber: '10', street: 'Main St', district: 'Oakland', city: 'Pittsburgh', region: 'PA' }]);
});
it.each([null, undefined, '', '  ', 'Saved location', 'Location unavailable', 'GPS: 40.44, -79.95'])('rejects unreadable label %s', label => expect(readableLocationLabel(label)).toBeNull());
it('trims readable labels', () => expect(readableLocationLabel('  Oakland  ')).toBe('Oakland'));
it('gets coordinates and readable address', async () => expect(await getCurrentPlace()).toEqual({ ...coords, label: '10 Main St, Oakland, Pittsburgh, PA' }));
it('rejects denied foreground permission', async () => {
  request.mockImplementation(async () => ({ status: 'denied' }));
  await expect(getCurrentPlace()).rejects.toBeInstanceOf(LocationPermissionError);
  expect(position).not.toHaveBeenCalled();
});
it('uses a placeholder when no address is available', async () => {
  geocode.mockImplementation(async () => []);
  expect((await getCurrentPlace()).label).toBe('Location unavailable');
});
it('does not geocode on web', async () => {
  (Platform as { OS: string }).OS = 'web';
  expect(await reverseGeocodePlace(coords)).toBeNull();
  expect(geocode).not.toHaveBeenCalled();
});
it('requests missing Android permission and stops if denied', async () => {
  permission.mockImplementation(async () => ({ status: 'denied' }));
  request.mockImplementation(async () => ({ status: 'denied' }));
  expect(await reverseGeocodePlace(coords)).toBeNull();
  expect(geocode).not.toHaveBeenCalled();
});
it('continues after Android permission is granted', async () => {
  permission.mockImplementation(async () => ({ status: 'denied' }));
  expect(await reverseGeocodePlace(coords)).toContain('Main St');
  expect(request).toHaveBeenCalled();
});
it('deduplicates address parts on iOS', async () => {
  (Platform as { OS: string }).OS = 'ios';
  geocode.mockImplementation(async () => [{ name: 'Park', city: 'Pittsburgh', region: 'PA' }]);
  expect(await reverseGeocodePlace(coords)).toBe('Park, Pittsburgh, PA');
  expect(permission).not.toHaveBeenCalled();
});
it('preserves saved label when geocoding fails', async () => {
  geocode.mockImplementation(async () => { throw new Error('offline'); });
  expect(await resolveLocationForSave({ ...coords, label: 'Park' })).toBe('Park');
  expect(await resolveLocationForSave({ ...coords, label: 'Saved location' })).toBeNull();
});
it('prefers fresh address and handles missing location', async () => {
  expect(await resolveLocationForSave({ ...coords, label: 'Old' })).toContain('Main St');
  expect(await resolveLocationForSave(null)).toBeNull();
});
