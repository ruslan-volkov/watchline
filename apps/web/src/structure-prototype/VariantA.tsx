// PROTOTYPE, throwaway: A. Two pages, tables. Everything is a row with columns (issue #458).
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
  store,
  total,
  touchedText,
  tracked,
  type View,
  viewKeys,
  views,
  whenText,
} from './store';

const line = 'border-b border-border hover:bg-surfaceAlt';

function HomeRow({ d, when }: { d: Dated; when: string }) {
  return (
    <li className={`flex items-center gap-md py-sm min-[900px]:gap-lg ${line}`}>
      <span className="hidden w-28 shrink-0 text-sm font-semibold text-textMeta min-[900px]:block">
        {when}
      </span>
      <Poster item={d.item} className="w-12 rounded-[8px]" />
      <div className="min-w-0 flex-1 min-[900px]:flex min-[900px]:items-center min-[900px]:gap-lg">
        <MediaLink
          item={d.item}
          className="block max-w-full truncate font-semibold hover:underline min-[900px]:w-72"
        />
        <p className="truncate text-sm text-textSecondary">
          <span className="min-[900px]:hidden">{when} · </span>
          {d.line}
        </p>
      </div>
      <MarkButton item={d.item} />
    </li>
  );
}

function Home() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q, set } = useNav();
  const [all, setAll] = useState(false);
  if (isEmpty) return <EmptyHome />;
  const view = q.view === 'month' ? 'month' : 'list';
  return (
    <>
      <H1>Home</H1>
      <section className="mt-lg">
        <H2 note={catchUp.length}>Catch up</H2>
        <ul className="mt-sm border-t border-border">
          {catchUp.slice(0, all ? undefined : 5).map((d) => (
            <HomeRow key={d.item.id} d={d} when={dateText(d.days)} />
          ))}
        </ul>
        {catchUp.length > 5 ? (
          <button type="button" onClick={() => setAll(!all)} className={`${plain} mt-md`}>
            {all ? 'Show fewer' : `Show all ${catchUp.length}`}
          </button>
        ) : null}
      </section>
      <section className="mt-xl">
        <div className="mb-sm flex items-center justify-between">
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
          <ul className="border-t border-border">
            {timeline.map((d) => (
              <HomeRow key={d.item.id} d={d} when={whenText(d.days)} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

const cell = 'py-sm pr-md align-middle';
const wideOnly = 'hidden min-[900px]:table-cell';
const head = 'py-sm pr-md text-left text-sm font-semibold text-textMeta';

function TitleCell({ item, note }: { item: Item; note: string }) {
  return (
    <td className={`${cell} w-full max-w-0 min-[900px]:w-auto min-[900px]:max-w-72`}>
      <MediaLink item={item} className="flex w-full items-center gap-md">
        <Poster item={item} className="w-10 rounded-[6px]" />
        <span className="min-w-0">
          <span className="block truncate font-semibold hover:underline">{item.title}</span>
          <span className="block truncate text-sm text-textSecondary min-[900px]:hidden">
            {note}
          </span>
        </span>
      </MediaLink>
    </td>
  );
}

function Watchlist() {
  const items = useItems();
  const watching = sorted(active(items, 'watching'), 'touched');
  const plan = sorted(active(items, 'plan_to_watch'), 'touched');
  return (
    <>
      <H1>Watchlist</H1>
      <section className="mt-lg">
        <H2 note={watching.length}>Now watching</H2>
        <table className="mt-sm w-full table-auto">
          <thead
            className={`border-b border-border ${wideOnly.replace('table-cell', 'table-header-group')}`}
          >
            <tr>
              {['Title', 'Next episode', 'Airs', 'Progress', 'Status', ''].map((h) => (
                <th key={h} scope="col" className={head}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {watching.map((i) => {
              const next = nextUp(i);
              return (
                <tr key={i.id} className={line}>
                  <TitleCell item={i} note={next ? next.line : 'Up to date'} />
                  <td className={`${cell} ${wideOnly} max-w-56 truncate text-sm`}>
                    {next?.line ?? 'Up to date'}
                  </td>
                  <td
                    className={`${cell} ${wideOnly} text-sm whitespace-nowrap text-textSecondary`}
                  >
                    {next ? (next.days < -14 ? dateText(next.days) : whenText(next.days)) : '–'}
                  </td>
                  <td className={`${cell} ${wideOnly} w-36`}>
                    <Progress item={i} />
                  </td>
                  <td className={`${cell} ${wideOnly}`}>
                    <StatusSelect item={i} />
                  </td>
                  <td className="py-sm">
                    <div className="flex items-center justify-end">
                      <MarkButton item={i} />
                      <span className="hidden min-[900px]:block">
                        <MoreMenu item={i} />
                      </span>
                      <span className="min-[900px]:hidden">
                        <MoreMenu item={i} status />
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="mt-xl">
        <H2 note={plan.length}>Plan to watch</H2>
        <table className="mt-sm w-full">
          <thead
            className={`border-b border-border ${wideOnly.replace('table-cell', 'table-header-group')}`}
          >
            <tr>
              {['Title', 'Type', 'Genres', 'Out', 'Added', 'Status', ''].map((h) => (
                <th key={h} scope="col" className={head}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plan.map((i) => (
              <tr key={i.id} className={line}>
                <TitleCell item={i} note={`${i.kind} · ${outText(i.outIn ?? 0)}`} />
                <td className={`${cell} ${wideOnly} text-sm`}>{i.kind}</td>
                <td className={`${cell} ${wideOnly} text-sm text-textSecondary`}>
                  {i.genres.slice(0, 2).join(', ')}
                </td>
                <td className={`${cell} ${wideOnly} text-sm whitespace-nowrap`}>
                  {dateText(i.outIn ?? 0)}
                </td>
                <td className={`${cell} ${wideOnly} text-sm whitespace-nowrap text-textSecondary`}>
                  {touchedText(i.entry?.touched ?? 0)}
                </td>
                <td className={`${cell} ${wideOnly}`}>
                  <StatusSelect item={i} />
                </td>
                <td className="py-sm">
                  <span className="hidden min-[900px]:block">
                    <MoreMenu item={i} />
                  </span>
                  <span className="min-[900px]:hidden">
                    <MoreMenu item={i} status />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

const columns: [Sort, string][] = [
  ['title', 'Title'],
  ['year', 'Year'],
  ['status', 'Status'],
  ['progress', 'Progress'],
  ['rating', 'Rating'],
  ['touched', 'Last change'],
];

function Library() {
  const items = useItems();
  const { q, set } = useNav();
  const view = (q.status as View) ?? 'all';
  const sort = (q.sort as Sort) ?? 'touched';
  const reversed = q.order === 'reversed';
  const rows = sorted(inView(items, view), sort, reversed);
  const done = inView(items, 'completed');
  const rated = done.filter((i) => i.entry?.rating);
  const counters = [
    [done.filter((i) => i.kind === 'Movie').length, 'movies'],
    [done.filter((i) => i.kind === 'Series').length, 'series'],
    [
      tracked(items).reduce((n, i) => n + (i.kind === 'Series' ? (i.entry?.watched ?? 0) : 0), 0),
      'episodes',
    ],
    [
      rated.length
        ? (rated.reduce((n, i) => n + (i.entry?.rating ?? 0), 0) / rated.length).toFixed(1)
        : '–',
      'average rating',
    ],
  ];
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-lg gap-y-xs">
        <H1>Library</H1>
        <p className="flex flex-wrap gap-x-md text-sm text-textSecondary">
          {counters.map(([n, name]) => (
            <span key={name}>
              <b className="text-textPrimary">{n}</b> {name}
            </span>
          ))}
        </p>
      </div>
      <div className="mt-md flex gap-xs overflow-x-auto pb-xs">
        {viewKeys.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => set({ status: v })}
            className={`shrink-0 cursor-pointer rounded-full border px-md py-[6px] text-sm font-semibold ${ring} ${view === v ? 'border-textPrimary' : 'border-border text-textSecondary hover:text-textPrimary'} ${v === 'paused' ? 'ml-md' : ''}`}
          >
            {views[v].name} <span className="text-textMeta">{inView(items, v).length}</span>
          </button>
        ))}
      </div>
      <label className="mt-sm flex items-center gap-sm text-sm font-semibold min-[900px]:hidden">
        Sort by
        <select
          value={sort}
          onChange={(e) => set({ sort: e.target.value, order: '' })}
          className="h-9 rounded-[10px] border border-controlBorder bg-surface px-sm"
        >
          {columns.map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <table className="mt-sm w-full">
        <thead
          className={`border-b border-border ${wideOnly.replace('table-cell', 'table-header-group')}`}
        >
          <tr>
            {columns.map(([key, name]) => (
              <th
                key={key}
                scope="col"
                aria-sort={sort === key ? (reversed ? 'descending' : 'ascending') : undefined}
                className={head}
              >
                <button
                  type="button"
                  onClick={() =>
                    set({ sort: key, order: sort === key && !reversed ? 'reversed' : '' })
                  }
                  className={`cursor-pointer hover:text-textPrimary ${ring} ${sort === key ? 'text-textPrimary' : ''}`}
                >
                  {name} {sort === key ? (reversed ? '↑' : '↓') : ''}
                </button>
              </th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id} className={line}>
              <TitleCell
                item={i}
                note={[
                  i.kind,
                  i.year,
                  i.entry?.rating ? `★ ${i.entry.rating}` : null,
                  i.entry?.paused ? 'Paused' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
              <td className={`${cell} ${wideOnly} text-sm`}>{i.year}</td>
              <td className={cell}>
                <span className="flex items-center gap-sm">
                  <StatusSelect item={i} />
                  {i.entry?.paused ? (
                    <span className="hidden text-sm font-semibold text-textMeta min-[900px]:inline">
                      Paused
                    </span>
                  ) : null}
                </span>
              </td>
              <td className={`${cell} ${wideOnly} w-36`}>
                <Progress item={i} />
              </td>
              <td className={`${cell} ${wideOnly}`}>
                <Stars item={i} />
              </td>
              <td className={`${cell} ${wideOnly} text-sm whitespace-nowrap text-textSecondary`}>
                {touchedText(i.entry?.touched ?? 0)}
              </td>
              <td className="py-sm">
                <MoreMenu item={i} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length ? null : <p className="mt-lg text-textSecondary">Nothing here.</p>}
    </>
  );
}

function Media() {
  const item = useMediaItem();
  const { remove, dialog } = useActions(item);
  const { entry } = item;
  const [open, setOpen] = useState<Record<number, boolean>>({});
  let start = 0;
  return (
    <div className="grid gap-lg min-[900px]:grid-cols-[240px_1fr] min-[900px]:gap-xl">
      <aside className="flex gap-lg min-[900px]:sticky min-[900px]:top-24 min-[900px]:flex-col min-[900px]:self-start">
        <Poster item={item} className="w-28 self-start rounded-poster min-[900px]:w-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-md">
          <StatusSelect item={item} className="w-full" />
          {entry ? (
            <>
              <Stars item={item} edit />
              <div className="flex flex-wrap gap-sm">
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
              </div>
            </>
          ) : null}
        </div>
      </aside>
      <div className="min-w-0">
        <H1>{item.title}</H1>
        <p className="mt-xs text-sm font-semibold text-textMeta">{facts(item)}</p>
        <p className="mt-xs text-sm text-textSecondary">{item.genres.join(', ')}</p>
        <p className="mt-md max-w-[65ch] leading-relaxed text-textSecondary">
          {item.overview || 'No synopsis.'}
        </p>
        {item.seasons.length ? (
          <section className="mt-xl">
            <H2>Seasons</H2>
            {entry ? (
              <div className="mt-sm">
                <Progress item={item} />
              </div>
            ) : null}
            {item.seasons.map((season, s) => {
              const from = start;
              start += season.length;
              const seen = Math.min(season.length, Math.max(0, (entry?.watched ?? 0) - from));
              const current =
                (entry?.watched ?? 0) >= from && (entry?.watched ?? 0) < from + season.length;
              const isOpen = open[s] ?? current;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
                <div key={s} className="border-b border-border">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen({ ...open, [s]: !isOpen })}
                    className={`flex w-full cursor-pointer items-center gap-sm py-md font-bold ${ring}`}
                  >
                    <span aria-hidden="true" className="w-4 text-textMeta">
                      {isOpen ? '▾' : '▸'}
                    </span>
                    Season {s + 1}
                    <span className="ml-auto text-sm font-semibold text-textMeta">
                      {seen}/{season.length}
                    </span>
                  </button>
                  {isOpen
                    ? season.map((name, e) => (
                        <div
                          key={`${e}-${name}`}
                          className="flex items-center gap-md rounded-[8px] px-sm py-sm hover:bg-surfaceAlt"
                        >
                          <span className="w-6 text-textMeta tabular-nums">{e + 1}</span>
                          <span className="min-w-0 flex-1">{name}</span>
                          <span className="text-xs text-textMeta">
                            {dateText(airsIn(item, from + e))}
                          </span>
                          <EpisodeCheck item={item} index={from + e} />
                        </div>
                      ))
                    : null}
                </div>
              );
            })}
            <p className="mt-sm text-sm text-textMeta">{total(item)} episodes</p>
          </section>
        ) : null}
      </div>
      {dialog}
    </div>
  );
}

const pages: Record<string, () => React.ReactNode> = {
  home: Home,
  watchlist: Watchlist,
  library: Library,
  media: Media,
};
export function VariantA() {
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
