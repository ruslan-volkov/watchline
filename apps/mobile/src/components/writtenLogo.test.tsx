import { act } from 'react';
import { createRoot } from 'test-renderer';

import type { ColorScheme } from '@watchline/tokens';

import { WrittenLogo } from '@/components/WrittenLogo';

let mockScheme: ColorScheme = 'light';
jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ scheme: mockScheme }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: jest.requireActual('@/lib/i18n').i18n.t }),
}));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('../../assets/logo-on-light-amber.svg', () => 'the amber logo');
jest.mock('../../assets/logo-on-dark-transparent.svg', () => 'the logo for dark grounds');

async function images(scheme: ColorScheme) {
  mockScheme = scheme;
  const root = createRoot();
  await act(async () => root.render(<WrittenLogo />));
  const props = root.container
    .queryAll((node) => node.type === 'Image')
    .map((node) => ({ ...node.props }));
  act(() => root.unmount());
  return props;
}

describe('the written logo', () => {
  it.each([
    ['light', 'the amber logo'],
    ['dark', 'the logo for dark grounds'],
  ] as const)('is drawn for the app’s %s theme', async (scheme, source) => {
    expect(await images(scheme)).toEqual([expect.objectContaining({ source })]);
  });

  it.each(['light', 'dark'] as const)('is announced once as the name in %s', async (scheme) => {
    expect(await images(scheme)).toEqual([
      expect.objectContaining({ accessible: true, accessibilityLabel: 'Ostensibly' }),
    ]);
  });
});
