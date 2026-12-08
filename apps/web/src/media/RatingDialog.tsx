import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Dialog, DialogActions, DialogButton } from './Dialog';

/** The Ratings a Watch Entry takes: half stars from ½ to 5. */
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
}: {
  open: boolean;
  title: string;
  initialRating: number | null;
  initialNotes: string | null;
  onSave: (rating: number | null, notes: string | null) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(initialRating);
  const [notes, setNotes] = useState(initialNotes ?? '');
  const [saving, setSaving] = useState(false);
  const ratingId = useId();
  const notesId = useId();

  const save = async () => {
    setSaving(true);
    await onSave(rating, notes.trim() === '' ? null : notes.trim());
    setSaving(false);
  };

  return (
    <Dialog open={open} title={t('media.ratingTitle', { title })} onClose={onClose}>
      <div className="flex flex-col gap-md">
        <div className="flex flex-col gap-xs">
          <label htmlFor={ratingId} className="text-sm font-semibold text-textSecondary">
            {t('media.ratingLabel')}
          </label>
          <select
            id={ratingId}
            value={rating ?? ''}
            onChange={(event) =>
              setRating(event.target.value === '' ? null : Number(event.target.value))
            }
            className="rounded border border-border bg-bg px-sm py-sm"
          >
            <option value="">{t('media.noRating')}</option>
            {RATINGS.map((value) => (
              <option key={value} value={value}>
                {t('media.ratingOutOf', { rating: value })}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-xs">
          <label htmlFor={notesId} className="text-sm font-semibold text-textSecondary">
            {t('media.notes')}
          </label>
          <textarea
            id={notesId}
            value={notes}
            rows={3}
            onChange={(event) => setNotes(event.target.value)}
            className="rounded border border-border bg-bg px-sm py-sm"
          />
        </div>
      </div>
      <DialogActions>
        <DialogButton onClick={onClose}>{t('media.skip')}</DialogButton>
        <DialogButton variant="primary" disabled={saving} onClick={() => void save()}>
          {t('media.save')}
        </DialogButton>
      </DialogActions>
    </Dialog>
  );
}
