import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SHARED_NAMESPACE } from '@watchline/i18n';
import { bringIntoView } from '../lib/bringIntoView';

export function AboutRow({ children }: { children?: ReactNode }) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const [open, setOpen] = useState(false);
  const noticeId = useId();
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        {children}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={noticeId}
          onClick={() => setOpen((wasOpen) => !wasOpen)}
          className={
            '-mr-2 inline-flex min-h-10 items-center gap-2 rounded-menu-line px-3 text-sm text-muted-foreground hover:bg-accent'
          }
        >
          {t('about.title')}
          <span
            aria-hidden="true"
            className={`text-muted-foreground before:content-['›'] ${open ? 'rotate-90' : ''}`}
          />
        </button>
      </div>
      {open ? (
        <p
          id={noticeId}
          ref={bringIntoView}
          className="scroll-mb-3 pt-1 pb-1 text-xs text-muted-foreground"
        >
          <a href="https://www.themoviedb.org" className="mr-2">
            <img
              src="/tmdb-logo.svg"
              width={69}
              height={9}
              alt={t('about.tmdbSite')}
              className="inline-block align-baseline"
            />
          </a>
          {t('about.notice')}
        </p>
      ) : null}
    </div>
  );
}
