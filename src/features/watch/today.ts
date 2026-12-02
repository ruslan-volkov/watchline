function dateIn(timeZone: string | undefined, now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * Today, YYYY-MM-DD, in a timezone: the same day the database uses to decide what has
 * Aired and to date a Mark (private.today, from profiles.timezone). The device's own
 * timezone stands in when the profile has none, or one this device doesn't know.
 */
export function todayIn(timeZone: string | null | undefined, now: Date = new Date()): string {
  if (timeZone) {
    try {
      return dateIn(timeZone, now);
    } catch {
      // An unknown zone: RangeError.
    }
  }
  return dateIn(undefined, now);
}
