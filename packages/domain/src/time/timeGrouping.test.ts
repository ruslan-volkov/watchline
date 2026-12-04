import {
  airDateLabel,
  bucketRank,
  daysUntil,
  isOverdue,
  proximityBucket,
  releaseSubtitle,
  RECENT,
} from '@watchline/domain';

/** The moment the tests run at: local noon, so UTC and DST never flip the day. */
const NOW = new Date(2026, 2, 15, 12);

/** Local ISO date `offset` days from NOW. */
function iso(offset: number): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() + offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

describe('timeGrouping', () => {
  it('daysUntil counts whole days', () => {
    expect(daysUntil(iso(0), NOW)).toBe(0);
    expect(daysUntil(iso(1), NOW)).toBe(1);
    expect(daysUntil(iso(-2), NOW)).toBe(-2);
  });

  it('proximityBucket labels near dates', () => {
    expect(proximityBucket(iso(0), NOW)).toBe("Aujourd'hui");
    expect(proximityBucket(iso(1), NOW)).toBe('Demain');
    expect(proximityBucket(iso(3), NOW)).toBe('Dans 3 jours');
  });

  it('airDateLabel reads as a countdown then a date', () => {
    expect(airDateLabel(iso(0), NOW)).toBe('Disponible');
    expect(airDateLabel(iso(1), NOW)).toBe('Demain');
    expect(airDateLabel(iso(4), NOW)).toBe('Dans 4 jours');
    // Far dates fall back to "day month" — assert the day number is present.
    expect(airDateLabel(iso(40), NOW)).toMatch(/^\d{1,2}\s/);
  });

  it('proximityBucket groups recent releases instead of dropping them', () => {
    expect(proximityBucket(iso(-1), NOW)).toBe(RECENT);
    expect(proximityBucket(iso(-7), NOW)).toBe(RECENT);
    expect(proximityBucket(iso(-14), NOW)).toBe(RECENT);
    // Past the window: no longer a timeline bucket, it belongs to the backlog.
    expect(proximityBucket(iso(-15), NOW)).toBe('Plus ancien');
  });

  it('isOverdue only counts dated releases past the window', () => {
    expect(isOverdue(iso(-15), NOW)).toBe(true);
    expect(isOverdue(iso(-14), NOW)).toBe(false);
    expect(isOverdue(iso(0), NOW)).toBe(false);
    expect(isOverdue(iso(30), NOW)).toBe(false);
    // Unannounced: not late, just undated.
    expect(isOverdue(null, NOW)).toBe(false);
    expect(isOverdue(undefined, NOW)).toBe(false);
    expect(isOverdue('', NOW)).toBe(false);
  });

  it('bucketRank orders buckets chronologically', () => {
    expect(bucketRank(RECENT)).toBeLessThan(bucketRank("Aujourd'hui"));
    expect(bucketRank("Aujourd'hui")).toBeLessThan(bucketRank('Demain'));
    expect(bucketRank('Demain')).toBeLessThan(bucketRank('La semaine prochaine'));
  });

  it('releaseSubtitle says how long a release has been waiting', () => {
    expect(releaseSubtitle(iso(-1), 'movie', undefined, NOW)).toBe('Sorti hier');
    expect(releaseSubtitle(iso(-3), 'movie', undefined, NOW)).toBe('Sorti il y a 3 jours');
    expect(releaseSubtitle(iso(-3), 'episode', 'S1E5', NOW)).toBe('S1E5 dispo il y a 3 jours');
    expect(releaseSubtitle(iso(0), 'movie', undefined, NOW)).toBe('Sort aujourd’hui');
    expect(releaseSubtitle(iso(0), 'episode', 'S1E5', NOW)).toBe('S1E5 disponible');
    expect(releaseSubtitle(iso(1), 'episode', 'S1E5', NOW)).toBe('S1E5 demain');
  });
});
