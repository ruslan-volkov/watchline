import { useTranslation } from 'react-i18next';

import { AccountMenu } from '../account/AccountMenu';

/** Where the guard sends a User with no Username: onboarding comes to the web with
 *  sign-up, so they finish it on the phone. The account menu stays, to sign out. */
export function AccountSetupPage() {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh">
      <header className="flex justify-end p-screenPadding">
        <AccountMenu />
      </header>
      <main className="mx-auto w-full max-w-[28rem] p-screenPadding">
        <h1 className="mb-md text-2xl font-bold">{t('accountSetup.title')}</h1>
        <p className="text-textSecondary">{t('accountSetup.body')}</p>
      </main>
    </div>
  );
}
