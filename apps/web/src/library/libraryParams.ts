import {
  Constants,
  LIBRARY_SORTS,
  LIBRARY_VIEWS,
  type LibraryChoice,
  type LibrarySort,
  type LibraryView,
  type MediaType,
} from '@watchline/domain';

export type LibraryLayout = 'posters' | 'rows';

export interface LibraryPageChoice extends LibraryChoice {
  layout: LibraryLayout;
}

export type LibraryParams = {
  view?: Exclude<LibraryView, 'watching'>;
  type?: MediaType;
  sort?: Exclude<LibrarySort, 'changed'>;
  as?: 'rows';
};

const TYPES: readonly MediaType[] = Constants.public.Enums.media_type;

const oneOf = <T extends string>(values: readonly T[], raw: unknown): T | undefined =>
  values.find((value) => value === raw);

export function libraryParams(raw: Record<string, unknown>): LibraryParams {
  const view = oneOf(LIBRARY_VIEWS, raw.view);
  const type = oneOf(TYPES, raw.type);
  const sort = oneOf(LIBRARY_SORTS, raw.sort);
  return {
    ...(view && view !== 'watching' ? { view } : {}),
    ...(type ? { type } : {}),
    ...(sort && sort !== 'changed' ? { sort } : {}),
    ...(raw.as === 'rows' ? { as: 'rows' } : {}),
  };
}

export function libraryChoice(raw: Record<string, unknown>): LibraryPageChoice {
  const params = libraryParams(raw);
  return {
    view: params.view ?? 'watching',
    filter: params.type ?? 'all',
    sort: params.sort ?? 'changed',
    layout: params.as ?? 'posters',
  };
}

export const librarySearch = ({ view, filter, sort, layout }: LibraryPageChoice): LibraryParams =>
  libraryParams({ view, type: filter, sort, as: layout });
