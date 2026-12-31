import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from '#components/ui/dialog';
import { RefusedChange } from './RefusedChange';
import { StatusPicker } from './StatusPicker';
import type { MediaPageState } from './useMediaPage';

export function EntryPanel({ page }: { page: MediaPageState }) {
  const { t } = useTranslation();
  const { entry } = page.media;
  const panel = useRef<HTMLElement>(null);

  return (
    <section ref={panel} className="flex flex-col gap-3">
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
            <RemoveButton
              onRemove={page.remove}
              focusAfter={() => panel.current?.querySelector('button') ?? null}
            />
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
    </section>
  );
}

function RemoveButton({
  onRemove,
  focusAfter,
}: {
  onRemove: () => void;
  focusAfter: () => HTMLElement | null;
}) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger className="rounded border border-border px-3 py-2 font-semibold text-destructive">
        {t('media.remove')}
      </DialogTrigger>
      <DialogContent finalFocus={focusAfter}>
        <DialogTitle>{t('media.removeTitle')}</DialogTitle>
        <DialogDescription>{t('media.removeBody')}</DialogDescription>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{t('media.cancel')}</DialogClose>
          <DialogClose render={<Button variant="destructive" />} onClick={onRemove}>
            {t('media.removeConfirm')}
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
