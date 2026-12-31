import { act } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

import { texts } from '@/lib/textTesting';

import { AgeGate } from './AgeGate';

jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: { accent: 'gold', surfaceAlt: 'grey' } }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
jest.mock('@/features/profile/DeleteAccountButton', () => ({
  DeleteAccountButton: () => 'delete-account',
}));

type Props = Parameters<typeof AgeGate>[0];

async function renderGate(props: Partial<Props> & Pick<Props, 'verdict'>) {
  const root = createRoot();
  const all: Props = {
    signedIn: false,
    retrying: false,
    onRetry: jest.fn(),
    onOpenPlayStore: jest.fn(),
    ...props,
  };
  await act(async () => root.render(<AgeGate {...all} />));
  return { screen: root.container, props: all };
}

const find = (screen: TestInstance, testID: string) =>
  screen.queryAll((n) => n.props.testID === testID)[0];

describe('AgeGate', () => {
  it('tells someone under 16 that Ostensibly is for people aged 16 and over, with no way on', async () => {
    const { screen } = await renderGate({ verdict: 'under-age' });

    expect(texts(screen)).toEqual(
      expect.arrayContaining(['ageCheck.underAgeTitle', 'ageCheck.underAgeBody']),
    );
    expect(find(screen, 'age-check-retry')).toBeUndefined();
    expect(screen.queryAll((n) => n.children.includes('delete-account'))).toEqual([]);
  });

  it('lets someone under 16 who is signed in delete their account', async () => {
    const { screen } = await renderGate({ verdict: 'under-age', signedIn: true });

    expect(texts(screen)).toContain('ageCheck.underAgeDelete');
    expect(screen.queryAll((n) => n.children.includes('delete-account'))).not.toEqual([]);
  });

  it('says why the age is asked when the person declined, and lets them try again', async () => {
    const { screen, props } = await renderGate({ verdict: 'age-needed' });

    expect(texts(screen)).toEqual(
      expect.arrayContaining(['ageCheck.neededTitle', 'ageCheck.neededBody']),
    );
    expect(find(screen, 'age-check-play-store')).toBeUndefined();

    await act(async () => find(screen, 'age-check-retry')?.props.onClick());
    expect(props.onRetry).toHaveBeenCalled();
  });

  it('sends the person to the Play Store when Google Play needs a verification', async () => {
    const { screen, props } = await renderGate({ verdict: 'verification-required' });

    expect(texts(screen)).toEqual(
      expect.arrayContaining(['ageCheck.neededTitle', 'ageCheck.verificationBody']),
    );

    await act(async () => find(screen, 'age-check-play-store')?.props.onClick());
    expect(props.onOpenPlayStore).toHaveBeenCalled();
    expect(find(screen, 'age-check-retry')).toBeDefined();
  });
});
