import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SeasonProgress, TimelineRow } from '@watchline/domain';
import { cn } from 'cn';
import { MarkCheck } from '../mark/MarkCheck';
import { markTargetOf, titleRow } from '../mark/markTarget';
import { mediaHref } from '../search/resultLine';
import { longDate } from './dates';
import type { HomeDay } from './homeList';
import { countdownText } from './lines';
import { Poster } from './Poster';
import { ProgressDots } from './ProgressDots';

const MOST_TODAY = 6;

type ProgressOf = (row: TimelineRow) => SeasonProgress | null;

function TodayCard({ row, progress }: { row: TimelineRow; progress: SeasonProgress | null }) {
  const line = countdownText(row.subtitle);
  const target = markTargetOf(row);
  return (
    <li data-today-card="" {...titleRow(row.mediaId)} className="@container/card flex min-w-0">
      <div className="grid w-full min-w-0 grid-cols-[80px_minmax(0,1fr)] content-start gap-3 rounded-[30px] bg-card py-3 pr-4 pl-3 ring-1 ring-border ring-inset @min-[560px]/card:grid-cols-[80px_minmax(0,1fr)_auto] @min-[560px]/card:items-center @min-[560px]/card:gap-x-[18px] @min-[560px]/card:pr-5">
        <Link
          {...mediaHref(row)}
          aria-label={`${row.title}, ${line}`}
          className="group col-span-2 grid grid-cols-subgrid gap-3 rounded-2xl"
        >
          <Poster title={row.title} posterPath={row.posterPath} className="rounded-2xl" />
          <span className="flex min-w-0 flex-col pt-1 @min-[560px]/card:pt-0">
            <span className="line-clamp-2 font-heading text-[19px] leading-[1.18] font-extrabold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3">
              {row.title}
            </span>
            <span className="mt-0.5 truncate text-sm text-muted-foreground">{line}</span>
          </span>
        </Link>
        {progress || target ? (
          <div className="col-span-2 flex min-h-4 items-center justify-between gap-3 pl-1 @min-[560px]/card:col-span-1 @min-[560px]/card:pl-0">
            {progress ? <ProgressDots progress={progress} /> : <span />}
            {target ? <MarkCheck target={target} /> : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

const columns = (n: number) =>
  n === 1
    ? 'grid-cols-1'
    : n === 2 || n === 4
      ? '@min-[600px]:grid-cols-2'
      : '@min-[600px]:grid-cols-2 @min-[840px]:grid-cols-3';

export function Today({
  day,
  next,
  progressOf,
}: {
  day: HomeDay | null;
  next: TimelineRow | null;
  progressOf: ProgressOf;
}) {
  const { t, i18n } = useTranslation();
  const [all, setAll] = useState(false);
  if (!day) {
    return (
      <p className="text-muted-foreground">
        {t('home.nothingToday')}
        {next
          ? ` ${t('home.nextUp', { title: next.title, date: longDate(i18n.language, next.date) })}`
          : ''}
      </p>
    );
  }
  const n = day.rows.length;
  const shown = all ? day.rows : day.rows.slice(0, MOST_TODAY);
  return (
    <section aria-labelledby="home-today">
      <ul className={cn('grid grid-cols-1 gap-3.5', columns(n))}>
        {shown.map((row) => (
          <TodayCard key={row.key} row={row} progress={progressOf(row)} />
        ))}
      </ul>
      {n > MOST_TODAY ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="mt-3.5 min-h-10 rounded-full border-2 border-input px-4 font-semibold hover:bg-accent"
        >
          {all ? t('home.showFewer') : t('home.showAllToday', { count: n })}
        </button>
      ) : null}
    </section>
  );
}
