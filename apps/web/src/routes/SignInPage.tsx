import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';

import { signIn, useAnalytics, useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { paths } from '../auth/guard';
import { type SignInErrorKey, signInErrorKey } from '../auth/signInError';
import { Logo } from '../brand/Logo';
import { AnalyticsField } from '../lib/AnalyticsField';
import { analytics } from '../lib/webAnalytics';
import { client } from '../lib/supabase';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { PageTitle, StandaloneCard, StandalonePage, TextField } from '../standalone/StandalonePage';

export function SignInPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const track = useAnalytics();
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
      track('signed_in', { method: 'email' });
    } catch (failure) {
      setError(signInErrorKey(failure, analytics.reportAuthFailure));
    }
    setSubmitting(false);
  };

  return (
    <StandalonePage>
      <Logo place="page" />
      <StandaloneCard className="gap-5">
        <PageTitle>{t('signIn.tagline')}</PageTitle>
        {isGuest(session) ? (
          <p role="note" className="text-sm text-muted-foreground">
            {t('signIn.guestDropsTrial')}
          </p>
        ) : null}
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <TextField
            label={t('signIn.email')}
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t('signIn.emailPlaceholder')}
          />
          <TextField
            label={t('signIn.password')}
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {t(error)}
            </p>
          ) : null}
          <Button type="submit" size="lg" disabled={!email || !password || submitting}>
            {submitting ? t('signIn.submitting') : t('signIn.submit')}
          </Button>
        </form>
        <AnalyticsField />
      </StandaloneCard>
      <p className="flex flex-wrap justify-center gap-x-1 text-sm text-muted-foreground">
        {t('signIn.noAccount')}
        <Link to={paths.signUp} className="font-semibold text-link">
          {t('signIn.signUp')}
        </Link>
      </p>
      <p className="text-center text-sm">
        <PrivacyLink />
      </p>
    </StandalonePage>
  );
}
