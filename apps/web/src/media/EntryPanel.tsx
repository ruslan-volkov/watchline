import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Constants } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { Dialog, DialogActions, DialogButton } from './Dialog';
import { RefusedChange } from './RefusedChange';
import type { MediaPageState } from './useMediaPage';

/** Every Status, in the order the schema declares them. */
const STATUSES = Constants.public.Enums.watch_status;

/**
 * The User's Watch Entry on a Media: its Status, which Tracks the Media when it has none,
 * Pause and unpause, Remove after a confirmation, and the Rating with its notes.
 */
export function EntryPanel({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { entry } = page.media;

  return (
    <section className="flex flex-col gap-md">
      <fieldset>
        <legend className="mb-xs text-sm font-semibold text-textSecondary">
          {entry ? t('media.status') : t('media.trackHint')}
        </legend>
        <div className="grid grid-cols-2 gap-xs rounded bg-surfaceAlt p-xs sm:grid-cols-4">
          {STATUSES.map((status) => {
            const active = page.status === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (!active) void page.pickStatus(status);
                }}
                className={`rounded px-sm py-sm text-sm font-semibold ${
                  active ? 'bg-surface text-textPrimary shadow' : 'text-textSecondary'
                }`}
              >
                {shared(`status.${status}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <RefusedChange code={page.statusRefused} />

      {entry ? (
        <>
          <div className="flex flex-wrap items-center gap-sm">
            {entry.snoozed ? (
              <span className="rounded bg-surfaceAlt px-sm py-xs text-sm font-semibold text-textSecondary">
                {t('media.paused')}
              </span>
            ) : null}
            <button
              type="button"
              onClick={page.pause}
              className="rounded border border-border px-md py-sm font-semibold"
            >
              {entry.snoozed ? t('media.unpause') : t('media.pause')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmRemove(true)}
              className="rounded border border-border px-md py-sm font-semibold text-danger"
            >
              {t('media.remove')}
            </button>
          </div>

          <div className="flex items-center justify-between gap-md rounded border border-border p-md">
            <div>
              <p className="text-sm font-semibold text-textSecondary">{t('media.yourRating')}</p>
              <p className="text-textPrimary">
                {entry.rating
                  ? t('media.ratingOutOf', { rating: entry.rating })
                  : t('media.notRated')}
              </p>
            </div>
            <button type="button" onClick={page.openRating} className="font-bold text-accentInk">
              {entry.rating ? t('media.editRating') : t('media.rate')}
            </button>
          </div>
          {entry.notes ? (
            <p className="rounded border border-border p-md whitespace-pre-line text-textSecondary">
              {entry.notes}
            </p>
          ) : null}
        </>
      ) : null}

      <Dialog
        open={confirmRemove}
        title={t('media.removeTitle')}
        onClose={() => setConfirmRemove(false)}
      >
        <p className="text-textSecondary">{t('media.removeBody')}</p>
        <DialogActions>
          <DialogButton onClick={() => setConfirmRemove(false)}>{t('media.cancel')}</DialogButton>
          <DialogButton
            variant="danger"
            onClick={() => {
              setConfirmRemove(false);
              page.remove();
            }}
          >
            {t('media.removeConfirm')}
          </DialogButton>
        </DialogActions>
      </Dialog>
    </section>
  );
}
