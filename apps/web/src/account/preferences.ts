import { Constants, type Enums } from '@watchline/domain';
import { appLanguage, LANGUAGES, type Language } from '@watchline/i18n';

export type ThemePreference = Enums<'theme_pref'>;

export const THEMES: readonly ThemePreference[] = Constants.public.Enums.theme_pref;

export function themeClass(preference: ThemePreference | undefined): 'light' | 'dark' | null {
  return preference === 'light' || preference === 'dark' ? preference : null;
}

export interface BrowserChoice {
  language: Language | null;
  theme: ThemePreference | null;
}

export interface PagePreferences {
  language: Language;
  theme: ThemePreference;
}

export function resolvePreferences({
  profile,
  browser,
  browserLanguage,
}: {
  profile: {
    username: string | null;
    language: Language;
    theme_preference: ThemePreference;
  } | null;
  browser: BrowserChoice;
  browserLanguage: string | null | undefined;
}): PagePreferences {
  const chosenLanguage = browser.language ? { language: browser.language } : null;
  if (profile?.username) return { language: profile.language, theme: profile.theme_preference };
  return {
    language: appLanguage(chosenLanguage ?? profile, browserLanguage),
    theme: browser.theme ?? profile?.theme_preference ?? 'system',
  };
}

export interface PreferenceStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
}

export interface BrowserPreferences {
  language(): Language | null;
  theme(): ThemePreference | null;
  setLanguage(language: Language): void;
  setTheme(theme: ThemePreference): void;
  shortcuts(): boolean;
  setShortcuts(on: boolean): void;
  subscribe(listener: () => void): () => void;
}

const LANGUAGE_KEY = 'watchline-language';
const THEME_KEY = 'watchline-theme';
const SHORTCUTS_KEY = 'watchline-shortcuts';
const SHORTCUTS: readonly ('on' | 'off')[] = ['on', 'off'];

function readKnown<T extends string>(
  storage: PreferenceStorage,
  key: string,
  known: readonly T[],
): T | null {
  try {
    const value = storage.read(key);
    return known.find((candidate) => candidate === value) ?? null;
  } catch {
    return null;
  }
}

function writeQuietly(storage: PreferenceStorage, key: string, value: string) {
  try {
    storage.write(key, value);
  } catch {}
}

export function createBrowserPreferences(storage: PreferenceStorage): BrowserPreferences {
  let language = readKnown(storage, LANGUAGE_KEY, LANGUAGES);
  let theme = readKnown(storage, THEME_KEY, THEMES);
  let shortcuts = readKnown(storage, SHORTCUTS_KEY, SHORTCUTS) !== 'off';
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };

  return {
    language: () => language,
    theme: () => theme,
    setLanguage(next) {
      if (next === language) return;
      language = next;
      writeQuietly(storage, LANGUAGE_KEY, next);
      notify();
    },
    setTheme(next) {
      if (next === theme) return;
      theme = next;
      writeQuietly(storage, THEME_KEY, next);
      notify();
    },
    shortcuts: () => shortcuts,
    setShortcuts(on) {
      if (on === shortcuts) return;
      shortcuts = on;
      writeQuietly(storage, SHORTCUTS_KEY, on ? 'on' : 'off');
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type PreferenceChoice = { language: Language } | { theme: ThemePreference };

export type SaveToProfile = (
  patch: { language: Language } | { theme_preference: ThemePreference },
) => Promise<unknown>;

export async function choosePreference(
  browser: BrowserPreferences,
  choice: PreferenceChoice,
  saveToProfile: SaveToProfile | null,
): Promise<void> {
  if ('language' in choice) {
    browser.setLanguage(choice.language);
    await saveToProfile?.({ language: choice.language });
  } else {
    browser.setTheme(choice.theme);
    await saveToProfile?.({ theme_preference: choice.theme });
  }
}
