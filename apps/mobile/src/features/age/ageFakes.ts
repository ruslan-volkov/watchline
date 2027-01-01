import type { AgeRangeResponse, AgeSignalsStatus } from 'expo-age-range';

import type { AgeMemory, AgeSignals } from './ageCheck';

type Answer<T> = T | Error;

const answer = <T>(value: Answer<T>) =>
  jest.fn(() => (value instanceof Error ? Promise.reject(value) : Promise.resolve(value)));

export function nativeError(code: string) {
  return Object.assign(new Error(`The age request failed (${code})`), { code });
}

export function fakeAgeSignals({
  eligible = null,
  access = null,
  range = { lowerBound: null, upperBound: null },
}: {
  eligible?: Answer<boolean | null>;
  access?: Answer<AgeSignalsStatus | null>;
  range?: Answer<AgeRangeResponse>;
} = {}) {
  return {
    isEligibleForAgeFeaturesAsync: answer(eligible),
    requestAgeSignalsAccessAsync: answer(access),
    requestAgeRangeAsync: answer(range),
  } satisfies AgeSignals;
}

export function fakeAgeMemory(): AgeMemory {
  let allowed = false;
  return {
    isAllowed: () => Promise.resolve(allowed),
    rememberAllowed: () => {
      allowed = true;
      return Promise.resolve();
    },
  };
}
