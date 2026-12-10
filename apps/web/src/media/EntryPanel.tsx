import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Dialog, DialogActions, DialogButton } from './Dialog';
import { RefusedChange } from './RefusedChange';
import { StatusPicker } from './StatusPicker';
import type { MediaPageState } from './useMediaPage';

/**
 * The User's Watch Entry on a Media: its Status, which Tracks the Media when it has none,
 * Pause and unpause, Remove after a confirmation, and the Rating with its notes.
 */
export function EntryPanel({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { entry } = page.media;

  return (
    <section className="flex flex-col gap-md">
      <StatusPicker
        legend={entry ? t('media.status') : t('media.trackHint')}
        selected={page.status}
        onPick={(status) => void page.pickStatus(status)}
      />
      <RefusedChange code={page.statusRefused} />

      {entry ? (
        <>
          <div className="flex flex-wrap items-center gap-sm">
            {entry.paused ? (
              <span className="rounded bg-surfaceAlt px-sm py-xs text-sm font-semibold text-textSecondary">
                {t('media.paused')}
              </span>
            ) : null}
            <button
              type="button"
              onClick={page.pause}
              className="rounded border border-border px-md py-sm font-semibold"
            >
              {entry.paused ? t('media.unpause') : t('media.pause')}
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
