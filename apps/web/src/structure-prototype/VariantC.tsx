// PROTOTYPE, throwaway: C. One Lists page with views, two-column pages (issue #458).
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
  dateText,
  episodeAt,
  inView,
  type Item,
  nextUp,
  type Sort,
  sorted,
  sorts,
  store,
  touchedText,
  whenText,
} from './store';

function Home() {
  const { catchUp, timeline, dated, isEmpty } = useHome();
  const { q, set } = useNav();
  if (isEmpty) return <EmptyHome />;
  const month = q.view === 'month';
  const toggle = (
    <Switch
      label="Timeline as"
      options={{ list: 'List', month: 'Month' }}
      value={month ? 'month' : 'list'}
      pick={(v) => set({ view: v })}
    />
  );
  const [first, ...rest] = catchUp;
  const catchUpPart = (
    <section className="min-w-0">
      <H1>Catch up</H1>
      {first ? (
        <div className="mt-md flex gap-lg rounded border border-border bg-surface p-lg">
          <MediaLink item={first.item} className="shrink-0 self-start">
            <Poster item={first.item} className="w-28 rounded-poster min-[900px]:w-36" />
          </MediaLink>
          <div className="flex min-w-0 flex-1 flex-col items-start gap-xs">
            <MediaLink item={first.item} className="text-xl font-bold hover:underline" />
            <p className="text-textSecondary">{first.line}</p>
            <p className="line-clamp-3 text-sm text-textMeta">{first.item.overview}</p>
            <div className="mt-auto flex w-full flex-wrap items-center gap-md pt-sm">
              <MarkButton item={first.item} />
              <span className="min-w-28 flex-1">
                <Progress item={first.item} />
              </span>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-md text-textSecondary">You're all caught up.</p>
      )}
      <ul className="mt-md grid gap-x-lg min-[1000px]:grid-cols-2">
        {rest.map((d) => (
          <li
            key={d.item.id}
            className="flex items-center gap-md rounded-[12px] border-b border-border py-sm hover:bg-surfaceAlt"
          >
            <Poster item={d.item} className="w-12 rounded-[8px]" />
            <div className="min-w-0 flex-1">
              <MediaLink
                item={d.item}
                className="block max-w-full truncate font-semibold hover:underline"
              />
              <p className="truncate text-sm text-textSecondary">{d.line}</p>
            </div>
            <MarkButton item={d.item} />
          </li>
        ))}
      </ul>
    </section>
  );
  if (month)
    return (
      <>
        <div className="mb-md flex items-center justify-between">
          <H1>Timeline</H1>
          {toggle}
        </div>
        <Month rows={dated} />
        <div className="mt-xl">{catchUpPart}</div>
      </>
    );
  return (
    <div className="grid gap-xl min-[900px]:grid-cols-[1fr_300px]">
      {catchUpPart}
      <section className="min-w-0">
        <div className="flex items-center justify-between">
          <H2>Timeline</H2>
          {toggle}
        </div>
        <ol className="mt-md border-l-2 border-border">
          {timeline.map((d) => (
            <li
              key={d.item.id}
              className={`relative pb-lg pl-lg before:absolute before:top-[5px] before:-left-[7px] before:size-3 before:rounded-full ${d.days === 0 ? 'before:bg-accent' : 'before:bg-border'}`}
            >
              <p
                className={`text-sm font-bold ${d.days === 0 ? 'text-accentInk' : 'text-textMeta'}`}
              >
                {whenText(d.days)}
              </p>
              <MediaLink
                item={d.item}
                className="block max-w-full truncate font-semibold hover:underline"
              />
              <p className="truncate text-sm text-textSecondary">{d.line}</p>
              {d.days <= 0 ? (
                <div className="mt-xs">
                  <MarkButton item={d.item} />
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

type ListKey = 'now' | 'plan' | 'completed' | 'dropped' | 'paused' | 'all';
const lists: Record<ListKey, { name: string; of: (items: Item[]) => Item[] }> = {
  now: { name: 'Now watching', of: (i) => active(i, 'watching') },
  plan: { name: 'Plan to watch', of: (i) => active(i, 'plan_to_watch') },
  completed: { name: 'Completed', of: (i) => inView(i, 'completed') },
  dropped: { name: 'Dropped', of: (i) => inView(i, 'dropped') },
  paused: { name: 'Paused', of: (i) => inView(i, 'paused') },
  all: { name: 'Everything', of: (i) => inView(i, 'all') },
};
/** Each view shows only the columns that mean something in it. */
const columnsOf: Record<ListKey, ('next' | 'progress' | 'year' | 'rating' | 'touched')[]> = {
  now: ['next', 'progress'],
  plan: ['year', 'touched'],
  completed: ['year', 'rating', 'touched'],
  dropped: ['progress', 'rating', 'touched'],
  paused: ['progress', 'touched'],
  all: ['year', 'progress', 'rating', 'touched'],
};
const columnNames = {
  next: 'Next episode',
  progress: 'Progress',
  year: 'Year',
  rating: 'Rating',
  touched: 'Last change',
};

function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const list = (q.list as ListKey) ?? 'now';
  const sort = (q.sort as Sort) ?? 'touched';
  const as = q.as === 'posters' ? 'posters' : 'table';
  const rows = sorted(lists[list].of(items), sort);
  const columns = columnsOf[list];
  return (
    <div className="grid gap-lg min-[1100px]:grid-cols-[190px_1fr] min-[1100px]:gap-xl">
      <nav
        aria-label="Lists"
        className="-mx-screenPadding flex gap-xs overflow-x-auto px-screenPadding min-[1100px]:sticky min-[1100px]:top-24 min-[1100px]:mx-0 min-[1100px]:flex-col min-[1100px]:self-start min-[1100px]:px-0"
      >
        {(Object.keys(lists) as ListKey[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-current={list === key ? 'page' : undefined}
            onClick={() => set({ list: key, sort: '' })}
            className={`flex shrink-0 cursor-pointer justify-between gap-sm rounded-[10px] px-md py-sm font-semibold ${ring} ${list === key ? 'bg-surfaceAlt text-textPrimary' : 'text-textSecondary hover:text-textPrimary'}`}
          >
            {lists[key].name}
            <span className="text-textMeta tabular-nums">{lists[key].of(items).length}</span>
          </button>
        ))}
      </nav>
      <div className="min-w-0">
        <div className="mb-md flex flex-wrap items-center gap-md">
          <span className="flex-1">
            <H1>{lists[list].name}</H1>
          </span>
          <label className="flex items-center gap-sm text-sm font-semibold">
            Sort by
            <select
              value={sort}
              onChange={(e) => set({ sort: e.target.value })}
              className="h-9 rounded-[10px] border border-controlBorder bg-surface px-sm"
            >
              {(Object.keys(sorts) as Sort[]).map((key) => (
                <option key={key} value={key}>
                  {sorts[key]}
                </option>
              ))}
            </select>
          </label>
          <Switch
            label="Show as"
            options={{ table: 'Table', posters: 'Posters' }}
            value={as}
            pick={(v) => set({ as: v })}
          />
        </div>
        {as === 'posters' ? (
          <ul className="grid grid-cols-3 gap-x-md gap-y-lg min-[900px]:grid-cols-5">
            {rows.map((i) => (
              <li key={i.id} className="min-w-0">
                <MediaLink item={i} className="block w-full">
                  <Poster item={i} className="w-full rounded-poster" />
                </MediaLink>
                <div className="flex items-center">
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold">{i.title}</p>
                  <MoreMenu item={i} status />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <table className="w-full">
            <thead className="hidden border-b border-border min-[900px]:table-header-group">
              <tr>
                {['Title', ...columns.map((c) => columnNames[c]), 'Status', ''].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="py-sm pr-md text-left text-sm font-semibold text-textMeta"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className="border-b border-border hover:bg-surfaceAlt">
                  <td className="w-full max-w-0 py-sm pr-md min-[900px]:w-auto min-[900px]:max-w-64">
                    <MediaLink item={i} className="flex w-full items-center gap-md">
                      <Poster item={i} className="w-12 rounded-[8px]" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold hover:underline">
                          {i.title}
                        </span>
                        <span className="block truncate text-sm text-textSecondary">
                          {list === 'now' ? (
                            <span className="min-[900px]:hidden">
                              {nextUp(i)?.line ?? 'Up to date'}
                            </span>
                          ) : null}
                          <span className={list === 'now' ? 'hidden min-[900px]:inline' : ''}>
                            {i.kind}
                            {i.entry?.paused && list === 'all' ? ' · Paused' : ''}
                          </span>
                        </span>
                      </span>
                    </MediaLink>
                  </td>
                  {columns.map((c) => (
                    <td
                      key={c}
                      className="hidden max-w-48 truncate py-sm pr-md text-sm min-[900px]:table-cell"
                    >
                      {c === 'next' ? (nextUp(i)?.line ?? 'Up to date') : null}
                      {c === 'progress' ? <Progress item={i} /> : null}
                      {c === 'year' ? i.year : null}
                      {c === 'rating' ? <Stars item={i} /> : null}
                      {c === 'touched' ? touchedText(i.entry?.touched ?? 0) : null}
                    </td>
                  ))}
                  <td className="hidden py-sm pr-md min-[900px]:table-cell">
                    <StatusSelect item={i} />
                  </td>
                  <td className="py-sm">
                    <div className="flex items-center justify-end">
                      {list === 'now' ? <MarkButton item={i} /> : null}
                      <span className="hidden min-[900px]:block">
                        <MoreMenu item={i} />
                      </span>
                      <span className="min-[900px]:hidden">
                        <MoreMenu item={i} status />
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows.length ? null : <p className="text-textSecondary">Nothing here.</p>}
      </div>
    </div>
  );
}

function Media() {
  const item = useMediaItem();
  const { remove, dialog } = useActions(item);
  const { entry } = item;
  const next = entry ? nextUp(item) : null;
  let index = -1;
  return (
    <div className="grid gap-xl min-[900px]:grid-cols-[1fr_300px]">
      <div className="flex min-w-0 gap-lg min-[900px]:col-start-1">
        <Poster item={item} className="w-24 self-start rounded-poster min-[900px]:w-44" />
        <div className="min-w-0">
          <H1>{item.title}</H1>
          <p className="mt-xs text-sm font-semibold text-textMeta">{facts(item)}</p>
          <p className="mt-md leading-relaxed text-textSecondary">
            {item.overview || 'No synopsis.'}
          </p>
        </div>
      </div>
      <aside className="min-[900px]:sticky min-[900px]:top-24 min-[900px]:col-start-2 min-[900px]:row-span-2 min-[900px]:row-start-1 min-[900px]:self-start">
        <div className="flex flex-col gap-md rounded border border-border bg-surface p-lg">
          <H2>{entry ? 'Your entry' : 'Not on your lists'}</H2>
          <StatusSelect item={item} className="w-full" />
          {entry ? (
            <>
              {item.seasons.length ? <Progress item={item} /> : null}
              {next ? (
                <div className="border-y border-border py-md">
                  <p className="text-sm text-textMeta">
                    {item.kind === 'Movie' ? 'Release' : 'Next episode'} ·{' '}
                    {next.days < -14 ? dateText(next.days) : whenText(next.days)}
                  </p>
                  {item.kind === 'Series' ? (
                    <p className="mb-sm font-semibold">
                      {episodeAt(item, entry.watched)?.code} ·{' '}
                      {episodeAt(item, entry.watched)?.name}
                    </p>
                  ) : null}
                  {entry.status === 'completed' ? null : <MarkButton item={item} wide />}
                </div>
              ) : null}
              <Stars item={item} edit />
              <button type="button" className={plain}>
                Add notes
              </button>
              <div className="flex gap-sm">
                {entry.status === 'watching' || entry.status === 'plan_to_watch' ? (
                  <button
                    type="button"
                    onClick={() => store.change(item.id, { paused: !entry.paused })}
                    className={`${plain} flex-1`}
                  >
                    {entry.paused ? 'Resume' : 'Pause'}
                  </button>
                ) : null}
                <button type="button" onClick={remove} className={`${plain} flex-1 text-danger`}>
                  Remove
                </button>
              </div>
            </>
          ) : null}
        </div>
      </aside>
      {item.seasons.length ? (
        <div className="min-w-0 min-[900px]:col-start-1">
          {item.seasons.map((season, s) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a Season is its number
            <section key={s} className="mb-xl">
              <H2 note={season.length}>Season {s + 1}</H2>
              <ul className="mt-sm border-t border-border">
                {season.map((name, e) => {
                  index += 1;
                  return (
                    <li
                      key={`${e}-${name}`}
                      className="flex items-center gap-md border-b border-border py-sm hover:bg-surfaceAlt"
                    >
                      <EpisodeCheck item={item} index={index} />
                      <span className="w-6 text-textMeta tabular-nums">{e + 1}</span>
                      <span className="min-w-0 flex-1">{name}</span>
                      <span className="text-xs text-textMeta">{dateText(airsIn(item, index))}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
      {dialog}
    </div>
  );
}

const pages: Record<string, () => React.ReactNode> = { lists: Lists, media: Media };
export const VariantC = () => <OneList home={Home} />;
/** C with another Home: round 2. */
export function OneList({ home }: { home: () => React.ReactNode }) {
  const { page, q } = useNav();
  const Page = page === 'home' ? home : (pages[page] ?? Other);
  return (
    <>
      <Header
        links={[
          ['lists', 'Lists'],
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
