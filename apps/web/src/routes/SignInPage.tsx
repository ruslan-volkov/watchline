import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { signIn, useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { paths } from '../auth/guard';
import { authFieldClass } from '../auth/authForm';
import { type SignInErrorKey, signInErrorKey } from '../auth/signInError';
import { Logo } from '../brand/Logo';
import { AnalyticsField } from '../lib/AnalyticsField';
import { analytics } from '../lib/webAnalytics';
import { client } from '../lib/supabase';
import { PrivacyLink } from '../privacy/PrivacyLink';

export function SignInPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<SignInErrorKey | null>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await signIn(client, email, password);
    } catch (failure) {
      setError(signInErrorKey(failure, analytics.reportAuthFailure));
    }
    setSubmitting(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[24rem] flex-col justify-center p-screenPadding">
      <div className="mb-3">
        <Logo place="page" />
      </div>
      <h1 className="mb-7 text-2xl font-bold">{t('signIn.tagline')}</h1>
      {isGuest(session) ? (
        <p role="note" className="mb-5 text-sm text-muted-foreground">
          {t('signIn.guestDropsTrial')}
        </p>
      ) : null}
      <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">{t('signIn.email')}</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t('signIn.emailPlaceholder')}
            className={authFieldClass}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">{t('signIn.password')}</span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={authFieldClass}
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {t(error)}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={!email || !password || submitting}
          className="rounded border border-primary-edge bg-primary px-3 py-2 font-bold text-primary-foreground disabled:opacity-50"
        >
          {submitting ? t('signIn.submitting') : t('signIn.submit')}
        </button>
      </form>
      <div className="mt-5">
        <AnalyticsField />
      </div>
      <p className="mt-5 flex flex-wrap justify-center gap-x-1 text-sm text-muted-foreground">
        {t('signIn.noAccount')}
        <Link to={paths.signUp} className="font-semibold text-link">
          {t('signIn.signUp')}
        </Link>
      </p>
      <p className="mt-3 text-center text-sm">
        <PrivacyLink />
      </p>
    </main>
  );
}
