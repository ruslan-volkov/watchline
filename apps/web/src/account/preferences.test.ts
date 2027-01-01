import {
  choosePreference,
  createBrowserPreferences,
  type PreferenceStorage,
  resolvePreferences,
  themeClass,
} from './preferences';

describe('themeClass', () => {
  it('pins the light or dark scheme the User chose', () => {
    expect(themeClass('light')).toBe('light');
    expect(themeClass('dark')).toBe('dark');
  });

  it("leaves the computer's light or dark mode in charge for « system »", () => {
    expect(themeClass('system')).toBeNull();
  });

  it("follows the computer's mode before sign-in", () => {
    expect(themeClass(undefined)).toBeNull();
  });
});

describe('resolvePreferences', () => {
  const browserChoice = { language: 'fr', theme: 'dark' } as const;

  it("uses the profile's Language and theme over the browser's choice", () => {
    expect(
      resolvePreferences({
        profile: { username: 'ada', language: 'en', theme_preference: 'light' },
        browser: browserChoice,
        browserLanguage: 'fr-FR',
      }),
    ).toEqual({ language: 'en', theme: 'light' });
  });

  it("uses the browser's choice over the profile of someone with no Username yet, a Guest's included", () => {
    const profile = { username: null, language: 'en', theme_preference: 'system' } as const;

    expect(
      resolvePreferences({ profile, browser: browserChoice, browserLanguage: 'en-US' }),
    ).toEqual({ language: 'fr', theme: 'dark' });
    expect(
      resolvePreferences({
        profile,
        browser: { language: null, theme: null },
        browserLanguage: 'fr-FR',
      }),
    ).toEqual({ language: 'en', theme: 'system' });
  });

  it("uses the browser's choice when there is no profile", () => {
    expect(
      resolvePreferences({ profile: null, browser: browserChoice, browserLanguage: 'en-US' }),
    ).toEqual({ language: 'fr', theme: 'dark' });
  });

  it("falls back to the browser's language and « system » when nothing was chosen", () => {
    expect(
      resolvePreferences({
        profile: null,
        browser: { language: null, theme: null },
        browserLanguage: 'fr-CA',
      }),
    ).toEqual({ language: 'fr', theme: 'system' });
    expect(
      resolvePreferences({
        profile: null,
        browser: { language: null, theme: null },
        browserLanguage: 'de-DE',
      }),
    ).toEqual({ language: 'en', theme: 'system' });
  });
});

function memoryStorage(): PreferenceStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    read: (key) => values.get(key) ?? null,
    write: (key, value) => {
      values.set(key, value);
    },
  };
}

const blockedStorage: PreferenceStorage = {
  read: () => {
    throw new Error('SecurityError');
  },
  write: () => {
    throw new Error('SecurityError');
  },
};

describe('createBrowserPreferences', () => {
  it('has no choice in a fresh browser', () => {
    const preferences = createBrowserPreferences(memoryStorage());
    expect(preferences.language()).toBeNull();
    expect(preferences.theme()).toBeNull();
  });

  it('keeps a chosen Language and theme across page loads', () => {
    const storage = memoryStorage();
    const firstVisit = createBrowserPreferences(storage);
    firstVisit.setLanguage('fr');
    firstVisit.setTheme('dark');

    const reload = createBrowserPreferences(storage);
    expect(reload.language()).toBe('fr');
    expect(reload.theme()).toBe('dark');
  });

  it('turns the keyboard shortcuts on in a fresh browser', () => {
    expect(createBrowserPreferences(memoryStorage()).shortcuts()).toBe(true);
  });

  it('keeps the keyboard shortcuts off across page loads once they are turned off', () => {
    const storage = memoryStorage();
    const firstVisit = createBrowserPreferences(storage);
    const listener = jest.fn();
    firstVisit.subscribe(listener);

    firstVisit.setShortcuts(false);

    expect(firstVisit.shortcuts()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(createBrowserPreferences(storage).shortcuts()).toBe(false);
    createBrowserPreferences(storage).setShortcuts(true);
    expect(createBrowserPreferences(storage).shortcuts()).toBe(true);
  });

  it('ignores a stored value it does not know', () => {
    const storage = memoryStorage();
    createBrowserPreferences(storage).setLanguage('fr');
    createBrowserPreferences(storage).setTheme('dark');
    for (const key of storage.values.keys()) storage.values.set(key, 'klingon');

    const reload = createBrowserPreferences(storage);
    expect(reload.language()).toBeNull();
    expect(reload.theme()).toBeNull();
  });

  it('tells its subscribers when a choice changes, until they unsubscribe', () => {
    const preferences = createBrowserPreferences(memoryStorage());
    const listener = jest.fn();
    const unsubscribe = preferences.subscribe(listener);

    preferences.setLanguage('fr');
    preferences.setTheme('light');
    expect(listener).toHaveBeenCalledTimes(2);

    preferences.setTheme('light');
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    preferences.setLanguage('en');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('still applies a choice for the visit when storage is blocked', () => {
    const preferences = createBrowserPreferences(blockedStorage);
    const listener = jest.fn();
    preferences.subscribe(listener);

    expect(preferences.language()).toBeNull();
    preferences.setLanguage('fr');
    preferences.setTheme('dark');

    expect(preferences.language()).toBe('fr');
    expect(preferences.theme()).toBe('dark');
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe('choosePreference', () => {
  it('saves a choice in the browser when there is no profile', async () => {
    const browser = createBrowserPreferences(memoryStorage());

    await choosePreference(browser, { language: 'fr' }, null);
    await choosePreference(browser, { theme: 'dark' }, null);

    expect(browser.language()).toBe('fr');
    expect(browser.theme()).toBe('dark');
  });

  it('saves a choice to the profile and in the browser', async () => {
    const browser = createBrowserPreferences(memoryStorage());
    const saveToProfile = jest.fn().mockResolvedValue(undefined);

    await choosePreference(browser, { language: 'fr' }, saveToProfile);
    await choosePreference(browser, { theme: 'dark' }, saveToProfile);

    expect(saveToProfile).toHaveBeenNthCalledWith(1, { language: 'fr' });
    expect(saveToProfile).toHaveBeenNthCalledWith(2, { theme_preference: 'dark' });
    expect(browser.language()).toBe('fr');
    expect(browser.theme()).toBe('dark');
  });

  it('keeps the choice in the browser when the profile save fails', async () => {
    const browser = createBrowserPreferences(memoryStorage());
    const failure = new Error('offline');

    await expect(
      choosePreference(browser, { language: 'fr' }, () => Promise.reject(failure)),
    ).rejects.toBe(failure);
    expect(browser.language()).toBe('fr');
  });
});
