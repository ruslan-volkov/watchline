import AsyncStorage from '@react-native-async-storage/async-storage';

import { createAnalytics } from '@/lib/analyticsCore';
import { fakeClient, memoryConsent } from '@/lib/analyticsFakes';
import { fakeErrorClient } from '@/lib/errorReportFakes';
import { createErrorReports } from '@/lib/errorReportsCore';

import { checkAge } from './ageCheck';
import { fakeAgeSignals, nativeError } from './ageFakes';
import { ageMemory } from './ageMemory';

const AGE_FIELDS = /lowerBound|upperBound|ageRange|TIER_|installId|significantChange/;

async function launch(signals: ReturnType<typeof fakeAgeSignals>, OS: 'ios' | 'android') {
  const analyticsClient = fakeClient();
  const errors = fakeErrorClient();
  const errorReports = createErrorReports({
    start: errors.start,
    appEnv: 'production',
    release: '1.4.0',
  });
  const analytics = createAnalytics({
    start: () => analyticsClient.client,
    consent: memoryConsent('on'),
    appEnv: 'production',
    errorReports,
  });
  await analytics.init();
  await checkAge({
    platform: { OS, Version: OS === 'ios' ? '26.2' : 35 },
    signals,
    memory: ageMemory,
    report: errorReports.reportAgeCheckFailure,
  });
  return { sent: errors.sent, events: analyticsClient.sent };
}

const range = {
  lowerBound: 13,
  upperBound: 15,
  ageRangeSource: 'TIER_B',
  installId: 'i-1',
} as const;

beforeEach(() => AsyncStorage.clear());

describe('no age leaves the phone', () => {
  it.each([
    ['iOS, under 16', 'ios', fakeAgeSignals({ eligible: true, range }), 0],
    ['Android, under 16', 'android', fakeAgeSignals({ access: 'SHARED', range }), 0],
    [
      'Android, 16 or older',
      'android',
      fakeAgeSignals({ access: 'SHARED', range: { lowerBound: 18, upperBound: null } }),
      0,
    ],
    [
      'iOS, a range with no bounds',
      'ios',
      fakeAgeSignals({ eligible: true, range: { lowerBound: null, upperBound: null } }),
      1,
    ],
    [
      'iOS, a failure whose message holds an age',
      'ios',
      fakeAgeSignals({ eligible: true, range: new Error('lowerBound 13, upperBound 15') }),
      1,
    ],
    ['Android, a failure', 'android', fakeAgeSignals({ access: nativeError('-1') }), 1],
  ] as const)(
    '%s: neither an Error Report nor analytics carries it',
    async (_, OS, signals, reports) => {
      const { sent, events } = await launch(signals, OS);

      expect(sent).toHaveLength(reports);

      expect(JSON.stringify(sent)).not.toMatch(AGE_FIELDS);
      expect(JSON.stringify(sent)).not.toMatch(/\b1[35]\b/);
      expect(events).toEqual([]);
    },
  );

  it('keeps nothing on the phone but "allowed"', async () => {
    await launch(
      fakeAgeSignals({ access: 'SHARED', range: { lowerBound: 18, upperBound: null } }),
      'android',
    );
    await launch(fakeAgeSignals({ eligible: true, range }), 'ios');

    const keys = await AsyncStorage.getAllKeys();
    const kept = await AsyncStorage.multiGet(keys);
    expect(kept).toEqual([['watchline-age-check', 'allowed']]);
  });
});
