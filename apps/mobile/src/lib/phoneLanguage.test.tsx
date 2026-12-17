import { useAuth } from '@watchline/client';
import type { Language } from '@watchline/i18n';
import { getLocales } from 'expo-localization';
import { act } from 'react';
import { createRoot } from 'test-renderer';

import { i18n } from './i18n';
import { usePhoneLanguage } from './phoneLanguage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageTag: 'fr-FR' }]),
}));
jest.mock('@watchline/client', () => ({ useAuth: jest.fn() }));

function deviceSpeaks(languageTag: string) {
  jest
    .mocked(getLocales)
    .mockReturnValue([{ languageTag }] as unknown as ReturnType<typeof getLocales>);
}

function signedInAs(profile: { language: Language } | null) {
  jest.mocked(useAuth).mockReturnValue({ profile } as ReturnType<typeof useAuth>);
}

function Probe({ onLanguage }: { onLanguage: (language: Language) => void }) {
  onLanguage(usePhoneLanguage());
  return null;
}

function phone() {
  let spoken: Language | undefined;
  const root = createRoot();
  const render = () =>
    act(() =>
      root.render(
        <Probe
          onLanguage={(language) => {
            spoken = language;
          }}
        />,
      ),
    );
  render();
  return {
    rerender: render,
    speaks: () => ({ app: spoken, i18n: i18n.language }),
  };
}

afterEach(() => act(() => i18n.changeLanguage('fr')));

describe('usePhoneLanguage: the Language the phone speaks', () => {
  it('follows the device before sign-in, English on a device in another language', () => {
    deviceSpeaks('en-GB');
    signedInAs(null);
    expect(phone().speaks()).toEqual({ app: 'en', i18n: 'en' });

    deviceSpeaks('de-DE');
    expect(phone().speaks()).toEqual({ app: 'en', i18n: 'en' });
  });

  it('follows the profile once signed in, whatever the device speaks', () => {
    deviceSpeaks('fr-FR');
    signedInAs({ language: 'en' });
    expect(phone().speaks()).toEqual({ app: 'en', i18n: 'en' });
  });

  it('changes live when the profile’s Language changes, and returns to the device’s after sign-out', () => {
    deviceSpeaks('en-US');
    signedInAs({ language: 'fr' });
    const app = phone();
    expect(app.speaks()).toEqual({ app: 'fr', i18n: 'fr' });

    signedInAs({ language: 'en' });
    app.rerender();
    expect(app.speaks()).toEqual({ app: 'en', i18n: 'en' });

    signedInAs({ language: 'fr' });
    app.rerender();
    expect(app.speaks()).toEqual({ app: 'fr', i18n: 'fr' });

    signedInAs(null);
    app.rerender();
    expect(app.speaks()).toEqual({ app: 'en', i18n: 'en' });
  });
});
