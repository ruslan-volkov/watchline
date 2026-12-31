import { useTranslation } from 'react-i18next';

import { Constants, LIBRARY_SORTS, type LibraryFilter, type LibrarySort } from '@watchline/domain';
import { cn } from 'cn';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '#components/ui/select';
import type { LibraryLayout } from './libraryParams';

const FILTERS: readonly LibraryFilter[] = ['all', ...Constants.public.Enums.media_type];
const LAYOUTS: readonly LibraryLayout[] = ['posters', 'rows'];

function Pressed<T extends string>({
  legend,
  values,
  chosen,
  label,
  onPick,
}: {
  legend: string;
  values: readonly T[];
  chosen: T;
  label: (value: T) => string;
  onPick: (value: T) => void;
}) {
  return (
    <fieldset className="inline-flex shrink-0 gap-0.5 rounded-full border-2 border-input p-[3px]">
      <legend className="sr-only">{legend}</legend>
      {values.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === chosen}
          onClick={() => {
            if (value !== chosen) onPick(value);
          }}
          className={cn(
            'inline-flex min-h-10 items-center rounded-full px-3.5 text-[13.5px] font-bold',
            value === chosen ? 'bg-foreground text-background' : 'hover:bg-accent',
          )}
        >
          {label(value)}
        </button>
      ))}
    </fieldset>
  );
}

export function LibraryControls({
  filter,
  sort,
  layout,
  onFilter,
  onSort,
  onLayout,
}: {
  filter: LibraryFilter;
  sort: LibrarySort;
  layout: LibraryLayout;
  onFilter: (filter: LibraryFilter) => void;
  onSort: (sort: LibrarySort) => void;
  onLayout: (layout: LibraryLayout) => void;
}) {
  const { t } = useTranslation();
  const sorts = LIBRARY_SORTS.map((value) => ({ value, label: t(`library.sort.${value}`) }));
  return (
    <div className="my-5 flex flex-wrap items-center gap-x-4 gap-y-3">
      <Pressed
        legend={t('library.filterLabel')}
        values={FILTERS}
        chosen={filter}
        label={(value) => t(`library.filter.${value}`)}
        onPick={onFilter}
      />
      <Select
        items={sorts}
        value={sort}
        onValueChange={(value) => {
          if (value) onSort(value);
        }}
      >
        <div className="flex items-center gap-2">
          <SelectLabel>{t('library.sortBy')}</SelectLabel>
          <SelectTrigger className="w-auto min-w-48">
            <SelectValue />
          </SelectTrigger>
        </div>
        <SelectContent>
          {sorts.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="min-[600px]:ml-auto">
        <Pressed
          legend={t('library.layoutLabel')}
          values={LAYOUTS}
          chosen={layout}
          label={(value) => t(`library.layout.${value}`)}
          onPick={onLayout}
        />
      </div>
    </div>
  );
}
