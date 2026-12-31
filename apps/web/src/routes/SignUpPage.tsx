import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { signUp, useAnalytics, useAuth, useLanguage } from '@watchline/client';
import { isGuest, isLongEnoughPassword, MIN_PASSWORD_LENGTH } from '@watchline/domain';
import { confirmationUrl, paths } from '../auth/guard';
import { authFieldClass } from '../auth/authForm';
import { type SignUpErrorKey, signUpErrorKey } from '../auth/signUpError';
import { Logo } from '../brand/Logo';
import { AnalyticsField } from '../lib/AnalyticsField';
import { analytics } from '../lib/webAnalytics';
import { client } from '../lib/supabase';
import { PrivacyLink } from '../privacy/PrivacyLink';

export function SignUpPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const language = useLanguage();
  const track = useAnalytics();
  const guest = isGuest(session);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<SignUpErrorKey | null>(null);
  const [sent, setSent] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { needsConfirmation } = await signUp(client, email, password, {
        language,
        confirmationUrl: confirmationUrl(window.location.origin),
      });
      track('signed_up', { method: 'email' });
      if (needsConfirmation) setSent(true);
    } catch (failure) {
      setError(signUpErrorKey(failure, analytics.reportAuthFailure));
    }
    setSubmitting(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[24rem] flex-col justify-center p-screenPadding">
      <div className="mb-3">
        <Logo place="page" />
      </div>
      <h1 className="mb-3 text-2xl font-bold">{t('signUp.title')}</h1>
      {sent ? (
        <p role="status" className="text-muted-foreground">
          {t('signUp.checkEmail')}
        </p>
      ) : (
        <>
          {guest ? <p className="mb-3 text-muted-foreground">{t('signUp.guestHint')}</p> : null}
          <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-3" noValidate>
            <label className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">{t('signUp.email')}</span>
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
              <span className="text-sm text-muted-foreground">{t('signUp.password')}</span>
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t('signUp.passwordHint')}
                className={authFieldClass}
              />
            </label>
            {error ? (
              <div role="alert" className="flex flex-col gap-1 text-sm">
                <p className="text-destructive">{t(error)}</p>
                {error === 'signUp.error.accountExists' ? (
                  <>
                    {guest ? (
                      <p className="text-muted-foreground">{t('signUp.guestDropsTrial')}</p>
                    ) : null}
                    <Link to={paths.signIn} className="font-semibold text-link">
                      {t('signUp.signIn')}
                    </Link>
                  </>
                ) : null}
              </div>
            ) : null}
            <button
              type="submit"
              disabled={!email || !isLongEnoughPassword(password) || submitting}
              className="rounded border border-primary-edge bg-primary px-3 py-2 font-bold text-primary-foreground disabled:opacity-50"
            >
              {submitting ? t('signUp.submitting') : t('signUp.submit')}
            </button>
          </form>
          <div className="mt-5">
            <AnalyticsField />
          </div>
          <p className="mt-5 flex flex-wrap justify-center gap-x-1 text-sm text-muted-foreground">
            {t('signUp.haveAccount')}
            <Link to={paths.signIn} className="font-semibold text-link">
              {t('signUp.signIn')}
            </Link>
          </p>
        </>
      )}
      <p className="mt-3 text-center text-sm">
        <PrivacyLink />
      </p>
    </main>
  );
}
