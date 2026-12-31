const DAY_MS = 86_400_000;

const instant = (isoDate: string) => Date.parse(`${isoDate}T00:00:00Z`);

export const addDays = (isoDate: string, days: number) =>
  new Date(instant(isoDate) + days * DAY_MS).toISOString().slice(0, 10);

export const daysFrom = (today: string, isoDate: string) =>
  Math.round((instant(isoDate) - instant(today)) / DAY_MS);

const format = (language: string, isoDate: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(instant(isoDate));

export const longDate = (language: string, isoDate: string) =>
  format(language, isoDate, { weekday: 'long', month: 'long', day: 'numeric' });

export const weekday = (language: string, isoDate: string) =>
  format(language, isoDate, { weekday: 'long' });

export const monthDay = (language: string, isoDate: string) =>
  format(language, isoDate, { month: 'long', day: 'numeric' });

export const shortMonth = (language: string, isoDate: string) =>
  format(language, isoDate, { month: 'short' }).replace('.', '');

export const dayOfMonth = (isoDate: string) => Number(isoDate.slice(8, 10));

export const farDate = (language: string, isoDate: string, today: string) =>
  format(language, isoDate, {
    month: 'short',
    day: 'numeric',
    ...(isoDate.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
  });

export const monthYear = (language: string, month: string) =>
  format(language, `${month}-01`, { month: 'long', year: 'numeric' });

export const longMonthOf = (language: string, month: string) =>
  format(language, `${month}-01`, { month: 'long' });

export const shortMonthOf = (language: string, month: string) =>
  shortMonth(language, `${month}-01`);
