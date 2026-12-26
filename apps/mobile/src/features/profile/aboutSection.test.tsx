import { act } from 'react';
import { Linking } from 'react-native';
import { createRoot } from 'test-renderer';

import { AboutSection } from '@/features/profile/AboutSection';
import { i18n } from '@/lib/i18n';

jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: {}, typography: {} }),
}));
jest.mock('@/contexts/DensityContext', () => ({ useDensity: () => ({ spacing: {} }) }));
jest.mock('react-i18next', () => ({
  useTranslation: (namespace: string) => ({
    t: jest.requireActual('@/lib/i18n').i18n.getFixedT(null, namespace),
  }),
}));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('../../../assets/tmdb-logo.svg', () => 'the TMDB logo');

async function renderAbout() {
  const root = createRoot();
  await act(async () => root.render(<AboutSection />));
  return root.container;
}

const FIRST_RENDER_LOADS_REACT_NATIVE_MS = 30_000;
beforeAll(renderAbout, FIRST_RENDER_LOADS_REACT_NATIVE_MS);
afterEach(() => i18n.changeLanguage('fr'));

describe('the About section of Profile', () => {
  it.each([
    [
      'en',
      'ABOUT',
      'Movie and series details and pictures come from TMDB.',
      'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
    ],
    [
      'fr',
      'À PROPOS',
      'Les informations et les images des films et des séries viennent de TMDB.',
      'Cette application utilise TMDB et les API de TMDB, mais elle n’est ni soutenue, ni certifiée, ni approuvée de quelque manière que ce soit par TMDB.',
    ],
  ])('credits TMDB in %s', async (language, ...credit) => {
    await i18n.changeLanguage(language);

    const screen = await renderAbout();
    for (const text of credit) {
      expect(screen.queryAll((node) => node.children.includes(text))).not.toHaveLength(0);
    }
  });

  it('opens TMDB’s site from its logo, announced once as a link', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await i18n.changeLanguage('en');
    const screen = await renderAbout();

    const links = screen.queryAll((node) => node.props.accessibilityRole === 'link');
    expect(links.map((link) => link.props.accessibilityLabel)).toEqual(['The TMDB website']);
    await act(async () => links[0]?.props.onClick({ nativeEvent: {}, stopPropagation() {} }));

    expect(openURL).toHaveBeenCalledWith('https://www.themoviedb.org');
  });
});
