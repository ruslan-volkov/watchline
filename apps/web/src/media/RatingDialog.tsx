import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '#components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '#components/ui/select';

const RATINGS = Array.from({ length: 10 }, (_, i) => (i + 1) / 2);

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
  const items = [
    { value: null, label: t('media.noRating') },
    ...RATINGS.map((value) => ({ value, label: t('media.ratingOutOf', { rating: value }) })),
  ];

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
      <DialogContent finalFocus={finalFocus ?? true}>
        <DialogTitle>{t('media.ratingTitle', { title })}</DialogTitle>
        <Select items={items} value={rating} onValueChange={(value) => setRating(value)}>
          <div className="flex flex-col gap-1">
            <SelectLabel>{t('media.ratingLabel')}</SelectLabel>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
          </div>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.label} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
