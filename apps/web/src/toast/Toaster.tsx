import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { toasts } from './appToasts';

/** Shows the page's toasts at the bottom of the window, over everything else. */
export function Toaster() {
  const { t } = useTranslation();
  const shown = useSyncExternalStore(toasts.subscribe, toasts.getState);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-sm p-md"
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
