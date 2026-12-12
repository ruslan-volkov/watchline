const MONTHS_FR = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

const MONTHS_FULL = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export function monthYearLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  return `${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`;
}

export function dayMonthLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  return `${d.getDate()} ${MONTHS_FR[d.getMonth()]}`;
}

export function airDateLabel(isoDate: string, now: Date): string {
  const d = daysUntil(isoDate, now);
  if (d <= 0) return 'Disponible';
  if (d === 1) return 'Demain';
  if (d < 7) return `Dans ${d} jours`;
  const dt = new Date(`${isoDate}T00:00:00`);
  return `${dt.getDate()} ${MONTHS_FR[dt.getMonth()]}`;
}

export function daysUntil(isoDate: string, now: Date): number {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate}T00:00:00`);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export const RECENT_WINDOW_DAYS = 14;

export const RECENT = 'Sortis récemment';

export function proximityBucket(isoDate: string, now: Date): string {
  const d = daysUntil(isoDate, now);
  if (d < -RECENT_WINDOW_DAYS) return 'Plus ancien';
  if (d < 0) return RECENT;
  if (d === 0) return "Aujourd'hui";
  if (d === 1) return 'Demain';
  if (d < 7) return `Dans ${d} jours`;
  if (d < 14) return 'La semaine prochaine';
  if (d < 31) return `Dans ${Math.round(d / 7)} semaines`;
  return 'Plus tard';
}

export function isOverdue(isoDate: string | null | undefined, now: Date): boolean {
  return !!isoDate && daysUntil(isoDate, now) < -RECENT_WINDOW_DAYS;
}

export function releaseSubtitle(
  isoDate: string,
  kind: 'movie' | 'episode',
  label: string | undefined,
  now: Date,
): string {
  const d = daysUntil(isoDate, now);
  const ep = label ? `${label} ` : '';
  // Already out: say how long it's been waiting rather than "disponible", which
  // reads the same on day 0 and day 12.
  if (d < 0) {
    const since = d === -1 ? 'hier' : `il y a ${-d} jours`;
    return kind === 'movie' ? `Sorti ${since}` : `${ep}dispo ${since}`;
  }
  const when =
    d === 0
      ? "aujourd'hui"
      : d === 1
        ? 'demain'
        : d < 7
          ? `dans ${d} jours`
          : `dans ${Math.round(d / 7)} sem.`;
  if (kind === 'movie') return d === 0 ? 'Sort aujourd’hui' : `Sort ${when}`;
  return d === 0 ? `${ep}disponible` : `${ep}${when}`;
}

const BUCKET_ORDER = [
  RECENT,
  "Aujourd'hui",
  'Demain',
  'Dans 2 jours',
  'Dans 3 jours',
  'Dans 4 jours',
  'Dans 5 jours',
  'Dans 6 jours',
  'La semaine prochaine',
];

export function bucketRank(bucket: string): number {
  const idx = BUCKET_ORDER.indexOf(bucket);
  if (idx >= 0) return idx;
  if (bucket.startsWith('Dans') && bucket.includes('semaine')) return 100;
  return 200;
}
