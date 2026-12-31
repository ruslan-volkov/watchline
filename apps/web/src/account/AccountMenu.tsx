import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { panelLineClasses } from '#components/ui/panel';
import { AboutRow } from '../about/AboutRow';
import { paths } from '../auth/guard';
import { AnalyticsField } from '../lib/AnalyticsField';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { toasts } from '../toast/appToasts';
import { AccountPanel } from './AccountPanel';
import { DeleteAccountButton } from './DeleteAccountButton';
import { PreferenceFields } from './PreferenceFields';

const triggerClass =
  'min-h-10 rounded-full border-2 border-input bg-card px-4 font-semibold hover:bg-accent';
const lineClass = `${panelLineClasses} hover:bg-accent`;

function Footnotes() {
  return (
    <>
      <p className="px-3.5 text-sm">
        <PrivacyLink />
      </p>
      <AboutRow />
    </>
  );
}

export function AccountMenu() {
  const { t } = useTranslation();
  const { session, profile, signOut } = useAuth();
  const guest = isGuest(session);

  if (!session) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <AccountPanel label={t('accountMenu.settings')} className={triggerClass}>
          <PreferenceFields />
          <div className="px-3.5">
            <AnalyticsField />
          </div>
          <Footnotes />
        </AccountPanel>
        <Link to={paths.signIn} className={`inline-flex shrink-0 items-center ${triggerClass}`}>
          {t('guest.signIn')}
        </Link>
      </div>
    );
  }
  if (!profile) return null;

  return (
    <AccountPanel
      label={guest ? t('guest.name') : (profile.username ?? t('accountMenu.open'))}
      className={`max-w-28 truncate sm:max-w-40 ${triggerClass}`}
    >
      {guest ? (
        <div className="flex flex-col gap-0.5">
          <Link
            to={paths.signUp}
            className={`${panelLineClasses} border-2 border-primary-edge bg-primary font-bold text-primary-foreground`}
          >
            {t('guest.signUp')}
          </Link>
          <Link to={paths.signIn} className={lineClass}>
            {t('guest.signIn')}
          </Link>
        </div>
      ) : null}
      <PreferenceFields />
      <div className="px-3.5">
        <AnalyticsField />
      </div>
      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => {
            signOut().catch(toasts.failed);
          }}
          className={lineClass}
        >
          {guest ? t('guest.endTrial') : t('accountMenu.signOut')}
        </button>
        {guest ? null : <DeleteAccountButton className={`${lineClass} text-destructive`} />}
      </div>
      <Footnotes />
    </AccountPanel>
  );
}
