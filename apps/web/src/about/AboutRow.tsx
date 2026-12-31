import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SHARED_NAMESPACE } from '@watchline/i18n';
import { bringIntoView } from '../lib/bringIntoView';

export function AboutRow() {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const [open, setOpen] = useState(false);
  const noticeId = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={noticeId}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        className="flex w-full items-center justify-between py-1 text-left text-sm text-muted-foreground"
      >
        {t('about.title')}
        <span
          aria-hidden="true"
          className={`text-muted-foreground before:content-['›'] ${open ? 'rotate-90' : ''}`}
        />
      </button>
      {open ? (
        <p id={noticeId} ref={bringIntoView} className="scroll-mb-3 text-xs text-muted-foreground">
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
