import { act } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

import { alertChangeFailed, alertLanguageNotSaved } from '@/lib/alerts';

import Profile from '../../../app/(tabs)/profile';

const offline = () => Promise.reject(new Error('Network request failed'));
const mockUpdateProfile = jest.fn(offline);
const mockSetPreference = jest.fn(offline);
const mockSetDensity = jest.fn(offline);
const mockSignOut = jest.fn(offline);

jest.mock('@watchline/client', () => ({
  SERVICES: ['radarr', 'sonarr'],
  useAuth: () => ({
    profile: {
      username: 'marin',
      digest_enabled: true,
      friend_requests_enabled: true,
      recommendations_enabled: true,
      downloads_enabled: true,
      activity_visible: true,
    },
    session: { user: { email: 'marin@example.com' } },
    updateProfile: mockUpdateProfile,
    signOut: mockSignOut,
  }),
  useFriends: () => ({ acceptedFriends: [], incoming: [] }),
  useRecommendations: () => ({ unseenCount: 0 }),
  useWatchEntries: () => ({ data: [] }),
  useLanguage: () => 'en',
}));
jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: {}, preference: 'system', setPreference: mockSetPreference }),
}));
jest.mock('@/contexts/DensityContext', () => ({
  useDensity: () => ({ density: 'comfortable', setDensity: mockSetDensity }),
}));
jest.mock('@/contexts/AnalyticsContext', () => ({
  useAnalyticsConsent: () => ({ enabled: false, setEnabled: jest.fn() }),
}));
jest.mock('@/features/nas/NasConfigContext', () => ({ useNasConfig: () => ({ config: {} }) }));
jest.mock('@/features/notifications/PushRegistrationContext', () => ({
  usePushStatus: () => 'registered',
}));
jest.mock('@/features/feedback/FeedbackRow', () => ({ FeedbackRow: () => null }));
jest.mock('@/features/profile/DeleteAccountButton', () => ({ DeleteAccountButton: () => null }));
jest.mock('@/components/Screen', () => ({
  Screen: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/components/Button', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
      <Text onPress={onPress}>{label}</Text>
    ),
  };
});
jest.mock('@/components/SectionHeader', () => ({ SectionHeader: () => null }));
jest.mock('@/theme/layout', () => ({ useTabBarClearance: () => 0 }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/alerts', () => ({
  alertChangeFailed: jest.fn(),
  alertLanguageNotSaved: jest.fn(),
}));

async function renderProfile() {
  const root = createRoot();
  await act(async () => root.render(<Profile />));
  return root.container;
}

function switches(screen: TestInstance) {
  return screen.queryAll((node) => node.type === 'RCTSwitch');
}

function segment(screen: TestInstance, label: string) {
  const [node] = screen.queryAll(
    (n) => typeof n.props.onPress === 'function' && n.children.includes(label),
  );
  if (!node) throw new Error(`no segment labelled ${label}`);
  return node;
}

async function settle(change: () => void) {
  await act(async () => change());
}

function ignoreSwitchNativeResets() {
  const logError = console.error;
  jest.spyOn(console, 'error').mockImplementation((message, ...rest) => {
    if (String(message).startsWith('dispatchCommand was called')) return;
    logError(message, ...rest);
  });
}

const FIRST_RENDER_LOADS_REACT_NATIVE_MS = 30_000;

beforeAll(async () => {
  ignoreSwitchNativeResets();
  await renderProfile();
  jest.restoreAllMocks();
}, FIRST_RENDER_LOADS_REACT_NATIVE_MS);

beforeEach(() => {
  jest.clearAllMocks();
  ignoreSwitchNativeResets();
});

afterEach(() => jest.restoreAllMocks());

describe('Profile, offline', () => {
  it('raises one « Action impossible » alert for each of the five switches', async () => {
    const screen = await renderProfile();
    const isOn = (s: TestInstance) => s.props.value === true;
    const profileSwitches = switches(screen).filter(isOn);
    expect(profileSwitches).toHaveLength(5);

    for (const [i, toggle] of profileSwitches.entries()) {
      await settle(() => toggle.props.onChange({ nativeEvent: { value: false } }));
      expect(alertChangeFailed).toHaveBeenCalledTimes(i + 1);
    }
    expect(mockUpdateProfile).toHaveBeenCalledTimes(5);
    expect(alertLanguageNotSaved).not.toHaveBeenCalled();
  });

  it('raises one « Action impossible » alert for the theme and one for the density', async () => {
    const screen = await renderProfile();

    await settle(() => segment(screen, 'profile.display.dark').props.onPress());
    expect(mockSetPreference).toHaveBeenCalledWith('dark');
    expect(alertChangeFailed).toHaveBeenCalledTimes(1);

    await settle(() => segment(screen, 'profile.display.compact').props.onPress());
    expect(mockSetDensity).toHaveBeenCalledWith('compact');
    expect(alertChangeFailed).toHaveBeenCalledTimes(2);
  });

  it('raises the Language alert, and only that one, when the Language is not saved', async () => {
    const screen = await renderProfile();

    await settle(() => segment(screen, 'profile.display.languages.fr').props.onPress());

    expect(mockUpdateProfile).toHaveBeenCalledWith({ language: 'fr' });
    expect(alertLanguageNotSaved).toHaveBeenCalledTimes(1);
    expect(alertChangeFailed).not.toHaveBeenCalled();
  });

  it('raises one « Action impossible » alert when signing out fails', async () => {
    const screen = await renderProfile();

    await settle(() => segment(screen, 'profile.account.signOut').props.onPress());

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(alertChangeFailed).toHaveBeenCalledTimes(1);
  });
});

it('ends the Profile screen with the About row', async () => {
  const screen = await renderProfile();

  const buttons = screen.queryAll((node) => node.props.accessibilityRole === 'button');
  expect(buttons.at(-1)?.props.testID).toBe('profile-about');
});
