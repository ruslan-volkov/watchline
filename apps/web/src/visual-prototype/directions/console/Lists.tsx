// PROTOTYPE, throwaway: Console's Lists. One table, sorted from its headers; each view shows the
// columns that mean something in it, and a narrower pane keeps the most useful ones.
import {
  dateText,
  type Item,
  type ListKey,
  listKeys,
  inList,
  lists,
  touchedText,
  useItems,
  useNav,
} from '../../kit';
import {
  type Column,
  columns,
  listKey,
  listRows,
  rail,
  sortOf,
  useDesk,
  usePlace,
  waitsOn,
} from './model';
import {
  Glyph,
  Icon,
  MarkButton,
  MoreMenu,
  nextText,
  Poster,
  Progress,
  Star,
  StatusSelect,
  TitleButton,
} from './parts';

const shown: Record<ListKey, Column[]> = {
  now: ['title', 'next', 'progress', 'rating', 'status', 'touched'],
  plan: ['title', 'kind', 'year', 'next', 'status', 'touched'],
  completed: ['title', 'kind', 'year', 'rating', 'status', 'touched'],
  dropped: ['title', 'kind', 'year', 'progress', 'rating', 'status', 'touched'],
  paused: ['title', 'next', 'progress', 'rating', 'status', 'touched'],
  all: ['title', 'kind', 'year', 'next', 'progress', 'rating', 'status', 'touched'],
};
const emptyText: Record<ListKey, string> = {
  now: 'Nothing on the go. Mark an episode of a series and it moves here.',
  plan: 'Nothing planned. Search for a title and add it.',
  completed: 'Nothing completed yet. A movie you mark, or a series you finish, moves here.',
  dropped: 'Nothing dropped. Set a title’s status to Dropped and it moves here.',
  paused: 'Nothing paused. Pause a title from its More menu to keep it off your Timeline.',
  all: 'Your lists are empty. Search for a title and add it.',
};

export function Lists() {
  const items = useItems();
  const { q, openId } = usePlace();
  const { page, set, go } = useNav();
  const narrow = rail.use();
  const desk = useDesk();
  const key = listKey(q);
  const rows = listRows(items, q);
  const { by, dir } = sortOf(q);
  const Title = openId ? 'h2' : 'h1';
  const cols = shown[key];
  // Sorting beside an open Media keeps it open.
  const sort = (column: Column, to: 'asc' | 'desc') => set({ sort: column, dir: to });
  return (
    <>
      <div className="bar">
        <Title>
          {lists[key].name} <span>{rows.length}</span>
        </Title>
        <span className="sorter">
          <label>
            <span>Sort by</span>
            <select
              value={by}
              onChange={(e) =>
                sort(e.target.value as Column, columns[e.target.value as Column].first)
              }
            >
              {cols.map((c) => (
                <option key={c} value={c}>
                  {key === 'plan' && c === 'next' ? 'Release' : columns[c].name}
                </option>
              ))}
            </select>
            <Icon name="down" className="caret" />
          </label>
          <button
            type="button"
            className="plain only-icon"
            aria-label={
              dir === 'asc' ? 'Ascending. Reverse the order' : 'Descending. Reverse the order'
            }
            onClick={() => sort(by, dir === 'asc' ? 'desc' : 'asc')}
          >
            <Icon name={dir} />
          </button>
        </span>
      </div>
      {narrow || !desk ? (
        <nav aria-label="Lists" className="tabs">
          {listKeys.map((k) => (
            <button
              key={k}
              type="button"
              aria-current={k === key ? 'true' : undefined}
              onClick={() => (page === 'lists' ? set({ list: k }) : go('lists', { list: k }))}
            >
              <Glyph of={k} />
              {lists[k].name} <span>{inList(items, k).length}</span>
            </button>
          ))}
        </nav>
      ) : null}
      {rows.length ? (
        <table className="table" data-list={key}>
          <caption className="hidden-text">{lists[key].name}</caption>
          <thead>
            <tr>
              {cols.map((c) => (
                <th
                  key={c}
                  scope="col"
                  className={`col-${c}`}
                  aria-sort={by === c ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <button
                    type="button"
                    onClick={() =>
                      sort(c, by === c ? (dir === 'asc' ? 'desc' : 'asc') : columns[c].first)
                    }
                  >
                    {key === 'plan' && c === 'next' ? 'Release' : columns[c].name}
                    <Icon name={by === c ? dir : columns[c].first} />
                  </button>
                </th>
              ))}
              <th scope="col" className="col-do">
                <span className="hidden-text">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id} data-row="" data-selected={openId === item.id || undefined}>
                {cols.map((c) => (
                  <td key={c} className={`col-${c}`}>
                    <Cell item={item} column={c} />
                  </td>
                ))}
                <td className="col-do">
                  <span className="do">
                    <MarkButton item={item} />
                    <MoreMenu item={item} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="none-here">{emptyText[key]}</p>
      )}
    </>
  );
}

function Cell({ item, column }: { item: Item; column: Column }) {
  const { entry } = item;
  if (!entry) return null;
  if (column === 'title') {
    const next = waitsOn(item) && nextText(item);
    return (
      <span className="lead-cell">
        <Poster item={item} />
        <span className="what">
          <TitleButton item={item} />
          <span className="line">
            {next && item.kind === 'Series' && entry.status === 'watching'
              ? `${next.line.split(' · ')[0]} · ${next.when}`
              : `${item.kind} · ${item.year}`}
          </span>
        </span>
      </span>
    );
  }
  if (column === 'next') {
    const next = waitsOn(item) && nextText(item);
    if (!next) return null;
    const dated = next.days >= -14;
    if (item.kind === 'Movie' || entry.status === 'plan_to_watch')
      return (
        <span className="next-cell">
          <span className={dated ? '' : 'soft'}>{dated ? dateText(next.days) : 'Out'}</span>
          {dated ? <span data-late={next.days > 0 || undefined}>{next.when}</span> : null}
        </span>
      );
    const [code, name] = next.line.split(' · ');
    return (
      <span className="next-cell">
        <span>
          {code}
          <span className="episode-name"> · {name}</span>
        </span>
        <span data-late={next.days > 0 || undefined}>{next.when}</span>
      </span>
    );
  }
  if (column === 'progress') return <Progress item={item} />;
  if (column === 'status') return <StatusSelect item={item} />;
  if (column === 'rating')
    return entry.rating ? (
      <span className="rating">
        <Star fill={1} />
        <span className="hidden-text">Rated </span>
        {entry.rating.toFixed(1)}
      </span>
    ) : null;
  if (column === 'touched') return <span className="soft">{touchedText(entry.touched)}</span>;
  return <span className="soft">{column === 'kind' ? item.kind : item.year}</span>;
}
