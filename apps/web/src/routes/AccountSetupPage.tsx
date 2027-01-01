import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '#components/ui/button';
import { useAnalytics, useAuth } from '@watchline/client';
import { isLongEnoughUsername, MAX_USERNAME_LENGTH, storedUsername } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { AccountMenu } from '../account/AccountMenu';
import { usePreferences } from '../account/usePreferences';
import { type UsernameErrorKey, usernameErrorKey } from '../account/usernameError';
import { WEB_NAMESPACE } from '../i18n/messages';
import { PageTitle, StandaloneCard, StandalonePage, TextField } from '../standalone/StandalonePage';

export function AccountSetupPage() {
  const { t } = useTranslation([WEB_NAMESPACE, SHARED_NAMESPACE]);
  const { updateProfile } = useAuth();
  const { language, theme } = usePreferences();
  const track = useAnalytics();
  const [typed, setTyped] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<UsernameErrorKey | null>(null);
  const username = storedUsername(typed);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await updateProfile({ username, language, theme_preference: theme });
      track('onboarding_completed');
    } catch (failure) {
      setError(usernameErrorKey(failure));
    }
    setSubmitting(false);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex justify-end px-(--page-pad) pt-3">
        <AccountMenu />
      </header>
      <StandalonePage centred={false} className="flex-1 justify-center">
        <StandaloneCard className="gap-5">
          <div className="flex flex-col gap-2">
            <PageTitle>{t('accountSetup.title')}</PageTitle>
            <p className="text-muted-foreground">{t('accountSetup.body')}</p>
          </div>
          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <TextField
              label={t('accountSetup.username')}
              type="text"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={MAX_USERNAME_LENGTH}
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
                setError(null);
              }}
              placeholder={t('accountSetup.usernamePlaceholder')}
              aria-invalid={error !== null}
            />
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            ) : null}
            <Button
              type="submit"
              size="lg"
              disabled={!isLongEnoughUsername(username) || submitting}
            >
              {submitting ? t('accountSetup.submitting') : t('accountSetup.submit')}
            </Button>
          </form>
        </StandaloneCard>
      </StandalonePage>
    </div>
  );
}
