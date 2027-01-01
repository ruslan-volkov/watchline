import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SeasonProgress, TimelineRow } from '@watchline/domain';
import { MediaLink } from '../media/MediaLink';
import { dayOfMonth, daysFrom, farDate, monthDay, shortMonth, weekday } from './dates';
import { Count } from './Heading';
import type { HomeDay } from './homeList';
import { countdownText } from './lines';
import { MediaRow } from './MediaRow';
import { Poster } from './Poster';
import { ProgressDots } from './ProgressDots';

const MOST_IN_DAY = 6;

type ProgressOf = (row: TimelineRow) => SeasonProgress | null;

const railLine =
  "before:absolute before:left-[calc(92px+14px+27px-1.5px)] before:top-[70px] before:-bottom-[22px] before:border-l-[3px] before:border-dotted before:border-input before:content-[''] last:before:hidden @max-[599px]:before:left-[21.5px] @max-[599px]:before:top-[82px] @max-[599px]:before:bottom-0";

function useWhen() {
  const { t } = useTranslation();
  return (days: number) =>
    days === -1
      ? t('home.yesterday')
      : days < 0
        ? t('home.daysAgo', { count: -days })
        : days === 1
          ? t('home.tomorrow')
          : t('home.inDays', { count: days });
}

function Bead({ date, count }: { date: string; count: number }) {
  const { i18n } = useTranslation();
  return (
    <span
      aria-hidden="true"
      className="relative mt-2.5 flex size-[54px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full bg-muted text-[10.5px] font-bold uppercase tracking-[0.05em] text-muted-foreground @max-[599px]:mt-0 @max-[599px]:size-[46px]"
    >
      <b className="font-heading text-xl leading-[0.9] font-black tracking-normal text-foreground">
        {dayOfMonth(date)}
      </b>
      {shortMonth(i18n.language, date)}
      {count > 1 ? (
        <span className="absolute -top-[3px] -right-[5px] grid h-[22px] min-w-[22px] place-items-center rounded-full bg-foreground px-[5px] text-xs font-extrabold tracking-normal text-background ring-[2.5px] ring-background">
          {count}
        </span>
      ) : null}
    </span>
  );
}

function RailDay({
  day,
  today,
  out,
  progressOf,
}: {
  day: HomeDay;
  today: string;
  out: boolean;
  progressOf: ProgressOf;
}) {
  const { t, i18n } = useTranslation();
  const when = useWhen();
  const [all, setAll] = useState(false);
  const n = day.rows.length;
  const shown = all ? day.rows : day.rows.slice(0, MOST_IN_DAY);
  const spokenDate = `, ${monthDay(i18n.language, day.date)}${n > 1 ? `, ${t('home.titles', { count: n })}` : ''}`;
  return (
    <li
      className={`relative grid grid-cols-[92px_54px_minmax(0,1fr)] items-start gap-x-3.5 @max-[599px]:grid-cols-[46px_minmax(0,1fr)] @max-[599px]:gap-x-2.5 ${railLine}`}
    >
      <h3 className="flex min-h-[74px] flex-col justify-center text-right text-[15px] leading-tight font-bold @max-[599px]:col-span-2 @max-[599px]:min-h-0 @max-[599px]:flex-row @max-[599px]:items-baseline @max-[599px]:justify-start @max-[599px]:gap-2 @max-[599px]:pb-2 @max-[599px]:pl-1 @max-[599px]:text-left">
        {when(daysFrom(today, day.date))}
        <span className="text-[13px] font-medium text-muted-foreground">
          {weekday(i18n.language, day.date)}
        </span>
        <span className="sr-only">{spokenDate}</span>
      </h3>
      <Bead date={day.date} count={n} />
      <div className="min-w-0 rounded-[30px] bg-card px-4 ring-1 ring-border ring-inset">
        <ul className="divide-y-2 divide-dotted divide-input">
          {shown.map((row) => {
            const progress = out ? progressOf(row) : null;
            return (
              <li key={row.key}>
                <MediaRow row={row} line={countdownText(row.subtitle)}>
                  {progress ? <ProgressDots progress={progress} /> : null}
                </MediaRow>
              </li>
            );
          })}
        </ul>
        {n > MOST_IN_DAY ? (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className="mb-3.5 min-h-10 rounded-full border-2 border-input px-4 font-semibold hover:bg-accent"
          >
            {all ? t('home.showFewer') : t('home.showMoreOfDay', { count: n - MOST_IN_DAY })}
          </button>
        ) : null}
      </div>
    </li>
  );
}

function Later({ days, today }: { days: HomeDay[]; today: string }) {
  const { t, i18n } = useTranslation();
  const count = days.reduce((sum, day) => sum + day.rows.length, 0);
  return (
    <li className="mt-2.5 grid grid-cols-[92px_54px_minmax(0,1fr)] items-start gap-x-3.5 @max-[599px]:grid-cols-[46px_minmax(0,1fr)] @max-[599px]:gap-x-2.5">
      <h3 className="flex flex-col pt-1 text-right text-[15px] leading-tight font-bold @max-[599px]:col-span-2 @max-[599px]:flex-row @max-[599px]:items-baseline @max-[599px]:gap-2 @max-[599px]:pb-2 @max-[599px]:pl-1 @max-[599px]:text-left">
        {t('home.later')}
        <span className="text-[13px] font-medium text-muted-foreground">
          {t('home.laterCount', { count })}
        </span>
      </h3>
      <span
        aria-hidden="true"
        className="mx-auto mt-1.5 size-[18px] rounded-full bg-muted ring-2 ring-input ring-inset"
      />
      <ul className="flex min-w-0 flex-wrap gap-x-3.5 gap-y-5">
        {days.map((day) => (
          <li key={day.date} className="min-w-0">
            <h4 className="mb-2.5 flex h-7 items-center gap-1.5 overflow-hidden border-b-2 border-dotted border-input text-[13.5px] font-bold whitespace-nowrap">
              {farDate(i18n.language, day.date, today)}
              {day.rows.length > 1 ? <Count count={day.rows.length} /> : null}
            </h4>
            <ul className="flex flex-wrap gap-3.5">
              {day.rows.map((row) => (
                <li key={row.key} className="w-24 max-[399px]:w-20">
                  <MediaLink
                    media={row}
                    source="home"
                    aria-label={`${row.title}, ${countdownText(row.subtitle)}, ${monthDay(i18n.language, day.date)}`}
                    className="group block rounded-2xl"
                  >
                    <Poster title={row.title} posterPath={row.posterPath} className="rounded-2xl" />
                    <span className="mt-1.5 line-clamp-3 text-[13.5px] leading-tight break-words font-semibold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3">
                      {row.title}
                    </span>
                  </MediaLink>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function Rail({
  days,
  later = [],
  today,
  out,
  progressOf,
}: {
  days: HomeDay[];
  later?: HomeDay[];
  today: string;
  out: boolean;
  progressOf: ProgressOf;
}) {
  return (
    <ol className="flex flex-col gap-3 @max-[599px]:gap-[18px]">
      {days.map((day) => (
        <RailDay key={day.date} day={day} today={today} out={out} progressOf={progressOf} />
      ))}
      {later.length ? <Later days={later} today={today} /> : null}
    </ol>
  );
}
