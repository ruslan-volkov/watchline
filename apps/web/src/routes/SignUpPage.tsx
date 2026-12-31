import { Link } from '@tanstack/react-router';
import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';

import { signUp, useAnalytics, useAuth, useLanguage } from '@watchline/client';
import { isGuest, isLongEnoughPassword, MIN_PASSWORD_LENGTH } from '@watchline/domain';
import { confirmationUrl, paths } from '../auth/guard';
import { type SignUpErrorKey, signUpErrorKey } from '../auth/signUpError';
import { announce } from '../announce/announcements';
import { Logo } from '../brand/Logo';
import { AnalyticsField } from '../lib/AnalyticsField';
import { analytics } from '../lib/webAnalytics';
import { client } from '../lib/supabase';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { PageTitle, StandaloneCard, StandalonePage, TextField } from '../standalone/StandalonePage';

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

  useEffect(() => {
    if (sent) announce(t('signUp.checkEmail'));
  }, [sent, t]);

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
    <StandalonePage>
      <Logo place="page" />
      <StandaloneCard className="gap-5">
        <PageTitle>{t('signUp.title')}</PageTitle>
        {sent ? (
          <p className="text-muted-foreground">{t('signUp.checkEmail')}</p>
        ) : (
          <>
            {guest ? <p className="text-muted-foreground">{t('signUp.guestHint')}</p> : null}
            <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
              <TextField
                label={t('signUp.email')}
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('signIn.emailPlaceholder')}
              />
              <TextField
                label={t('signUp.password')}
                type="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t('signUp.passwordHint')}
              />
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
              <Button
                type="submit"
                size="lg"
                disabled={!email || !isLongEnoughPassword(password) || submitting}
              >
                {submitting ? t('signUp.submitting') : t('signUp.submit')}
              </Button>
            </form>
            <AnalyticsField />
          </>
        )}
      </StandaloneCard>
      {sent ? null : (
        <p className="flex flex-wrap justify-center gap-x-1 text-sm text-muted-foreground">
          {t('signUp.haveAccount')}
          <Link to={paths.signIn} className="font-semibold text-link">
            {t('signUp.signIn')}
          </Link>
        </p>
      )}
      <p className="text-center text-sm">
        <PrivacyLink />
      </p>
    </StandalonePage>
  );
}
