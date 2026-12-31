import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { signInFromLink } from '@watchline/client';
import { paths } from '../auth/guard';
import { client } from '../lib/supabase';

export function ConfirmPage() {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    signInFromLink(client, window.location.href).catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!failed) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-screenPadding">
        <p className="text-muted-foreground">{t('confirm.signingIn')}</p>
      </main>
    );
  }
  return (
    <main className="flex min-h-dvh items-center justify-center p-screenPadding">
      <div role="alert" className="flex max-w-[28rem] flex-col items-start gap-2">
        <h1 className="text-2xl font-bold">{t('confirm.failedTitle')}</h1>
        <p className="text-muted-foreground">{t('confirm.failedBody')}</p>
        <Link
          to={paths.signIn}
          replace
          className="rounded border border-primary-edge bg-primary px-3 py-2 font-bold text-primary-foreground"
        >
          {t('confirm.signIn')}
        </Link>
      </div>
    </main>
  );
}
