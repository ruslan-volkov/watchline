import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest, type TablesUpdate } from '@watchline/domain';
import { LANGUAGES } from '@watchline/i18n';
import { paths } from '../auth/guard';
import { toasts } from '../toast/appToasts';
import { AnalyticsCheckbox } from './AnalyticsCheckbox';
import type { ThemePreference } from './preferences';
import { menuPanelClass, useMenu } from './useMenu';

const themes: ThemePreference[] = ['system', 'light', 'dark'];

export function AccountMenu() {
  const { t } = useTranslation();
  const { session, profile, updateProfile, signOut } = useAuth();
  const guest = isGuest(session);
  const { open, menu, toggle, panelId } = useMenu();

  if (!session) {
    return (
      <div ref={menu} className="relative shrink-0">
        <button
          type="button"
          {...toggle}
          className="rounded border border-border px-md py-sm font-semibold"
        >
          {t('guest.signIn')}
        </button>
        {open ? (
          <div id={panelId} className={menuPanelClass}>
            <Link
              to={paths.signIn}
              className="rounded bg-accent px-md py-sm text-left font-bold text-accentText"
            >
              {t('guest.signIn')}
            </Link>
            <AnalyticsCheckbox />
          </div>
        ) : null}
      </div>
    );
  }
  if (!profile) return null;

  const save = (patch: TablesUpdate<'profiles'>) => {
    updateProfile(patch).catch(toasts.failed);
  };

  return (
    <div ref={menu} className="relative">
      <button
        type="button"
        {...toggle}
        className="max-w-28 truncate rounded sm:max-w-40 border border-border px-md py-sm font-semibold"
      >
        {guest ? t('guest.name') : (profile.username ?? t('accountMenu.open'))}
      </button>
      {open ? (
        <div id={panelId} className={menuPanelClass}>
          {guest ? (
            <>
              <Link
                to={paths.signUp}
                className="rounded bg-accent px-md py-sm text-left font-bold text-accentText"
              >
                {t('guest.signUp')}
              </Link>
              <Link
                to={paths.signIn}
                className="rounded border border-border px-md py-sm font-semibold"
              >
                {t('guest.signIn')}
              </Link>
            </>
          ) : (
            <>
              <fieldset className="flex flex-col gap-xs">
                <legend className="mb-xs text-sm text-textSecondary">
                  {t('accountMenu.language')}
                </legend>
                {LANGUAGES.map((language) => (
                  <label key={language} className="flex items-center gap-sm" lang={language}>
                    <input
                      type="radio"
                      name="language"
                      checked={profile.language === language}
                      onChange={() => save({ language })}
                    />
                    {t(`accountMenu.languages.${language}`)}
                  </label>
                ))}
              </fieldset>
              <fieldset className="flex flex-col gap-xs">
                <legend className="mb-xs text-sm text-textSecondary">
                  {t('accountMenu.theme')}
                </legend>
                {themes.map((theme) => (
                  <label key={theme} className="flex items-center gap-sm">
                    <input
                      type="radio"
                      name="theme"
                      checked={profile.theme_preference === theme}
                      onChange={() => save({ theme_preference: theme })}
                    />
                    {t(`accountMenu.themes.${theme}`)}
                  </label>
                ))}
              </fieldset>
            </>
          )}
          <AnalyticsCheckbox />
          <button
            type="button"
            onClick={() => {
              signOut().catch(toasts.failed);
            }}
            className="rounded border border-border px-md py-sm text-left font-semibold text-danger"
          >
            {guest ? t('guest.endTrial') : t('accountMenu.signOut')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
