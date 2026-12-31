import { type ErrorComponentProps, useRouterState } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { FeedbackForm } from '../feedback/FeedbackForm';
import { webFeedbackContext } from '../feedback/webFeedbackContext';
import { WEB_NAMESPACE } from '../i18n/messages';
import type { WebBuild } from '../lib/webBuild';
import { toasts } from '../toast/appToasts';
import { Toaster } from '../toast/Toaster';

const button = 'rounded border border-border px-md py-sm font-semibold';

export function CrashPage({
  reset,
  build,
}: Pick<ErrorComponentProps, 'reset'> & { build: WebBuild }) {
  const { t } = useTranslation([WEB_NAMESPACE, SHARED_NAMESPACE]);
  const { session } = useAuth();
  const route = useRouterState({
    select: (state) => (state.resolvedLocation ? (state.matches.at(-1)?.fullPath ?? null) : null),
  });
  const [telling, setTelling] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const tellUs = useRef<HTMLButtonElement>(null);
  const formId = useId();

  useEffect(() => heading.current?.focus(), []);

  const closeForm = () => {
    setTelling(false);
    tellUs.current?.focus();
  };

  return (
    <>
      <main className="flex min-h-dvh items-center justify-center p-screenPadding">
        <div className="flex w-full max-w-[28rem] flex-col items-start gap-sm">
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
            {t('crash.title')}
          </h1>
          <p className="text-textSecondary">{t('crash.body')}</p>
          <div className="flex flex-wrap gap-sm">
            <button type="button" onClick={reset} className={button}>
              {t('crash.retry')}
            </button>
            <button
              ref={tellUs}
              type="button"
              aria-expanded={telling}
              aria-controls={telling ? formId : undefined}
              onClick={() => (telling ? closeForm() : setTelling(true))}
              className={button}
            >
              {t('crash.tellUs')}
            </button>
          </div>
          {telling ? (
            <section
              id={formId}
              aria-labelledby={`${formId}-title`}
              className="mt-md flex w-full flex-col gap-md rounded border border-border bg-surface p-md text-textPrimary"
            >
              <div className="flex items-center justify-between gap-sm">
                <h2 id={`${formId}-title`} className="font-bold">
                  {t('shared:feedback.title')}
                </h2>
                <button type="button" onClick={closeForm} className="font-semibold text-accentInk">
                  {t('shared:feedback.close')}
                </button>
              </div>
              <FeedbackForm
                session={session}
                context={webFeedbackContext({ build, userAgent: navigator.userAgent, route })}
                onSent={() => {
                  closeForm();
                  toasts.feedbackSent();
                }}
              />
            </section>
          ) : null}
        </div>
      </main>
      <Toaster />
    </>
  );
}
