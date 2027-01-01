import type * as AgeRange from 'expo-age-range';
import type { AgeRangeResponse } from 'expo-age-range';

import type { AgeCheckFailure } from '@/lib/errorReportsCore';

export type AgeVerdict = 'allowed' | 'under-age' | 'age-needed' | 'verification-required';

export type AgeSignals = Pick<
  typeof AgeRange,
  'isEligibleForAgeFeaturesAsync' | 'requestAgeSignalsAccessAsync' | 'requestAgeRangeAsync'
>;

export interface AgeMemory {
  isAllowed(): Promise<boolean>;
  rememberAllowed(): Promise<void>;
}

export interface AgeCheckDeps {
  platform: { OS: string; Version: string | number };
  signals: AgeSignals;
  memory: AgeMemory;
  report: (failure: AgeCheckFailure) => void;
}

const MINIMUM_AGE = 16;
const FIRST_IOS_WITH_AGE_RANGE = 26;
const DECLINED = 'ERR_AGE_RANGE_USER_DECLINED';
const NO_RANGE = 'no_range';
const UNKNOWN = 'unknown';
const CODE_SHAPE = /^[\w-]{1,64}$/;

export async function checkAge(deps: AgeCheckDeps): Promise<AgeVerdict> {
  if (await deps.memory.isAllowed().catch(() => false)) return 'allowed';
  if (deps.platform.OS === 'ios') return checkOnIos(deps);
  if (deps.platform.OS === 'android') return checkOnAndroid(deps);
  return 'allowed';
}

async function checkOnIos(deps: AgeCheckDeps): Promise<AgeVerdict> {
  if (Number.parseInt(String(deps.platform.Version), 10) < FIRST_IOS_WITH_AGE_RANGE) {
    return 'allowed';
  }
  let covered: boolean | null;
  try {
    covered = await deps.signals.isEligibleForAgeFeaturesAsync();
  } catch (error) {
    return failed(deps, 'eligibility', error);
  }
  return covered === true ? checkRange(deps) : 'allowed';
}

async function checkOnAndroid(deps: AgeCheckDeps): Promise<AgeVerdict> {
  let status: AgeRange.AgeSignalsStatus | null;
  try {
    status = await deps.signals.requestAgeSignalsAccessAsync();
  } catch (error) {
    return failed(deps, 'access', error);
  }
  switch (status) {
    case 'SHARED':
      return checkRange(deps);
    case 'NOT_SHARED':
      return allowedFromNowOn(deps);
    case 'VERIFICATION_REQUIRED':
      return 'verification-required';
    case null:
      return 'allowed';
  }
}

async function checkRange(deps: AgeCheckDeps): Promise<AgeVerdict> {
  let range: AgeRangeResponse;
  try {
    range = await deps.signals.requestAgeRangeAsync({ threshold1: MINIMUM_AGE });
  } catch (error) {
    if (codeOf(error) === DECLINED) return 'age-needed';
    return failed(deps, 'range', error);
  }
  if (range.lowerBound !== null && range.lowerBound >= MINIMUM_AGE) return allowedFromNowOn(deps);
  if (range.upperBound !== null && range.upperBound < MINIMUM_AGE) return 'under-age';
  deps.report({ step: 'range', code: NO_RANGE });
  return 'allowed';
}

async function allowedFromNowOn(deps: AgeCheckDeps): Promise<AgeVerdict> {
  await deps.memory.rememberAllowed().catch(() => {});
  return 'allowed';
}

function failed(deps: AgeCheckDeps, step: AgeCheckFailure['step'], error: unknown): AgeVerdict {
  deps.report({ step, code: codeOf(error) });
  return 'allowed';
}

function codeOf(error: unknown): string {
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  return typeof code === 'string' && CODE_SHAPE.test(code) ? code : UNKNOWN;
}
