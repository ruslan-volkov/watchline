import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { appEnvFromVariant } from './analyticsCore';
import { postHogErrorReports } from './errorReportsClient';
import { createErrorReports } from './errorReportsCore';

export const apiKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
export const host = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com';

const appVariant = Constants.expoConfig?.extra?.appVariant as string | undefined;

export const appEnv = appEnvFromVariant(appVariant, __DEV__);

export const errorReports = createErrorReports({
  start: postHogErrorReports({ apiKey, host, storage: AsyncStorage }),
  appEnv,
  release: Constants.expoConfig?.version ?? 'unknown',
});

export const errorReportClient = errorReports.client;
