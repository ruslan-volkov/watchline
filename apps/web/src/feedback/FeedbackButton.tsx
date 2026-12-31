import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import type { FeedbackContext, FeedbackSession } from '@watchline/client';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { isAPopupOpen } from '#lib/openPopups';
import { Icon } from '../icons/Icon';
import { toasts } from '../toast/appToasts';
import { FeedbackForm } from './FeedbackForm';
import { feedbackPanel } from './feedbackPanel';

const BEFORE_A_MENU_CLOSES_ITSELF = { capture: true };

export function FeedbackButton({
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
      if (event.key === 'Escape' && !isAPopupOpen()) close();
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
        className="inline-flex h-[42px] min-w-[42px] shrink-0 items-center justify-center gap-2 rounded-full px-3 text-sm font-bold whitespace-nowrap hover:bg-accent max-[1159px]:px-0"
      >
        <Icon name="feedback" />
        <span className="max-[1159px]:sr-only">{t('feedback.title')}</span>
      </button>
      {open
        ? createPortal(
            <section
              id={panelId}
              role="dialog"
              aria-labelledby={`${panelId}-title`}
              className="fixed top-(--nav-top) right-3 z-40 flex max-h-[calc(100dvh-var(--nav-top)-var(--nav-bottom)-var(--toast-room))] w-[22rem] max-w-[calc(100vw-1.5rem)] flex-col gap-3 overflow-y-auto overscroll-contain rounded-menu border-2 border-border bg-card p-4 text-foreground shadow-lg min-[1228px]:right-[calc((100vw-1180px)/2)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id={`${panelId}-title`} className="font-bold">
                  {t('feedback.title')}
                </h2>
                <button type="button" onClick={close} className="font-semibold text-link">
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
            </section>,
            document.body,
          )
        : null}
    </>
  );
}
