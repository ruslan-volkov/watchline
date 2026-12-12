import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { signUp, useAnalytics, useAuth, useLanguage } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { confirmationUrl, paths } from '../auth/guard';
import { type SignUpErrorKey, signUpErrorKey } from '../auth/signUpError';
import { client } from '../lib/supabase';

const field =
  'w-full min-w-0 rounded border border-border bg-surface px-md py-sm text-textPrimary placeholder:text-textMeta';

/** The minimum password length the project accepts. */
const MIN_PASSWORD = 6;

/** Creating an account with email and password. A Guest keeps their account and its list
 *  (ADR 0007), and stays a Guest until they open the confirmation link in this browser. An
 *  email that already has an account is offered sign-in, which leaves the trial behind. */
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
      // Otherwise the auth listener and the guard move the new User on.
      if (needsConfirmation) setSent(true);
    } catch (failure) {
      setError(signUpErrorKey(failure));
    }
    setSubmitting(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[24rem] flex-col justify-center p-screenPadding">
      <p className="mb-sm font-extrabold tracking-wide text-accentInk">{t('common.brand')}</p>
      <h1 className="mb-md text-2xl font-bold">{t('signUp.title')}</h1>
      {sent ? (
        <p role="status" className="text-textSecondary">
          {t('signUp.checkEmail')}
        </p>
      ) : (
        <>
          {guest ? <p className="mb-md text-textSecondary">{t('signUp.guestHint')}</p> : null}
          <form onSubmit={onSubmit} className="mt-md flex flex-col gap-md" noValidate>
            <label className="flex flex-col gap-xs">
              <span className="text-sm text-textSecondary">{t('signUp.email')}</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('signIn.emailPlaceholder')}
                className={field}
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="text-sm text-textSecondary">{t('signUp.password')}</span>
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t('signUp.passwordHint')}
                className={field}
              />
            </label>
            {error ? (
              <div role="alert" className="flex flex-col gap-xs text-sm">
                <p className="text-danger">{t(error)}</p>
                {error === 'signUp.error.accountExists' ? (
                  <>
                    {guest ? (
                      <p className="text-textSecondary">{t('signUp.guestDropsTrial')}</p>
                    ) : null}
                    <Link to={paths.signIn} className="font-semibold text-accentInk">
                      {t('signUp.signIn')}
                    </Link>
                  </>
                ) : null}
              </div>
            ) : null}
            <button
              type="submit"
              disabled={!email || password.length < MIN_PASSWORD || submitting}
              className="rounded bg-accent px-md py-sm font-bold text-accentText disabled:opacity-50"
            >
              {submitting ? t('signUp.submitting') : t('signUp.submit')}
            </button>
          </form>
          <p className="mt-lg flex flex-wrap justify-center gap-x-xs text-sm text-textSecondary">
            {t('signUp.haveAccount')}
            <Link to={paths.signIn} className="font-semibold text-accentInk">
              {t('signUp.signIn')}
            </Link>
          </p>
        </>
      )}
    </main>
  );
}
