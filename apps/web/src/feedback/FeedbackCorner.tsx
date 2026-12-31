import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { FeedbackContext, FeedbackSession } from '@watchline/client';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { isAMenuOpen } from '../lib/useMenu';
import { toasts } from '../toast/appToasts';
import { FeedbackForm } from './FeedbackForm';
import { feedbackPanel } from './feedbackPanel';

const BEFORE_A_MENU_CLOSES_ITSELF = { capture: true };

export function FeedbackCorner({
  context,
  session,
}: {
  context: FeedbackContext;
  session: FeedbackSession | null;
}) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus();
  }, []);

  useEffect(() => {
    feedbackPanel.setOpen(open);
    return () => feedbackPanel.setOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !escapeBelongsToSomethingElse()) close();
    };
    document.addEventListener('keydown', closeOnEscape, BEFORE_A_MENU_CLOSES_ITSELF);
    return () =>
      document.removeEventListener('keydown', closeOnEscape, BEFORE_A_MENU_CLOSES_ITSELF);
  }, [open, close]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        className="fixed right-md bottom-md z-40 rounded-full border border-controlBorder bg-surface px-md py-sm font-semibold text-textPrimary shadow-lg"
      >
        {t('feedback.title')}
      </button>
      {open ? (
        <section
          id={panelId}
          role="dialog"
          aria-labelledby={`${panelId}-title`}
          className="fixed right-md bottom-[4.5rem] z-40 flex max-h-[calc(100dvh-11rem)] w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-md overflow-y-auto overscroll-contain rounded border border-border bg-surface p-md text-textPrimary shadow-lg sm:max-h-[calc(100dvh-6rem)]"
        >
          <div className="flex items-center justify-between gap-sm">
            <h2 id={`${panelId}-title`} className="font-bold">
              {t('feedback.title')}
            </h2>
            <button type="button" onClick={close} className="font-semibold text-accentInk">
              {t('feedback.close')}
            </button>
          </div>
          <FeedbackForm
            context={context}
            session={session}
            onSent={() => {
              close();
              toasts.feedbackSent();
            }}
          />
        </section>
      ) : null}
    </>
  );
}

function escapeBelongsToSomethingElse() {
  return isAMenuOpen() || document.querySelector('dialog[open]') !== null;
}
