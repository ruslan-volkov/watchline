// PROTOTYPE, throwaway: round 3 of issue #458. Three ways to show the Timeline by month in Home D.
import { useState } from 'react';

import { MediaLink, plain, Poster } from './parts';
import { type Dated, dateIn } from './store';

const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const thisMonth = monthOf(new Date());
const nameOf = (m: number, style: 'long' | 'short' = 'long') =>
  new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('en-US', { month: style });
const yearOf = (m: number) => Math.floor(m / 12);
const inMonth = (rows: Dated[], m: number) =>
  rows.filter((r) => monthOf(dateIn(r.days)) === m).sort((a, b) => a.days - b.days);
const dayOf = (r: Dated) => dateIn(r.days).getDate();
const spoken = (r: Dated) =>
  dateIn(r.days).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** The day set over the poster's corner. */
function Day({ row, className }: { row: Dated; className: string }) {
  return (
    <span
      className={`absolute top-0 left-0 rounded-br-[10px] font-bold tabular-nums ${row.days === 0 ? 'bg-accent text-accentText' : 'bg-bg text-textPrimary'} ${className}`}
    >
      {dayOf(row)}
    </span>
  );
}

/** G. One shelf per month that has something: a huge month name, its posters beside it. */
export function MonthShelves({ rows }: { rows: Dated[] }) {
  const [past, setPast] = useState(false);
  const months = [...new Set(rows.map((r) => monthOf(dateIn(r.days))))].sort((a, b) => a - b);
  const earlier = months.filter((m) => m < thisMonth);
  const shown = past ? months : months.filter((m) => m >= thisMonth);
  return (
    <>
      {earlier.length ? (
        <button type="button" aria-expanded={past} onClick={() => setPast(!past)} className={plain}>
          {past ? 'Hide earlier months' : `Show ${earlier.length} earlier months`}
        </button>
      ) : null}
      {shown.map((m) => (
        <section
          key={m}
          className="grid gap-md border-b border-border py-lg last:border-0 min-[900px]:grid-cols-[300px_1fr]"
        >
          <h2
            className={`text-5xl leading-none font-bold tracking-tighter min-[900px]:sticky min-[900px]:top-24 min-[900px]:self-start min-[900px]:text-6xl ${m === thisMonth ? 'text-accentInk' : ''}`}
          >
            {nameOf(m)}
            <span className="mt-xs block text-base font-semibold tracking-normal text-textMeta">
              {yearOf(m)}
            </span>
          </h2>
          <ul className="grid grid-cols-3 gap-md min-[900px]:grid-cols-5">
            {inMonth(rows, m).map((r) => (
              <li key={r.item.id} className="min-w-0">
                <MediaLink item={r.item} className="block w-full">
                  <span className="relative block overflow-hidden rounded-poster">
                    <Poster item={r.item} className="w-full" />
                    <Day row={r} className="px-[10px] py-[4px] text-xl" />
                  </span>
                  <span className="mt-xs block truncate text-sm font-semibold">{r.item.title}</span>
                  <span className="block truncate text-xs text-textSecondary">{r.line}</span>
                </MediaLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** H. A calendar whose days are the posters. Weeks with nothing shrink to a line of numbers. */
export function MonthWall({ rows }: { rows: Dated[] }) {
  const [m, setM] = useState(thisMonth);
  const first = new Date(yearOf(m), m % 12, 1);
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(yearOf(m), (m % 12) + 1, 0).getDate();
  const weeks = Array.from({ length: Math.ceil((lead + length) / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => w * 7 + d - lead + 1),
  );
  const found = inMonth(rows, m);
  const today = m === thisMonth ? new Date().getDate() : 0;
  return (
    <>
      <div className="mb-lg flex flex-wrap items-end justify-between gap-md">
        <h2 className="text-5xl leading-none font-bold tracking-tighter min-[900px]:text-7xl">
          {nameOf(m)}{' '}
          <span className="text-xl tracking-normal text-textMeta min-[900px]:text-2xl">
            {yearOf(m)}
          </span>
        </h2>
        <div className="flex shrink-0 gap-xs">
          <button
            type="button"
            aria-label="Previous month"
            className={plain}
            onClick={() => setM(m - 1)}
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Next month"
            className={plain}
            onClick={() => setM(m + 1)}
          >
            →
          </button>
        </div>
      </div>
      <div className="flex flex-col gap-[4px] min-[900px]:gap-sm">
        {weeks.map((week) => {
          const busy = found.some((r) => week.includes(dayOf(r)));
          return (
            <div key={week[0]} className="grid grid-cols-7 gap-[4px] min-[900px]:gap-sm">
              {week.map((d) => {
                const here = found.filter((r) => dayOf(r) === d);
                const real = d > 0 && d <= length;
                return (
                  <div
                    key={d}
                    className={`relative min-w-0 overflow-hidden rounded-[8px] min-[900px]:rounded-poster ${busy ? 'aspect-[2/3]' : 'h-9'} ${real && !here.length ? 'bg-surfaceAlt/60' : ''}`}
                  >
                    {here.length ? (
                      <div className="flex h-full flex-col gap-[2px]">
                        {here.map((r) => (
                          <MediaLink
                            key={r.item.id}
                            item={r.item}
                            className="group relative min-h-0 flex-1 overflow-hidden"
                          >
                            <Poster item={r.item} className="size-full" />
                            <span className="absolute inset-x-0 bottom-0 hidden bg-black/75 p-sm text-sm font-semibold text-white group-hover:block group-focus-visible:block">
                              {r.item.title}
                              <span className="block truncate text-xs font-normal">{r.line}</span>
                            </span>
                            <span className="sr-only">
                              {r.item.title}, {r.line}, {spoken(r)}
                            </span>
                          </MediaLink>
                        ))}
                        <Day
                          row={here[0]}
                          className="pointer-events-none px-[6px] py-[2px] text-xs min-[900px]:px-[10px] min-[900px]:py-[4px] min-[900px]:text-xl"
                        />
                      </div>
                    ) : real ? (
                      <span
                        className={`absolute top-[6px] left-[8px] text-xs font-semibold tabular-nums min-[900px]:text-sm ${d === today ? 'rounded-full bg-accent px-[7px] text-accentText' : 'text-textMeta'}`}
                      >
                        {d}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {found.length ? null : (
        <p className="mt-md text-textSecondary">Nothing on your lists comes out this month.</p>
      )}
      <ul className="mt-lg flex flex-col gap-xs text-sm min-[900px]:hidden">
        {found.map((r) => (
          <li key={r.item.id}>
            <MediaLink item={r.item} className="flex w-full gap-md py-xs">
              <b className="w-6 tabular-nums">{dayOf(r)}</b>
              <span className="truncate font-semibold">{r.item.title}</span>
              <span className="truncate text-textSecondary">{r.line}</span>
            </MediaLink>
          </li>
        ))}
      </ul>
    </>
  );
}

/** I. The year hung on a line: a column per month, posters hanging from its name. */
export function MonthSkyline({ rows }: { rows: Dated[] }) {
  const [from, setFrom] = useState(thisMonth - 1);
  const months = Array.from({ length: 12 }, (_, i) => from + i);
  return (
    <>
      <div className="mb-md flex items-center justify-end gap-xs">
        <span className="mr-auto text-lg font-bold">
          {nameOf(from, 'short')} {yearOf(from)} – {nameOf(from + 11, 'short')} {yearOf(from + 11)}
        </span>
        <button
          type="button"
          aria-label="Six months back"
          className={plain}
          onClick={() => setFrom(from - 6)}
        >
          ←
        </button>
        <button
          type="button"
          aria-label="Six months on"
          className={plain}
          onClick={() => setFrom(from + 6)}
        >
          →
        </button>
      </div>
      <div className="-mx-screenPadding overflow-x-auto px-screenPadding pb-md">
        <ol className="grid min-w-[1000px] grid-cols-12 items-start gap-sm">
          {months.map((m) => (
            <li key={m} className="flex min-w-0 flex-col gap-sm">
              <h2
                className={`border-t-4 pt-sm text-xl font-bold tracking-tight ${m === thisMonth ? 'border-accent' : inMonth(rows, m).length ? 'border-textPrimary' : 'border-border text-textMeta'}`}
              >
                {nameOf(m, 'short')}
                {m === from || m % 12 === 0 ? (
                  <span className="ml-xs text-xs font-semibold text-textMeta">{yearOf(m)}</span>
                ) : null}
              </h2>
              {inMonth(rows, m).map((r) => (
                <MediaLink key={r.item.id} item={r.item} className="block w-full">
                  <span className="relative block overflow-hidden rounded-[8px]">
                    <Poster item={r.item} className="w-full" />
                    <Day row={r} className="px-[7px] py-[2px] text-sm" />
                  </span>
                  <span className="mt-[3px] block truncate text-xs font-semibold">
                    {r.item.title}
                  </span>
                </MediaLink>
              ))}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
