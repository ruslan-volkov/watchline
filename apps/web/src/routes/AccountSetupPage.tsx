import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAnalytics, useAuth } from '@watchline/client';
import { isLongEnoughUsername, MAX_USERNAME_LENGTH, storedUsername } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { AccountMenu } from '../account/AccountMenu';
import { type UsernameErrorKey, usernameErrorKey } from '../account/usernameError';
import { authFieldClass } from '../auth/authForm';
import { WEB_NAMESPACE } from '../i18n/messages';

export function AccountSetupPage() {
  const { t } = useTranslation([WEB_NAMESPACE, SHARED_NAMESPACE]);
  const { updateProfile } = useAuth();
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
      await updateProfile({ username });
      track('onboarding_completed');
    } catch (failure) {
      setError(usernameErrorKey(failure));
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-dvh">
      <header className="flex justify-end p-screenPadding">
        <AccountMenu />
      </header>
      <main className="mx-auto w-full max-w-[24rem] p-screenPadding">
        <h1 className="mb-2 text-2xl font-bold">{t('accountSetup.title')}</h1>
        <p className="text-muted-foreground">{t('accountSetup.body')}</p>
        <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-3" noValidate>
          <label className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">{t('accountSetup.username')}</span>
            <input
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
            disabled={!isLongEnoughUsername(username) || submitting}
            className="rounded border border-primary-edge bg-primary px-3 py-2 font-bold text-primary-foreground disabled:opacity-50"
          >
            {submitting ? t('accountSetup.submitting') : t('accountSetup.submit')}
          </button>
        </form>
      </main>
    </div>
  );
}
