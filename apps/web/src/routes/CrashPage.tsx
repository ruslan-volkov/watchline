import { type ErrorComponentProps, useRouterState } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import { useAuth } from '@watchline/client';
import { Announcer } from '../announce/Announcer';
import { FeedbackPanelContent } from '../feedback/FeedbackPanelContent';
import { webFeedbackContext } from '../feedback/webFeedbackContext';
import { WEB_NAMESPACE } from '../i18n/messages';
import type { WebBuild } from '../lib/webBuild';
import { PageTitle, StandaloneCard, StandalonePage } from '../standalone/StandalonePage';
import { Toaster } from '../toast/Toaster';

export function CrashPage({
  reset,
  build,
}: Pick<ErrorComponentProps, 'reset'> & { build: WebBuild }) {
  const { t } = useTranslation(WEB_NAMESPACE);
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
      <StandalonePage>
        <StandaloneCard className="items-start gap-3">
          <PageTitle ref={heading} tabIndex={-1} className="outline-none">
            {t('crash.title')}
          </PageTitle>
          <p className="text-muted-foreground">{t('crash.body')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" onClick={reset}>
              {t('crash.retry')}
            </Button>
            <Button
              ref={tellUs}
              variant="outline"
              aria-expanded={telling}
              aria-controls={telling ? formId : undefined}
              onClick={() => (telling ? closeForm() : setTelling(true))}
            >
              {t('crash.tellUs')}
            </Button>
          </div>
          {telling ? (
            <section
              id={formId}
              aria-labelledby={`${formId}-title`}
              className="mt-2 flex w-full flex-col gap-3 border-border border-t-2 pt-5"
            >
              <FeedbackPanelContent
                titleId={`${formId}-title`}
                session={session}
                context={webFeedbackContext({ build, userAgent: navigator.userAgent, route })}
                onClose={closeForm}
              />
            </section>
          ) : null}
        </StandaloneCard>
      </StandalonePage>
      <Announcer />
      <Toaster />
    </>
  );
}
