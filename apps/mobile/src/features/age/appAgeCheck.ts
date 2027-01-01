import * as Application from 'expo-application';
import * as AgeRange from 'expo-age-range';
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

import { errorReports } from '@/lib/errorReports';

import type { AgeCheckDeps } from './ageCheck';
import { ageMemory } from './ageMemory';

const appVariant = Constants.expoConfig?.extra?.appVariant as string | undefined;

const skipped = appVariant === 'development' && process.env.EXPO_PUBLIC_AGE_CHECK === 'off';

const noAgeSignal: AgeCheckDeps['platform'] = { OS: 'none', Version: '' };

export const appAgeCheck: AgeCheckDeps = {
  platform: skipped ? noAgeSignal : Platform,
  signals: AgeRange,
  memory: ageMemory,
  report: errorReports.reportAgeCheckFailure,
};

export function openPlayStore() {
  const id = Application.applicationId ?? '';
  void Linking.openURL(`market://details?id=${id}`).catch(() =>
    Linking.openURL(`https://play.google.com/store/apps/details?id=${id}`),
  );
}
