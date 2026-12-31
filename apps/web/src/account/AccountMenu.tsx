import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { panelLineClasses } from '#components/ui/panel';
import { AboutRow } from '../about/AboutRow';
import { Icon } from '../icons/Icon';
import { paths } from '../auth/guard';
import { AnalyticsField } from '../lib/AnalyticsField';
import { PrivacyLink } from '../privacy/PrivacyLink';
import { toasts } from '../toast/appToasts';
import { AccountPanel } from './AccountPanel';
import { DeleteAccountButton } from './DeleteAccountButton';
import { KeyboardShortcutsField } from './KeyboardShortcutsField';
import { PreferenceFields } from './PreferenceFields';

const triggerClass =
  'min-h-[42px] rounded-full border-2 border-input bg-card px-4 font-semibold whitespace-nowrap hover:bg-accent max-[599px]:px-3';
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
      <div className="flex shrink-0 items-center gap-1.5">
        <AccountPanel
          label={t('accountMenu.settings')}
          icon="settings"
          className="inline-flex size-[42px] shrink-0 items-center justify-center rounded-full hover:bg-accent"
        >
          <PreferenceFields />
          <KeyboardShortcutsField />
          <div className="px-3.5">
            <AnalyticsField />
          </div>
          <Footnotes />
        </AccountPanel>
        <Link
          to={paths.signIn}
          className={`inline-flex shrink-0 items-center justify-center ${triggerClass} max-[599px]:size-[42px] max-[599px]:px-0`}
        >
          <Icon name="person" className="size-5 min-[600px]:hidden" />
          <span className="max-[599px]:sr-only">{t('guest.signIn')}</span>
        </Link>
      </div>
    );
  }
  if (!profile) return null;

  return (
    <AccountPanel
      label={guest ? t('guest.name') : (profile.username ?? t('accountMenu.open'))}
      className={`max-w-28 truncate min-[900px]:max-w-40 ${triggerClass}`}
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
      <KeyboardShortcutsField />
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
