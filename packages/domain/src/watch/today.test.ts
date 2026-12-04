import { todayIn } from '@watchline/domain';

// 23:30 UTC on 1 December: already 2 December in Paris, still 1 December in Los Angeles.
const NEAR_MIDNIGHT = new Date('2026-12-01T23:30:00Z');

describe('todayIn', () => {
  it('is the date in the given timezone', () => {
    expect(todayIn('Europe/Paris', NEAR_MIDNIGHT)).toBe('2026-12-02');
    expect(todayIn('America/Los_Angeles', NEAR_MIDNIGHT)).toBe('2026-12-01');
  });

  it('pads single-digit months and days', () => {
    expect(todayIn('UTC', new Date('2026-03-04T12:00:00Z'))).toBe('2026-03-04');
  });

  it('falls back to the device timezone when the profile has none or an unknown one', () => {
    const device = todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone, NEAR_MIDNIGHT);
    expect(todayIn(null, NEAR_MIDNIGHT)).toBe(device);
    expect(todayIn('Not/AZone', NEAR_MIDNIGHT)).toBe(device);
  });
});
