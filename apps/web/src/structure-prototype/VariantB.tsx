// PROTOTYPE, throwaway: B. Two pages, posters. Artwork leads, controls sit under it (issue #458).
import { useState } from 'react';

import {
  EmptyHome,
  EpisodeCheck,
  facts,
  H1,
  H2,
  Header,
  MarkButton,
  MediaLink,
  Month,
  MoreMenu,
  Other,
  outText,
  plain,
  Poster,
  Progress,
  ring,
  Stars,
  StatusSelect,
  Switch,
  useActions,
  useHome,
  useItems,
  useMediaItem,
  useNav,
  wrap,
} from './parts';
import {
  active,
  airsIn,
  type Dated,
  dateText,
  inView,
  type Item,
  nextUp,
  type Sort,
  sorted,
  sorts,
  store,
  type View,
  viewKeys,
  views,
  whenText,
} from './store';

const lift = 'transition-[filter] group-hover:brightness-110';
const grid = 'grid grid-cols-3 gap-x-md gap-y-lg min-[600px]:grid-cols-4 min-[900px]:grid-cols-6';

export const timelineGroups: [string, (days: number) => boolean][] = [
  ['Just out', (d) => d < 0],
  ['Today and tomorrow', (d) => d === 0 || d === 1],
  ['This week', (d) => d > 1 && d <= 7],
  ['Later', (d) => d > 7],
];

function Home() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q, set } = useNav();
  if (isEmpty) return <EmptyHome />;
  const view = q.view === 'month' ? 'month' : 'list';
  return (
    <>
      <section>
        <H1>Catch up</H1>
        <ul className="-mx-screenPadding mt-md flex snap-x gap-md overflow-x-auto px-screenPadding pb-md">
          {catchUp.map((d) => (
            <li
              key={d.item.id}
              className="group flex w-32 shrink-0 snap-start scroll-ml-screenPadding flex-col min-[900px]:w-40"
            >
              <MediaLink item={d.item} className="block w-full">
                <Poster item={d.item} className={`w-full rounded-poster ${lift}`} />
                <span className="mt-sm block truncate font-semibold">{d.item.title}</span>
                <span className="mb-sm block truncate text-sm text-textSecondary">{d.line}</span>
              </MediaLink>
              <span className="mt-auto">
                <MarkButton item={d.item} wide />
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-xl">
        <div className="mb-md flex items-center justify-between">
          <H2>Timeline</H2>
          <Switch
            label="Timeline as"
            options={{ list: 'List', month: 'Month' }}
            value={view}
            pick={(v) => set({ view: v })}
          />
        </div>
        {view === 'month' ? (
          <Month rows={dated} />
        ) : (
          <div className="grid gap-lg min-[900px]:grid-cols-4">
            {timelineGroups.map(([name, has]) => (
              <TimelineColumn key={name} name={name} rows={timeline.filter((d) => has(d.days))} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function TimelineColumn({ name, rows }: { name: string; rows: Dated[] }) {
  return (
    <div className="border-t-2 border-border pt-sm">
      <h3 className="mb-sm text-sm font-bold">{name}</h3>
      {rows.length ? null : <p className="text-sm text-textMeta">Nothing</p>}
      <ul className="flex flex-col gap-md">
        {rows.map((d) => (
          <li key={d.item.id} className="group">
            <MediaLink item={d.item} className="flex w-full gap-sm">
              <Poster item={d.item} className={`w-16 rounded-[8px] ${lift}`} />
              <span className="min-w-0 text-sm">
                <span className="block font-semibold text-accentInk">{whenText(d.days)}</span>
                <span className="block font-semibold">{d.item.title}</span>
                <span className="line-clamp-2 text-textSecondary">{d.line}</span>
              </span>
            </MediaLink>
            {d.days <= 0 ? (
              <div className="mt-xs">
                <MarkButton item={d.item} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PosterCard({ item, note }: { item: Item; note: React.ReactNode }) {
  return (
    <li className="group min-w-0">
      <MediaLink item={item} className="block w-full">
        <Poster item={item} className={`w-full rounded-poster ${lift}`} />
      </MediaLink>
      <div className="mt-xs flex items-start">
        <div className="min-w-0 flex-1 pt-xs">
          <p className="truncate text-sm font-semibold">{item.title}</p>
          <p className="truncate text-sm text-textSecondary">{note}</p>
        </div>
        <MoreMenu item={item} status />
      </div>
    </li>
  );
}

function Watchlist() {
  const items = useItems();
  const watching = sorted(active(items, 'watching'), 'touched');
  const plan = sorted(active(items, 'plan_to_watch'), 'touched');
  return (
    <>
      <H1>Now watching</H1>
      <ul className="mt-md grid gap-md min-[600px]:grid-cols-2 min-[1000px]:grid-cols-3">
        {watching.map((i) => {
          const next = nextUp(i);
          return (
            <li
              key={i.id}
              className="group flex gap-md rounded border border-border bg-surface p-md"
            >
              <MediaLink item={i} className="shrink-0 self-start">
                <Poster item={i} className={`w-20 rounded-[8px] ${lift}`} />
              </MediaLink>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start">
                  <MediaLink
                    item={i}
                    className="min-w-0 flex-1 truncate pt-[6px] font-bold hover:underline"
                  />
                  <MoreMenu item={i} status />
                </div>
                <p className="truncate text-sm text-textSecondary">{next?.line ?? 'Up to date'}</p>
                {next && next.days > 0 ? (
                  <p className="text-sm font-semibold text-accentInk">{whenText(next.days)}</p>
                ) : (
                  <div className="mt-xs">
                    <MarkButton item={i} />
                  </div>
                )}
                <div className="mt-auto pt-sm">
                  <Progress item={i} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <section className="mt-xl">
        <H2 note={plan.length}>Plan to watch</H2>
        <ul className={`${grid} mt-md`}>
          {plan.map((i) => (
            <PosterCard
              key={i.id}
              item={i}
              note={(i.outIn ?? 0) > 0 ? outText(i.outIn ?? 0) : `${i.kind} · ${i.year}`}
            />
          ))}
        </ul>
      </section>
    </>
  );
}

function Library() {
  const items = useItems();
  const { q, set } = useNav();
  const view = (q.status as View) ?? 'completed';
  const sort = (q.sort as Sort) ?? 'touched';
  const rows = sorted(inView(items, view), sort);
  return (
    <>
      <H1>Library</H1>
      <fieldset className="mt-md grid grid-cols-3 gap-sm min-[900px]:grid-cols-6">
        <legend className="sr-only">Show</legend>
        {viewKeys.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => set({ status: v })}
            className={`cursor-pointer rounded border p-md text-left ${ring} ${view === v ? 'border-textPrimary bg-surface' : 'border-border hover:bg-surfaceAlt'}`}
          >
            <span className="block text-2xl font-bold tabular-nums">{inView(items, v).length}</span>
            <span className="text-sm font-semibold text-textSecondary">{views[v].name}</span>
          </button>
        ))}
      </fieldset>
      <label className="mt-lg flex items-center justify-end gap-sm text-sm font-semibold">
        Sort by
        <select
          value={sort}
          onChange={(e) => set({ sort: e.target.value })}
          className="h-9 rounded-[10px] border border-controlBorder bg-surface px-sm"
        >
          {(['touched', 'title', 'year', 'rating'] as const).map((key) => (
            <option key={key} value={key}>
              {sorts[key]}
            </option>
          ))}
        </select>
      </label>
      <ul className={`${grid} mt-md`}>
        {rows.map((i) => (
          <PosterCard
            key={i.id}
            item={i}
            note={
              <>
                <Stars item={i} />
                {view === 'all' ? ` · ${i.entry ? views[i.entry.status].name : ''}` : ''}
                {i.entry?.paused && view !== 'paused' ? ' · Paused' : ''}
              </>
            }
          />
        ))}
      </ul>
      {rows.length ? null : <p className="text-textSecondary">Nothing here.</p>}
    </>
  );
}

function Media() {
  const item = useMediaItem();
  const { remove, dialog } = useActions(item);
  const { entry } = item;
  const starts = item.seasons.map((_, s) => item.seasons.slice(0, s).flat().length);
  const current = Math.max(
    0,
    starts.findLastIndex((from) => (entry?.watched ?? 0) >= from),
  );
  const [picked, setPicked] = useState<number | null>(null);
  const s = Math.min(picked ?? current, item.seasons.length - 1);
  return (
    <>
      <div className="relative -mx-screenPadding -mt-xl overflow-hidden bg-[#1b1714] px-screenPadding py-xl text-white min-[900px]:mx-0 min-[900px]:mt-0 min-[900px]:rounded">
        {item.poster ? (
          <img
            src={item.poster}
            alt=""
            className="absolute inset-0 size-full scale-125 object-cover opacity-35 blur-2xl"
          />
        ) : null}
        <div className="relative flex flex-col gap-lg min-[600px]:flex-row min-[600px]:items-end">
          <Poster item={item} className="w-36 rounded-poster shadow-lg min-[900px]:w-52" />
          <div className="min-w-0">
            <h1 className="text-3xl font-bold tracking-tight min-[900px]:text-4xl">{item.title}</h1>
            <p className="mt-xs font-semibold text-white/80">{facts(item)}</p>
            <p className="mt-md max-w-[60ch] leading-relaxed text-white/85">
              {item.overview || 'No synopsis.'}
            </p>
          </div>
        </div>
      </div>
      <div className="mt-lg flex flex-wrap items-center gap-md border-b border-border pb-lg">
        <StatusSelect item={item} />
        {entry ? (
          <>
            <MarkButton item={item} />
            <Stars item={item} edit />
            <button type="button" className={plain}>
              Add notes
            </button>
            {entry.status === 'watching' || entry.status === 'plan_to_watch' ? (
              <button
                type="button"
                onClick={() => store.change(item.id, { paused: !entry.paused })}
                className={plain}
              >
                {entry.paused ? 'Resume' : 'Pause'}
              </button>
            ) : null}
            <button type="button" onClick={remove} className={`${plain} text-danger`}>
              Remove
            </button>
          </>
        ) : null}
      </div>
      {item.seasons.length ? (
        <section className="mt-lg">
          <div className="flex items-center gap-xs overflow-x-auto pb-xs">
            {item.seasons.map((season, n) => {
              const seen = Math.min(season.length, Math.max(0, (entry?.watched ?? 0) - starts[n]));
              return (
                <button
                  // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
                  key={n}
                  type="button"
                  aria-pressed={n === s}
                  onClick={() => setPicked(n)}
                  className={`shrink-0 cursor-pointer rounded-full border px-md py-[6px] text-sm font-semibold ${ring} ${n === s ? 'border-textPrimary' : 'border-border text-textSecondary'}`}
                >
                  Season {n + 1}{' '}
                  <span className="text-textMeta">
                    {seen}/{season.length}
                  </span>
                </button>
              );
            })}
          </div>
          <ul className="mt-md gap-x-xl min-[900px]:columns-2">
            {item.seasons[s].map((name, e) => (
              <li
                key={`${e}-${name}`}
                className="flex break-inside-avoid items-center gap-md border-b border-border py-sm"
              >
                <span className="w-6 text-textMeta tabular-nums">{e + 1}</span>
                <span className="min-w-0 flex-1">
                  {name}
                  <span className="block text-xs text-textMeta">
                    {dateText(airsIn(item, starts[s] + e))}
                  </span>
                </span>
                <EpisodeCheck item={item} index={starts[s] + e} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {dialog}
    </>
  );
}

const pages: Record<string, () => React.ReactNode> = {
  home: Home,
  watchlist: Watchlist,
  library: Library,
  media: Media,
};
export function VariantB() {
  const { page, q } = useNav();
  const Page = pages[page] ?? Other;
  return (
    <>
      <Header
        links={[
          ['watchlist', 'Watchlist'],
          ['library', 'Library'],
          ['friends', 'Friends'],
          ['recommendations', 'Recommendations'],
        ]}
      />
      <main className={`${wrap} py-xl`}>
        <Page key={page + (q.id ?? '')} />
      </main>
    </>
  );
}
