import { act } from 'react';
import { Linking } from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { AboutRow } from '@/features/profile/AboutRow';
import { i18n } from '@/lib/i18n';

const NOTICE = {
  en: 'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
  fr: 'Cette application utilise TMDB et les API de TMDB, mais elle n’est ni soutenue, ni certifiée, ni approuvée de quelque manière que ce soit par TMDB.',
};

jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('react-i18next', () => ({
  useTranslation: (namespace: string) => ({
    t: jest.requireActual('@/lib/i18n').i18n.getFixedT(null, namespace),
  }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('../../../assets/tmdb-logo.svg', () => 'the TMDB logo');

async function renderAbout() {
  const root = createRoot();
  await act(async () => root.render(<AboutRow onOpened={jest.fn()} />));
  return root.container;
}

const withRole = (screen: TestInstance, role: string) =>
  screen.queryAll((node) => node.props.accessibilityRole === role);

const saying = (screen: TestInstance, text: string) =>
  screen.queryAll((node) => node.children.includes(text));

const press = (node: TestInstance | undefined) =>
  act(async () => node?.props.onClick({ nativeEvent: {}, stopPropagation() {} }));

const isExpanded = (screen: TestInstance) =>
  withRole(screen, 'button').map((row) => row.props.accessibilityState.expanded);

const FIRST_RENDER_LOADS_REACT_NATIVE_MS = 30_000;
beforeAll(renderAbout, FIRST_RENDER_LOADS_REACT_NATIVE_MS);
afterEach(() => i18n.changeLanguage('fr'));

describe('the About row of Profile', () => {
  it.each([
    ['en', 'About'],
    ['fr', 'À propos'],
  ] as const)('credits TMDB in %s once opened', async (language, title) => {
    await i18n.changeLanguage(language);
    const screen = await renderAbout();
    expect(saying(screen, title)).not.toHaveLength(0);
    expect(isExpanded(screen)).toEqual([false]);
    expect(saying(screen, NOTICE[language])).toHaveLength(0);

    await press(withRole(screen, 'button')[0]);

    expect(isExpanded(screen)).toEqual([true]);
    expect(saying(screen, NOTICE[language])).not.toHaveLength(0);
  });

  it('opens TMDB’s site from its logo, announced once as a link', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await i18n.changeLanguage('en');
    const screen = await renderAbout();
    await press(withRole(screen, 'button')[0]);

    const links = withRole(screen, 'link');
    expect(links.map((link) => link.props.accessibilityLabel)).toEqual(['The TMDB website']);
    await press(links[0]);

    expect(openURL).toHaveBeenCalledWith('https://www.themoviedb.org');
  });
});
