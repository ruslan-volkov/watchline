import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { HomeRow, UndatedSubtitle } from '@watchline/domain';
import { Count } from './Heading';
import { undatedText } from './lines';
import { MediaRow } from './MediaRow';

const ARROW = '▸';

export function Undated({ rows }: { rows: HomeRow<UndatedSubtitle>[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="font-heading text-[22px] leading-tight font-extrabold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex min-h-10 items-center gap-2 rounded-full pr-3 hover:bg-accent"
        >
          <span
            aria-hidden="true"
            className={`inline-block text-base transition-transform ${open ? 'rotate-90' : ''}`}
          >
            {ARROW}
          </span>
          {t('home.undated')}
          <Count count={rows.length} />
        </button>
      </h2>
      <div id={id} hidden={!open}>
        {open ? (
          <ul className="mt-3 divide-y-2 divide-dotted divide-input rounded-[30px] bg-card px-4 ring-1 ring-border ring-inset">
            {rows.map((row) => (
              <li key={row.key}>
                <MediaRow row={row} line={undatedText(row.subtitle)} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
