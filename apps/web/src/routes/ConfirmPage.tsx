import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { signInFromLink } from '@watchline/client';
import { paths } from '../auth/guard';
import { client } from '../lib/supabase';

/** Where an e-mail confirmation link leads back to: signs the User in from the link, after
 *  which the guard moves them on. A link that can't sign in says the address may be
 *  confirmed all the same, and offers to sign in. */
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
        <p className="text-textSecondary">{t('confirm.signingIn')}</p>
      </main>
    );
  }
  return (
    <main className="flex min-h-dvh items-center justify-center p-screenPadding">
      <div role="alert" className="flex max-w-[28rem] flex-col items-start gap-sm">
        <h1 className="text-2xl font-bold">{t('confirm.failedTitle')}</h1>
        <p className="text-textSecondary">{t('confirm.failedBody')}</p>
        <Link
          to={paths.signIn}
          replace
          className="rounded bg-accent px-md py-sm font-bold text-accentText"
        >
          {t('confirm.signIn')}
        </Link>
      </div>
    </main>
  );
}
