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
import { Icon } from '../icons/Icon';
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
            'inline-flex min-h-10 items-center rounded-full px-3.5 text-[13.5px] font-bold max-[359px]:px-2.5',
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
  const other = layout === 'posters' ? 'rows' : 'posters';
  const sorts = LIBRARY_SORTS.map((value) => ({ value, label: t(`library.sort.${value}`) }));
  return (
    <div className="my-5 flex flex-wrap items-center gap-x-4 gap-y-3 max-[599px]:my-3 max-[599px]:flex-nowrap max-[599px]:gap-x-2">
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
        <div className="flex items-center gap-2 max-[599px]:ml-auto">
          <SelectLabel className="max-[599px]:sr-only">{t('library.sortBy')}</SelectLabel>
          <SelectTrigger className="w-auto min-w-48 max-[599px]:size-[46px] max-[599px]:min-w-0 max-[599px]:justify-center max-[599px]:px-0 max-[599px]:[&>[data-slot=select-arrow]]:hidden">
            <Icon name="sort" className="size-5 min-[600px]:hidden" />
            <SelectValue className="max-[599px]:sr-only" />
          </SelectTrigger>
        </div>
        <SelectContent align="end" className="min-w-60">
          {sorts.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <button
        type="button"
        aria-label={t(`library.showAs.${other}`)}
        onClick={() => onLayout(other)}
        className="grid size-[46px] shrink-0 place-items-center rounded-full border-2 border-input hover:bg-accent min-[600px]:hidden"
      >
        <Icon name={other === 'rows' ? 'list' : 'posters'} />
      </button>
      <div className="ml-auto max-[599px]:hidden">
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
