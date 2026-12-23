import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest } from '@watchline/domain';
import { paths } from '../auth/guard';
import { AnalyticsField } from '../lib/AnalyticsField';
import { toasts } from '../toast/appToasts';
import { MenuPanel } from './MenuPanel';
import { FeedbackMenuItem } from '../feedback-prototype/FeedbackPrototype';
import { PreferenceFields } from './PreferenceFields';

const buttonClass = 'rounded border border-border px-md py-sm font-semibold';

export function AccountMenu() {
  const { t } = useTranslation();
  const { session, profile, signOut } = useAuth();
  const guest = isGuest(session);

  if (!session) {
    return (
      <div className="flex shrink-0 items-center gap-sm">
        <MenuPanel label={t('accountMenu.settings')} className={buttonClass}>
          <PreferenceFields />
          <AnalyticsField />
          <FeedbackMenuItem />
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
            className="rounded bg-accent px-md py-sm text-left font-bold text-accentText"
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
      <FeedbackMenuItem />
      <button
        type="button"
        onClick={() => {
          signOut().catch(toasts.failed);
        }}
        className={`${buttonClass} text-left text-danger`}
      >
        {guest ? t('guest.endTrial') : t('accountMenu.signOut')}
      </button>
    </MenuPanel>
  );
}
