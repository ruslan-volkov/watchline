// PROTOTYPE, throwaway: round 2 of issue #458. The Timeline leads Home; Catch-up steps back, more
// from D to F: a side column, a strip of small posters, one closed line.
import { useState } from 'react';

import {
  EmptyHome,
  H1,
  H2,
  MarkButton,
  MediaLink,
  Month,
  plain,
  Poster,
  Progress,
  ring,
  Switch,
  useHome,
  useNav,
} from './parts';
import { MonthShelves, MonthSkyline, MonthWall } from './Months';
import { type Dated, whenText } from './store';
import { TimelineColumn, timelineGroups } from './VariantB';

function Heading() {
  const { q, set } = useNav();
  return (
    <div className="mb-md flex items-center justify-between">
      <H1>Timeline</H1>
      <Switch
        label="Timeline as"
        options={{ list: 'List', month: 'Month' }}
        value={q.view === 'month' ? 'month' : 'list'}
        pick={(view) => set({ view })}
      />
    </div>
  );
}

function SmallRow({ d }: { d: Dated }) {
  return (
    <li className="flex items-center gap-sm border-b border-border py-sm">
      <Poster item={d.item} className="w-9 rounded-[6px]" />
      <div className="min-w-0 flex-1">
        <MediaLink
          item={d.item}
          className="block max-w-full truncate text-sm font-semibold hover:underline"
        />
        <p className="truncate text-xs text-textSecondary">{d.line}</p>
      </div>
      <MarkButton item={d.item} />
    </li>
  );
}

/** D. What is out now as cards, what comes next as rows, Catch-up in a narrow side column. */
export const HomeDPlain = () => <HomeD />;
/** The pick: the year line on a desktop, the shelves below 900px. */
const MonthBoth = ({ rows }: { rows: Dated[] }) => (
  <>
    <div className="hidden min-[900px]:block">
      <MonthSkyline rows={rows} />
    </div>
    <div className="min-[900px]:hidden">
      <MonthShelves rows={rows} />
    </div>
  </>
);
export const HomeJ = () => <HomeD month={MonthBoth} />;
export const HomeG = () => <HomeD month={MonthShelves} />;
export const HomeH = () => <HomeD month={MonthWall} />;
export const HomeI = () => <HomeD month={MonthSkyline} />;
export function HomeD({ month: MonthView }: { month?: (p: { rows: Dated[] }) => React.ReactNode }) {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q } = useNav();
  const [all, setAll] = useState(false);
  if (isEmpty) return <EmptyHome />;
  const out = timeline.filter((d) => d.days <= 0).reverse();
  const next = timeline.filter((d) => d.days > 0);
  if (MonthView && q.view === 'month')
    return (
      <>
        <Heading />
        <MonthView rows={dated} />
      </>
    );
  return (
    <div className="grid gap-xl min-[900px]:grid-cols-[1fr_280px]">
      <section className="min-w-0">
        <Heading />
        {q.view === 'month' ? (
          <Month rows={dated} />
        ) : (
          <>
            <h2 className="mb-sm text-sm font-bold text-textMeta">Out now</h2>
            <ul className="grid gap-md min-[600px]:grid-cols-2">
              {out.map((d) => (
                <li
                  key={d.item.id}
                  className="flex gap-md rounded border border-border bg-surface p-md"
                >
                  <MediaLink item={d.item} className="shrink-0 self-start">
                    <Poster item={d.item} className="w-24 rounded-[8px]" />
                  </MediaLink>
                  <div className="flex min-w-0 flex-1 flex-col items-start">
                    <p className="text-sm font-bold text-accentInk">{whenText(d.days)}</p>
                    <MediaLink
                      item={d.item}
                      className="max-w-full truncate text-lg font-bold hover:underline"
                    />
                    <p className="mb-sm max-w-full truncate text-sm text-textSecondary">{d.line}</p>
                    <MarkButton item={d.item} />
                    {d.item.kind === 'Series' ? (
                      <div className="mt-auto w-full pt-sm">
                        <Progress item={d.item} />
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {out.length ? null : <p className="text-textSecondary">Nothing new right now.</p>}
            <h2 className="mt-xl mb-sm text-sm font-bold text-textMeta">Coming up</h2>
            <ul className="border-t border-border">
              {next.map((d) => (
                <li key={d.item.id} className="border-b border-border hover:bg-surfaceAlt">
                  <MediaLink item={d.item} className="flex w-full items-center gap-md py-sm">
                    <span className="w-24 shrink-0 text-sm font-semibold text-textMeta">
                      {whenText(d.days)}
                    </span>
                    <Poster item={d.item} className="w-12 rounded-[8px]" />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{d.item.title}</span>
                      <span className="block truncate text-sm text-textSecondary">{d.line}</span>
                    </span>
                  </MediaLink>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      {catchUp.length ? (
        <section className="min-w-0 min-[900px]:pt-[6px]">
          <H2 note={catchUp.length}>Catch up</H2>
          <ul className="mt-sm">
            {catchUp.slice(0, all ? undefined : 4).map((d) => (
              <SmallRow key={d.item.id} d={d} />
            ))}
          </ul>
          {catchUp.length > 4 ? (
            <button
              type="button"
              onClick={() => setAll(!all)}
              className={`mt-md cursor-pointer text-sm font-semibold text-accentInk ${ring}`}
            >
              {all ? 'Show fewer' : `Show all ${catchUp.length}`}
            </button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

/** E. The Timeline in four columns of time, Catch-up as a strip of small posters under it. */
export function HomeE() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q } = useNav();
  if (isEmpty) return <EmptyHome />;
  return (
    <>
      <Heading />
      {q.view === 'month' ? (
        <Month rows={dated} />
      ) : (
        <div className="grid gap-lg min-[900px]:grid-cols-4">
          {timelineGroups.map(([name, has]) => (
            <TimelineColumn key={name} name={name} rows={timeline.filter((d) => has(d.days))} />
          ))}
        </div>
      )}
      {catchUp.length ? (
        <section className="mt-xl border-t border-border pt-lg">
          <H2 note={catchUp.length}>Catch up</H2>
          <ul className="-mx-screenPadding mt-sm flex gap-md overflow-x-auto px-screenPadding pb-md">
            {catchUp.map((d) => (
              <li key={d.item.id} className="w-20 shrink-0">
                <MediaLink item={d.item} className="block w-full">
                  <Poster item={d.item} className="w-full rounded-[8px]" />
                  <span className="mt-xs block truncate text-xs font-semibold">{d.item.title}</span>
                </MediaLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

/** F. The Timeline as one row of large posters in date order, Catch-up closed on one line. */
export function HomeF() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q } = useNav();
  const [open, setOpen] = useState(false);
  if (isEmpty) return <EmptyHome />;
  return (
    <>
      <Heading />
      {q.view === 'month' ? (
        <Month rows={dated} />
      ) : (
        <ul className="-mx-screenPadding flex gap-lg overflow-x-auto px-screenPadding pb-md">
          {timeline.map((d) => (
            <li key={d.item.id} className="flex w-40 shrink-0 flex-col min-[900px]:w-52">
              <p
                className={`mb-sm border-t-2 pt-sm text-sm font-bold ${d.days === 0 ? 'border-accent text-accentInk' : 'border-border text-textMeta'}`}
              >
                {whenText(d.days)}
              </p>
              <MediaLink item={d.item} className="block w-full">
                <Poster item={d.item} className="w-full rounded-poster" />
                <span className="mt-sm block truncate font-semibold">{d.item.title}</span>
                <span className="mb-sm block truncate text-sm text-textSecondary">{d.line}</span>
              </MediaLink>
              <MarkButton item={d.item} wide />
            </li>
          ))}
        </ul>
      )}
      {catchUp.length ? (
        <section className="mt-lg border-y border-border py-md">
          <div className="flex items-center justify-between gap-md">
            <H2 note={catchUp.length}>Catch up</H2>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className={plain}
            >
              {open ? 'Hide' : 'Show'}
            </button>
          </div>
          {open ? (
            <ul className="mt-sm grid gap-x-lg min-[900px]:grid-cols-3">
              {catchUp.map((d) => (
                <SmallRow key={d.item.id} d={d} />
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
