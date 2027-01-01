import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '#components/ui/dialog';
import { RatingStars } from './RatingStars';

/**
 * Rates a Watch Entry and writes its notes. Key it by the entry it rates, so another entry
 * starts from its own Rating rather than this draft.
 */
export function RatingDialog({
  open,
  title,
  initialRating,
  initialNotes,
  onSave,
  onClose,
  finalFocus,
}: {
  open: boolean;
  title: string;
  initialRating: number | null;
  initialNotes: string | null;
  onSave: (rating: number | null, notes: string | null) => Promise<void>;
  onClose: () => void;
  finalFocus?: () => HTMLElement | null;
}) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(initialRating);
  const [notes, setNotes] = useState(initialNotes ?? '');
  const [saving, setSaving] = useState(false);
  const notesId = useId();
  const stars = useRef<HTMLDivElement>(null);

  const save = async () => {
    setSaving(true);
    await onSave(rating, notes.trim() === '' ? null : notes.trim());
    setSaving(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        initialFocus={() => stars.current?.querySelector('input') ?? true}
        finalFocus={finalFocus ?? true}
      >
        <DialogTitle className="sr-only">{t('media.ratingTitle', { title })}</DialogTitle>
        <div className="flex flex-col gap-1">
          <label htmlFor={notesId} className="text-sm font-semibold text-muted-foreground">
            {t('media.notes')}
          </label>
          <textarea
            id={notesId}
            value={notes}
            rows={3}
            onChange={(event) => setNotes(event.target.value)}
            className="rounded-[1.25rem] border-2 border-input bg-background px-4 py-2"
          />
        </div>
        <div ref={stars}>
          <RatingStars rating={rating} onRate={async (next) => setRating(next)} />
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{t('media.skip')}</DialogClose>
          <Button disabled={saving} onClick={() => void save()}>
            {t('media.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
