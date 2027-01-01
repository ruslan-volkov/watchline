import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ByMonthItem } from '@watchline/domain';
import { cn } from 'cn';
import { announce } from '../announce/announcements';
import { Icon } from '../icons/Icon';
import { MediaLink } from '../media/MediaLink';
import { dayOfMonth, longMonthOf, monthDay, monthYear, shortMonthOf } from './dates';
import {
  addMonths,
  firstMonthOfYearLine,
  type HomeMonth,
  type MonthDay,
  shelves,
  yearLine,
} from './homeMonths';
import { byMonthText } from './lines';
import { Poster } from './Poster';

const STEP = 6;

const round =
  'grid size-10 shrink-0 place-items-center rounded-full border-2 border-input hover:bg-accent';

function DateDot({ date, today, inTray }: { date: string; today: string; inTray: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid h-8 min-w-8 place-items-center rounded-full px-1.5 font-heading text-[15px] leading-none font-extrabold',
        date === today ? 'bg-primary text-primary-foreground' : 'bg-foreground text-background',
        inTray
          ? 'h-7 min-w-7 text-sm'
          : 'absolute -top-[7px] -left-[7px] ring-[3px] ring-background',
      )}
    >
      {dayOfMonth(date)}
    </span>
  );
}

function DayPoster({
  item,
  today,
  inTray,
  withLine,
}: {
  item: ByMonthItem;
  today: string;
  inTray: boolean;
  withLine: boolean;
}) {
  const { i18n } = useTranslation();
  const line = byMonthText(item.subtitle);
  return (
    <MediaLink
      media={item}
      source="home"
      aria-label={`${item.title}, ${line}, ${monthDay(i18n.language, item.date)}`}
      className="group block w-full min-w-0 rounded-2xl"
    >
      <span className="relative block">
        <Poster title={item.title} posterPath={item.posterPath} className="rounded-2xl" />
        {inTray ? null : <DateDot date={item.date} today={today} inTray={false} />}
      </span>
      <span
        className={cn(
          'mt-1.5 line-clamp-3 text-[12.5px] leading-tight break-words font-bold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3',
          inTray && 'px-[3px]',
        )}
      >
        {item.title}
      </span>
      {withLine ? (
        <span
          className={cn('block text-xs break-words text-muted-foreground', inTray && 'px-[3px]')}
        >
          {line}
        </span>
      ) : null}
    </MediaLink>
  );
}

function Day({ day, today, shelf }: { day: MonthDay; today: string; shelf: boolean }) {
  const { t, i18n } = useTranslation();
  const n = day.items.length;
  const short = `×${n}`;
  if (n === 1) {
    return <DayPoster item={day.items[0]} today={today} inTray={false} withLine={shelf} />;
  }
  return (
    <div
      className={cn(
        '@container flex w-full min-w-0 flex-col gap-2.5 rounded-[20px] bg-muted p-[5px] pb-[9px]',
        shelf && 'col-span-full gap-3.5 rounded-3xl p-2 pb-3',
      )}
    >
      <p
        aria-hidden="true"
        className={cn(
          'flex items-center gap-1.5 text-xs leading-none font-bold whitespace-nowrap',
          shelf && 'text-[13.5px]',
        )}
      >
        <DateDot date={day.date} today={today} inTray />
        <span className="@max-[84px]:hidden">{t('home.titles', { count: n })}</span>
        <span className="hidden @max-[84px]:inline">{short}</span>
      </p>
      <ul
        aria-label={`${monthDay(i18n.language, day.date)}, ${t('home.titles', { count: n })}`}
        className={cn('flex flex-col gap-2.5', shelf && 'grid grid-cols-3 gap-x-2.5 gap-y-3.5')}
      >
        {day.items.map((item) => (
          <li key={item.key} className="min-w-0">
            <DayPoster item={item} today={today} inTray withLine={shelf} />
          </li>
        ))}
      </ul>
    </div>
  );
}

const countOf = (month: HomeMonth) => month.days.reduce((sum, day) => sum + day.items.length, 0);

function YearLine({ items, today }: { items: readonly ByMonthItem[]; today: string }) {
  const { t, i18n } = useTranslation();
  const [from, setFrom] = useState(() => firstMonthOfYearLine(today));
  const months = yearLine(items, from);
  const now = today.slice(0, 7);
  const range = (start: string) =>
    t('home.monthRange', {
      from: monthYear(i18n.language, start),
      to: monthYear(i18n.language, addMonths(start, months.length - 1)),
    });
  const move = (by: number) => {
    const next = addMonths(from, by);
    setFrom(next);
    announce(range(next));
  };
  return (
    <div data-year-line="" className="hidden min-[900px]:block">
      <div className="mb-[18px] flex items-center gap-2">
        <p className="mr-auto font-accent text-[22px] text-muted-foreground italic">
          {range(from)}
        </p>
        <button type="button" onClick={() => move(-STEP)} className={round}>
          <Icon name="left" />
          <span className="sr-only">{t('home.monthsBack')}</span>
        </button>
        <button type="button" onClick={() => move(STEP)} className={round}>
          <Icon name="right" />
          <span className="sr-only">{t('home.monthsOn')}</span>
        </button>
      </div>
      <ol className="relative grid grid-cols-12 gap-2.5 before:absolute before:top-7 before:right-0 before:left-0 before:border-t-4 before:border-dotted before:border-input before:content-['']">
        {months.map((month) => {
          const count = countOf(month);
          const showYear = month.month === from || month.month.endsWith('-01');
          return (
            <li key={month.month} className="flex min-w-0 flex-col items-center gap-3.5">
              <h2
                className={cn(
                  'relative flex aspect-square w-full max-w-[60px] flex-col items-center justify-center rounded-full border-2 font-heading text-base leading-none font-extrabold ring-[5px] ring-background',
                  month.month === now
                    ? 'border-primary bg-primary text-primary-foreground'
                    : count
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-input bg-background text-muted-foreground',
                )}
              >
                <span aria-hidden="true" className="flex flex-col items-center">
                  {shortMonthOf(i18n.language, month.month)}
                  {showYear ? (
                    <small className="mt-0.5 font-sans text-[10.5px] font-bold">
                      {month.month.slice(0, 4)}
                    </small>
                  ) : null}
                </span>
                <span className="sr-only">
                  {monthYear(i18n.language, month.month)}
                  {count ? `, ${t('home.titles', { count })}` : ''}
                </span>
              </h2>
              {month.days.map((day) => (
                <Day key={day.date} day={day} today={today} shelf={false} />
              ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Shelf({ month, today }: { month: HomeMonth; today: string }) {
  const { t, i18n } = useTranslation();
  const year = month.month.slice(0, 4);
  const name = `${longMonthOf(i18n.language, month.month)} `;
  const said = `, ${t('home.titles', { count: countOf(month) })}`;
  return (
    <section className="border-t-4 border-dotted border-input pt-[18px] pb-2">
      <h2 className="mb-4 font-heading text-[40px] leading-none font-black tracking-[-0.03em]">
        {name}
        <small className="font-accent text-[19px] font-semibold tracking-normal text-muted-foreground italic">
          {year}
        </small>
        <span className="sr-only">{said}</span>
      </h2>
      <div className="grid grid-cols-3 gap-x-3.5 gap-y-5 pl-1.5">
        {month.days.map((day) => (
          <Day key={day.date} day={day} today={today} shelf />
        ))}
      </div>
    </section>
  );
}

function Shelves({ items, today }: { items: readonly ByMonthItem[]; today: string }) {
  const { t } = useTranslation();
  const [past, setPast] = useState(false);
  const { earlier, ahead } = shelves(items, today);
  return (
    <div data-shelves="" className="flex flex-col gap-3.5 min-[900px]:hidden">
      {earlier.length ? (
        <button
          type="button"
          aria-expanded={past}
          onClick={() => setPast(!past)}
          className="min-h-10 self-start rounded-full border-2 border-input px-4 font-semibold hover:bg-accent"
        >
          {past
            ? t('home.hideEarlierMonths')
            : t('home.showEarlierMonths', { count: earlier.length })}
        </button>
      ) : null}
      {(past ? [...earlier, ...ahead] : ahead).map((month) => (
        <Shelf key={month.month} month={month} today={today} />
      ))}
    </div>
  );
}

export function Months({ items, today }: { items: readonly ByMonthItem[]; today: string }) {
  const { t } = useTranslation();
  if (!items.length) return <p className="text-muted-foreground">{t('home.nothingDated')}</p>;
  return (
    <>
      <YearLine items={items} today={today} />
      <Shelves items={items} today={today} />
    </>
  );
}
