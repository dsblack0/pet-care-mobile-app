import AsyncStorage from "@react-native-async-storage/async-storage";

const key = (petId: string) => `petcare.seenLevel.${petId}`;

/**
 * True if the pet's level is higher than the last level seen on this phone.
 * Saves the current level either way, so a level-up is reported only once.
 */
export async function checkLevelUp(petId: string, level: number) {
  const seen = Number(await AsyncStorage.getItem(key(petId)));
  await AsyncStorage.setItem(key(petId), String(level));
  return seen > 0 && level > seen;
}
