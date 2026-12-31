import { type AgeCheckDeps, checkAge } from './ageCheck';
import { fakeAgeMemory, fakeAgeSignals, nativeError } from './ageFakes';

function ios(version: string, overrides: Partial<AgeCheckDeps> = {}) {
  return deps({ OS: 'ios', Version: version }, overrides);
}

function android(overrides: Partial<AgeCheckDeps> = {}) {
  return deps({ OS: 'android', Version: 35 }, overrides);
}

function deps(platform: AgeCheckDeps['platform'], overrides: Partial<AgeCheckDeps>): AgeCheckDeps {
  return {
    platform,
    signals: fakeAgeSignals(),
    memory: fakeAgeMemory(),
    report: jest.fn(),
    ...overrides,
  };
}

describe('checkAge on iOS', () => {
  it('lets a person in without asking when no age law covers them', async () => {
    const signals = fakeAgeSignals({ eligible: false });
    const check = ios('26.2', { signals });

    await expect(checkAge(check)).resolves.toBe('allowed');

    expect(signals.requestAgeRangeAsync).not.toHaveBeenCalled();
    await expect(check.memory.isAllowed()).resolves.toBe(false);
  });

  it('lets a person in without asking when the phone is too old to answer', async () => {
    const signals = fakeAgeSignals({ eligible: null });
    const check = ios('26.1', { signals });

    await expect(checkAge(check)).resolves.toBe('allowed');

    expect(signals.requestAgeRangeAsync).not.toHaveBeenCalled();
    expect(check.report).not.toHaveBeenCalled();
  });

  it('asks for the age range with 16 as the threshold where a law covers them', async () => {
    const signals = fakeAgeSignals({ eligible: true, range: { lowerBound: 16, upperBound: null } });

    await checkAge(ios('26.2', { signals }));

    expect(signals.requestAgeRangeAsync).toHaveBeenCalledWith({ threshold1: 16 });
  });

  it('lets someone 16 or older in, and remembers it so they aren’t asked at the next launch', async () => {
    const memory = fakeAgeMemory();
    const first = fakeAgeSignals({ eligible: true, range: { lowerBound: 16, upperBound: null } });

    await expect(checkAge(ios('26.2', { signals: first, memory }))).resolves.toBe('allowed');

    const next = fakeAgeSignals({ eligible: true });
    await expect(checkAge(ios('26.2', { signals: next, memory }))).resolves.toBe('allowed');
    expect(next.isEligibleForAgeFeaturesAsync).not.toHaveBeenCalled();
    expect(next.requestAgeRangeAsync).not.toHaveBeenCalled();
  });

  it('refuses someone under 16, and asks again at the next launch', async () => {
    const memory = fakeAgeMemory();
    const signals = fakeAgeSignals({ eligible: true, range: { lowerBound: 0, upperBound: 15 } });

    await expect(checkAge(ios('26.2', { signals, memory }))).resolves.toBe('under-age');

    await expect(memory.isAllowed()).resolves.toBe(false);
  });

  it('says the age is needed when the person declines to share it', async () => {
    const signals = fakeAgeSignals({
      eligible: true,
      range: nativeError('ERR_AGE_RANGE_USER_DECLINED'),
    });
    const check = ios('26.2', { signals });

    await expect(checkAge(check)).resolves.toBe('age-needed');

    expect(check.report).not.toHaveBeenCalled();
  });

  it('doesn’t take the adult answer of an iOS before 26 for a real one', async () => {
    const memory = fakeAgeMemory();
    const signals = fakeAgeSignals({ eligible: true, range: { lowerBound: 18, upperBound: null } });

    await expect(checkAge(ios('18.6', { signals, memory }))).resolves.toBe('allowed');

    expect(signals.requestAgeRangeAsync).not.toHaveBeenCalled();
    await expect(memory.isAllowed()).resolves.toBe(false);
  });

  it('lets the person in when the eligibility call fails, reports it, and checks again next time', async () => {
    const memory = fakeAgeMemory();
    const signals = fakeAgeSignals({ eligible: nativeError('ERR_AGE_RANGE_NOT_AVAILABLE') });
    const report = jest.fn();

    await expect(checkAge(ios('26.2', { signals, memory, report }))).resolves.toBe('allowed');

    expect(report).toHaveBeenCalledWith({
      step: 'eligibility',
      code: 'ERR_AGE_RANGE_NOT_AVAILABLE',
    });
    await expect(memory.isAllowed()).resolves.toBe(false);
  });

  it('lets the person in when the age range request fails, and reports it', async () => {
    const signals = fakeAgeSignals({
      eligible: true,
      range: nativeError('ERR_AGE_RANGE_NOT_AVAILABLE'),
    });
    const report = jest.fn();

    await expect(checkAge(ios('26.2', { signals, report }))).resolves.toBe('allowed');

    expect(report).toHaveBeenCalledWith({ step: 'range', code: 'ERR_AGE_RANGE_NOT_AVAILABLE' });
  });

  it('reports an answer with no age in it as a failure', async () => {
    const signals = fakeAgeSignals({
      eligible: true,
      range: { lowerBound: null, upperBound: null },
    });
    const report = jest.fn();

    await expect(checkAge(ios('26.2', { signals, report }))).resolves.toBe('allowed');

    expect(report).toHaveBeenCalledWith({ step: 'range', code: 'no_range' });
  });
});

describe('checkAge on Android', () => {
  it('lets a person in without asking more when Play reports they chose not to share', async () => {
    const memory = fakeAgeMemory();
    const signals = fakeAgeSignals({ access: 'NOT_SHARED' });

    await expect(checkAge(android({ signals, memory }))).resolves.toBe('allowed');

    expect(signals.isEligibleForAgeFeaturesAsync).not.toHaveBeenCalled();
    expect(signals.requestAgeRangeAsync).not.toHaveBeenCalled();
    await expect(memory.isAllowed()).resolves.toBe(true);
  });

  it('lets a person in when Play reports no status, and checks again next time', async () => {
    const memory = fakeAgeMemory();
    const signals = fakeAgeSignals({ access: null });

    await expect(checkAge(android({ signals, memory }))).resolves.toBe('allowed');

    expect(signals.requestAgeRangeAsync).not.toHaveBeenCalled();
    await expect(memory.isAllowed()).resolves.toBe(false);
  });

  it('sends the person to the Play Store when Play says a verification is needed', async () => {
    const signals = fakeAgeSignals({ access: 'VERIFICATION_REQUIRED' });

    await expect(checkAge(android({ signals }))).resolves.toBe('verification-required');

    expect(signals.requestAgeRangeAsync).not.toHaveBeenCalled();
  });

  it('lets someone Play reports as 16 or older in, and remembers it', async () => {
    const memory = fakeAgeMemory();
    const signals = fakeAgeSignals({
      access: 'SHARED',
      range: { lowerBound: 18, upperBound: null, ageRangeSource: 'TIER_C' },
    });

    await expect(checkAge(android({ signals, memory }))).resolves.toBe('allowed');

    expect(signals.requestAgeRangeAsync).toHaveBeenCalledWith({ threshold1: 16 });
    await expect(memory.isAllowed()).resolves.toBe(true);
  });

  it('lets a 16 or 17 year old in, from the default 16-17 band', async () => {
    const signals = fakeAgeSignals({
      access: 'SHARED',
      range: { lowerBound: 16, upperBound: 17, ageRangeSource: 'TIER_B' },
    });

    await expect(checkAge(android({ signals }))).resolves.toBe('allowed');
  });

  it('refuses someone Play reports as under 16', async () => {
    const memory = fakeAgeMemory();
    const signals = fakeAgeSignals({
      access: 'SHARED',
      range: { lowerBound: 13, upperBound: 15, ageRangeSource: 'TIER_B' },
    });

    await expect(checkAge(android({ signals, memory }))).resolves.toBe('under-age');

    await expect(memory.isAllowed()).resolves.toBe(false);
  });

  it('lets the person in when the access request fails, and reports Play’s error code', async () => {
    const memory = fakeAgeMemory();
    const signals = fakeAgeSignals({ access: nativeError('-1') });
    const report = jest.fn();

    await expect(checkAge(android({ signals, memory, report }))).resolves.toBe('allowed');

    expect(report).toHaveBeenCalledWith({ step: 'access', code: '-1' });
    await expect(memory.isAllowed()).resolves.toBe(false);
  });

  it('reports a shared status with no age in it as a failure', async () => {
    const signals = fakeAgeSignals({
      access: 'SHARED',
      range: { lowerBound: null, upperBound: null },
    });
    const report = jest.fn();

    await expect(checkAge(android({ signals, report }))).resolves.toBe('allowed');

    expect(report).toHaveBeenCalledWith({ step: 'range', code: 'no_range' });
  });
});

describe('checkAge anywhere', () => {
  it('asks nothing on a platform with no age signal', async () => {
    const signals = fakeAgeSignals();

    await expect(checkAge(deps({ OS: 'web', Version: '' }, { signals }))).resolves.toBe('allowed');

    expect(signals.isEligibleForAgeFeaturesAsync).not.toHaveBeenCalled();
    expect(signals.requestAgeSignalsAccessAsync).not.toHaveBeenCalled();
  });

  it('reports a failure that carries no code as unknown, never with its message', async () => {
    const signals = fakeAgeSignals({ eligible: new Error('lowerBound 13') });
    const report = jest.fn();

    await checkAge(ios('26.2', { signals, report }));

    expect(report).toHaveBeenCalledWith({ step: 'eligibility', code: 'unknown' });
  });

  it('checks again when the phone can’t read what it remembered', async () => {
    const signals = fakeAgeSignals({ eligible: false });
    const memory = { ...fakeAgeMemory(), isAllowed: () => Promise.reject(new Error('disk')) };

    await expect(checkAge(ios('26.2', { signals, memory }))).resolves.toBe('allowed');

    expect(signals.isEligibleForAgeFeaturesAsync).toHaveBeenCalled();
  });
});
