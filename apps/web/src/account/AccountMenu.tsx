import { Link } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { isGuest, type TablesUpdate } from '@watchline/domain';
import { LANGUAGES } from '@watchline/i18n';
import { paths } from '../auth/guard';
import { toasts } from '../toast/appToasts';
import type { ThemePreference } from './preferences';

const themes: ThemePreference[] = ['system', 'light', 'dark'];

/** The top bar's account menu: the User's Language and theme, saved to their profile, and
 *  sign-out. A Guest, who has no Profile settings to save (ADR 0007), is named « Invité »
 *  and can create an account to keep their list, sign in to one (leaving the trial
 *  behind) or end their trial. With no session it is a link to sign in. */
export function AccountMenu() {
  const { t } = useTranslation();
  const { session, profile, updateProfile, signOut } = useAuth();
  const guest = isGuest(session);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  if (!session) {
    return (
      <Link
        to={paths.signIn}
        className="shrink-0 rounded border border-border px-md py-sm font-semibold"
      >
        {t('guest.signIn')}
      </Link>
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
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        className="max-w-28 truncate rounded sm:max-w-40 border border-border px-md py-sm font-semibold"
      >
        {guest ? t('guest.name') : (profile.username ?? t('accountMenu.open'))}
      </button>
      {open ? (
        <div
          id={panelId}
          className="absolute right-0 z-40 mt-sm flex w-64 max-w-[calc(100vw-2rem)] flex-col gap-md rounded border border-border bg-surface p-md shadow-lg"
        >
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
