import { useTranslation } from 'react-i18next';

import type { WatchStatus } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';

import { useMenu } from '../lib/useMenu';

const STATUSES: WatchStatus[] = ['plan_to_watch', 'watching', 'completed'];

export function TrackMenu({
  title,
  busy,
  onTrack,
}: {
  title: string;
  busy: boolean;
  onTrack: (status: WatchStatus) => void;
}) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { open, menu, panelId, toggle, close } = useMenu();

  return (
    <div ref={menu} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('search.trackAs', { title })}
        disabled={busy}
        onClick={toggle}
        className="rounded border border-border px-3 py-2 font-semibold text-accentInk disabled:opacity-50"
      >
        {t('search.track')}
      </button>
      {open ? (
        <ul
          id={panelId}
          className="absolute right-0 z-20 mt-1 flex w-48 flex-col rounded border border-border bg-surface p-1 shadow-lg"
        >
          {STATUSES.map((status) => (
            <li key={status}>
              <button
                type="button"
                onClick={() => {
                  close();
                  onTrack(status);
                }}
                className="w-full rounded px-3 py-2 text-left hover:bg-surfaceAlt"
              >
                {shared(`status.${status}`)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
