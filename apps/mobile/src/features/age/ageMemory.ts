import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AgeMemory } from './ageCheck';

const AGE_CHECK_KEY = 'watchline-age-check';
const ALLOWED = 'allowed';

export const ageMemory: AgeMemory = {
  isAllowed: async () => (await AsyncStorage.getItem(AGE_CHECK_KEY)) === ALLOWED,
  rememberAllowed: () => AsyncStorage.setItem(AGE_CHECK_KEY, ALLOWED),
};
