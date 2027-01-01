import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { SHARED_NAMESPACE } from '@watchline/i18n';
import { announce } from '../announce/announcements';
import { feedbackPanel } from '../feedback/feedbackPanel';
import { WEB_NAMESPACE } from '../i18n/messages';
import { toasts } from './appToasts';

const CLEAR_OF_THE_BOTTOM_BAR = 'bottom-(--nav-bottom)';
const CLEAR_OF_THE_FEEDBACK_PANEL =
  'min-[900px]:pr-[24rem] max-[899px]:max-h-(--toast-room) max-[899px]:overflow-y-auto';
const TOAST_BUTTON =
  'flex min-h-10 shrink-0 items-center rounded-toast-button border-2 px-4 font-bold';

export function Toaster() {
  const { t } = useTranslation([WEB_NAMESPACE, SHARED_NAMESPACE]);
  const shown = useSyncExternalStore(toasts.subscribe, toasts.getState);
  const panelOpen = useSyncExternalStore(feedbackPanel.subscribe, feedbackPanel.isOpen);
  const announced = useRef(0);
  const newest = shown.at(-1);

  useEffect(() => {
    if (!newest || newest.id <= announced.current) return;
    announced.current = newest.id;
    announce(t(newest.message, { ...newest.values }));
  }, [newest, t]);

  return (
    <section
      aria-label={t('toast.region')}
      className={`pointer-events-none fixed inset-x-0 z-50 p-3 ${CLEAR_OF_THE_BOTTOM_BAR} ${panelOpen ? CLEAR_OF_THE_FEEDBACK_PANEL : ''}`}
    >
      <ul className="flex flex-col items-center gap-2">
        {shown.map((toast) => (
          <li
            key={toast.id}
            onMouseEnter={() => toasts.hold(toast.id, 'hover')}
            onMouseLeave={() => toasts.release(toast.id, 'hover')}
            onFocus={() => toasts.hold(toast.id, 'focus')}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                toasts.release(toast.id, 'focus');
              }
            }}
            className="pointer-events-auto flex min-h-14 w-full max-w-[28rem] items-center gap-2 rounded-toast bg-foreground py-2 pr-2 pl-5 font-semibold text-background shadow-lg [--color-ring:var(--color-primary)] dark:[--color-ring:var(--color-aubergine)]"
          >
            <p className="min-w-0 flex-1 py-1">{t(toast.message, { ...toast.values })}</p>
            {toast.action ? (
              <button
                type="button"
                onClick={() => toasts.act(toast.id)}
                className={`${TOAST_BUTTON} border-aubergine bg-primary text-primary-foreground hover:brightness-95`}
              >
                {t(toast.action)}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => toasts.dismiss(toast.id)}
              className={`${TOAST_BUTTON} border-transparent hover:bg-background/15`}
            >
              {t('toast.dismiss')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
