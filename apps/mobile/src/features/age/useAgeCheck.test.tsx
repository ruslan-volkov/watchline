import { act } from 'react';
import { createRoot } from 'test-renderer';

import type { AgeCheckDeps } from './ageCheck';
import { fakeAgeMemory, fakeAgeSignals, nativeError } from './ageFakes';
import { type AgeCheck, useAgeCheck } from './useAgeCheck';

function Probe({ deps, onCheck }: { deps: AgeCheckDeps; onCheck: (check: AgeCheck) => void }) {
  onCheck(useAgeCheck(deps));
  return null;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function launch(signals: AgeCheckDeps['signals']) {
  const deps: AgeCheckDeps = {
    platform: { OS: 'ios', Version: '26.2' },
    signals,
    memory: fakeAgeMemory(),
    report: jest.fn(),
  };
  const seen: AgeCheck[] = [];
  const root = createRoot();
  await act(async () => {
    root.render(<Probe deps={deps} onCheck={(check) => seen.push(check)} />);
    await settle();
  });
  return { seen, latest: () => seen[seen.length - 1] as AgeCheck };
}

describe('useAgeCheck', () => {
  it('waits for the answer before saying anything', async () => {
    const { seen, latest } = await launch(fakeAgeSignals({ eligible: false }));

    expect(seen[0]?.verdict).toBeNull();
    expect(latest().verdict).toBe('allowed');
  });

  it('asks again when the person tries again, and lets them in once they share', async () => {
    const signals = fakeAgeSignals({
      eligible: true,
      range: nativeError('ERR_AGE_RANGE_USER_DECLINED'),
    });
    const { latest } = await launch(signals);
    expect(latest().verdict).toBe('age-needed');

    signals.requestAgeRangeAsync.mockResolvedValueOnce({ lowerBound: 16, upperBound: null });
    await act(async () => {
      latest().retry();
      await settle();
    });

    expect(latest().verdict).toBe('allowed');
    expect(latest().retrying).toBe(false);
  });
});
