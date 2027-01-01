import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import { announce } from '../announce/announcements';

export function EntryNotes({
  title,
  notes,
  open,
  onClose,
  onSave,
}: {
  title: string;
  notes: string | null;
  open: boolean;
  onClose: () => void;
  onSave: (notes: string | null) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(notes ?? '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  if (!open) {
    return notes ? (
      <p className="rounded-3xl bg-muted px-4 py-3 whitespace-pre-line text-foreground max-[899px]:line-clamp-3">
        {notes}
      </p>
    ) : null;
  }

  const save = async () => {
    setSaving(true);
    setFailed(false);
    const trimmed = draft.trim();
    try {
      await onSave(trimmed === '' ? null : trimmed);
      announce(t('yourEntry.notesSaved'));
      onClose();
    } catch {
      setFailed(true);
    }
    setSaving(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <textarea
        ref={field}
        value={draft}
        rows={4}
        aria-label={t('yourEntry.notesOf', { title })}
        placeholder={t('yourEntry.notesPlaceholder')}
        onChange={(event) => setDraft(event.target.value)}
        className="w-full resize-y rounded-[1.25rem] border-2 border-input bg-card px-4 py-2.5 text-foreground placeholder:text-muted-foreground"
      />
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          {t('yourEntry.notesFailed')}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          {t('media.cancel')}
        </Button>
        <Button variant="outline" disabled={saving} onClick={() => void save()}>
          {t('yourEntry.saveNotes')}
        </Button>
      </div>
    </div>
  );
}
