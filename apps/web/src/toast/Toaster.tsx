import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { SHARED_NAMESPACE } from '@watchline/i18n';
import { feedbackPanel } from '../feedback/feedbackPanel';
import { WEB_NAMESPACE } from '../i18n/messages';
import { toasts } from './appToasts';

const CLEAR_OF_THE_FEEDBACK_BUTTON = 'top-0 sm:top-auto sm:bottom-[3.5rem]';
const CLEAR_OF_THE_FEEDBACK_PANEL = 'sm:pr-[24rem]';

export function Toaster() {
  const { t } = useTranslation([WEB_NAMESPACE, SHARED_NAMESPACE]);
  const shown = useSyncExternalStore(toasts.subscribe, toasts.getState);
  const panelOpen = useSyncExternalStore(feedbackPanel.subscribe, feedbackPanel.isOpen);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-sm p-md ${CLEAR_OF_THE_FEEDBACK_BUTTON} ${panelOpen ? CLEAR_OF_THE_FEEDBACK_PANEL : ''}`}
    >
      {shown.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex w-full max-w-[28rem] items-start gap-md rounded border border-border bg-surface p-md text-textPrimary shadow-lg"
        >
          <p className="min-w-0 flex-1">{t(toast.message, { ...toast.values })}</p>
          {toast.action ? (
            <button
              type="button"
              onClick={() => toasts.act(toast.id)}
              className="shrink-0 font-bold text-accentInk"
            >
              {t(toast.action)}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => toasts.dismiss(toast.id)}
            className="shrink-0 font-semibold text-accentInk"
          >
            {t('toast.dismiss')}
          </button>
        </div>
      ))}
    </div>
  );
}
