import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { AboutRow } from '../about/AboutRow';
import { paths } from '../auth/guard';
import { AnalyticsField } from '../lib/AnalyticsField';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { toasts } from '../toast/appToasts';
import { DeleteAccountButton } from './DeleteAccountButton';
import { MenuPanel } from './MenuPanel';
import { PreferenceFields } from './PreferenceFields';

const buttonClass = 'rounded border border-border px-3 py-2 font-semibold';

export function AccountMenu() {
  const { t } = useTranslation();
  const { session, profile, signOut } = useAuth();
  const guest = isGuest(session);

  if (!session) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <MenuPanel label={t('accountMenu.settings')} className={buttonClass}>
          <PreferenceFields />
          <AnalyticsField />
          <p className="text-sm">
            <PrivacyLink />
          </p>
          <AboutRow />
        </MenuPanel>
        <Link to={paths.signIn} className={`shrink-0 ${buttonClass}`}>
          {t('guest.signIn')}
        </Link>
      </div>
    );
  }
  if (!profile) return null;

  return (
    <MenuPanel
      label={guest ? t('guest.name') : (profile.username ?? t('accountMenu.open'))}
      className={`max-w-28 truncate sm:max-w-40 ${buttonClass}`}
    >
      {guest ? (
        <>
          <Link
            to={paths.signUp}
            className="rounded border border-primary-edge bg-primary px-3 py-2 text-left font-bold text-primary-foreground"
          >
            {t('guest.signUp')}
          </Link>
          <Link to={paths.signIn} className={buttonClass}>
            {t('guest.signIn')}
          </Link>
        </>
      ) : null}
      <PreferenceFields />
      <AnalyticsField />
      <button
        type="button"
        onClick={() => {
          signOut().catch(toasts.failed);
        }}
        className={`${buttonClass} text-left text-destructive`}
      >
        {guest ? t('guest.endTrial') : t('accountMenu.signOut')}
      </button>
      {guest ? null : <DeleteAccountButton />}
      <p className="text-sm">
        <PrivacyLink />
      </p>
      <AboutRow />
    </MenuPanel>
  );
}
