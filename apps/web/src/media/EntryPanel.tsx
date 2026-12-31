import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Dialog, DialogActions, DialogButton } from './Dialog';
import { RefusedChange } from './RefusedChange';
import { StatusPicker } from './StatusPicker';
import type { MediaPageState } from './useMediaPage';

export function EntryPanel({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { entry } = page.media;

  return (
    <section className="flex flex-col gap-3">
      <StatusPicker
        legend={entry ? t('media.status') : t('media.trackHint')}
        selected={page.status}
        onPick={(status) => void page.pickStatus(status)}
      />
      <RefusedChange code={page.statusRefused} />

      {entry ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {entry.paused ? (
              <span className="rounded bg-muted px-2 py-1 text-sm font-semibold text-muted-foreground">
                {t('media.paused')}
              </span>
            ) : null}
            <button
              type="button"
              onClick={page.pause}
              className="rounded border border-border px-3 py-2 font-semibold"
            >
              {entry.paused ? t('media.unpause') : t('media.pause')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmRemove(true)}
              className="rounded border border-border px-3 py-2 font-semibold text-destructive"
            >
              {t('media.remove')}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded border border-border p-3">
            <div>
              <p className="text-sm font-semibold text-muted-foreground">{t('media.yourRating')}</p>
              <p className="text-foreground">
                {entry.rating
                  ? t('media.ratingOutOf', { rating: entry.rating })
                  : t('media.notRated')}
              </p>
            </div>
            <button type="button" onClick={page.openRating} className="font-bold text-link">
              {entry.rating ? t('media.editRating') : t('media.rate')}
            </button>
          </div>
          {entry.notes ? (
            <p className="rounded border border-border p-3 whitespace-pre-line text-muted-foreground">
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
        <p className="text-muted-foreground">{t('media.removeBody')}</p>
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
