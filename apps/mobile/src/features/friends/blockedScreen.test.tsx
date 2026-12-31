import { act } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

import { renderOnceBeforeTests } from '@/lib/firstRenderTesting';
import type { PublicProfile } from '@watchline/domain';

import Blocked from '../../../app/blocked';

let mockBlocked: PublicProfile[] = [];
const mockUnblock = jest.fn();

jest.mock('@watchline/client', () => ({
  useBlockedUsers: () => ({ data: mockBlocked, isLoading: false }),
  useFriendMutations: () => ({ unblock: { mutate: mockUnblock } }),
}));
jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('@/components/Avatar', () => ({ Avatar: () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

async function renderBlocked() {
  const root = createRoot();
  await act(async () => root.render(<Blocked />));
  return root.container;
}

const texts = (screen: TestInstance): string[] =>
  screen
    .queryAll((node) => node.type === 'Text')
    .flatMap((node) => node.children)
    .filter((child) => typeof child === 'string');

renderOnceBeforeTests(renderBlocked);

beforeEach(() => {
  mockBlocked = [];
  mockUnblock.mockClear();
});

describe('Blocked people', () => {
  it('says no one is blocked when the User has blocked nobody', async () => {
    const screen = await renderBlocked();
    expect(texts(screen)).toEqual(
      expect.arrayContaining(['blocked.emptyTitle', 'blocked.emptyBody']),
    );
  });

  it('lists each blocked User with Unblock, which lifts only that block', async () => {
    mockBlocked = [
      { id: 'u-marin', username: 'marin', avatar_url: null },
      { id: 'u-lea', username: 'lea', avatar_url: null },
    ];
    const screen = await renderBlocked();
    expect(texts(screen)).toEqual(expect.arrayContaining(['marin', 'lea']));

    const [unblockLea] = screen.queryAll((n) => n.props.testID === 'blocked-unblock-u-lea');
    await act(async () => unblockLea?.props.onClick());

    expect(mockUnblock).toHaveBeenCalledTimes(1);
    expect(mockUnblock).toHaveBeenCalledWith('u-lea');
  });
});
