import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { CatchUpSubtitle, HomeRow, SeasonProgress } from '@watchline/domain';
import { SectionHeading } from './Heading';
import { catchUpText } from './lines';
import { MediaRow } from './MediaRow';
import { ProgressDots } from './ProgressDots';

const MOST_SHOWN = 4;

export function CatchUp({
  rows,
  progressOf,
}: {
  rows: HomeRow<CatchUpSubtitle>[];
  progressOf: (row: HomeRow) => SeasonProgress | null;
}) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, MOST_SHOWN);
  return (
    <aside
      aria-labelledby="home-catch-up"
      className="min-w-0 rounded-[30px] bg-card p-5 ring-1 ring-border ring-inset"
    >
      <SectionHeading id="home-catch-up" count={rows.length}>
        {t('home.catchUp')}
      </SectionHeading>
      <p className="-mt-2 text-sm text-muted-foreground">{t('home.catchUpHint')}</p>
      <ul className="mt-2 divide-y-2 divide-dotted divide-input">
        {shown.map((row) => {
          const progress = progressOf(row);
          return (
            <li key={row.key}>
              <MediaRow row={row} line={catchUpText(row.subtitle)} stacked>
                {progress ? <ProgressDots progress={progress} /> : null}
              </MediaRow>
            </li>
          );
        })}
      </ul>
      {rows.length > MOST_SHOWN ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="mt-2 min-h-10 rounded-full border-2 border-input px-4 font-semibold hover:bg-accent"
        >
          {all ? t('home.showFewer') : t('home.showAll', { count: rows.length })}
        </button>
      ) : null}
    </aside>
  );
}
