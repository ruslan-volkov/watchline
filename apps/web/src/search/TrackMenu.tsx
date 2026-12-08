import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { WatchStatus } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';

/** The Statuses a Media can be Tracked at from a result, as on the phone. */
const STATUSES: WatchStatus[] = ['plan_to_watch', 'watching', 'completed'];

/** A result's Track button: it opens the Statuses, and Tracks the Media at the one picked. */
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
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={menu} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('search.trackAs', { title })}
        disabled={busy}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        className="rounded border border-border px-md py-sm font-semibold text-accentInk disabled:opacity-50"
      >
        {t('search.track')}
      </button>
      {open ? (
        <ul
          id={panelId}
          className="absolute right-0 z-20 mt-xs flex w-48 flex-col rounded border border-border bg-surface p-xs shadow-lg"
        >
          {STATUSES.map((status) => (
            <li key={status}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onTrack(status);
                }}
                className="w-full rounded px-md py-sm text-left hover:bg-surfaceAlt"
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
