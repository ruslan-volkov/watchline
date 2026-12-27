import { act } from 'react';
import { Linking } from 'react-native';
import { createRoot } from 'test-renderer';

import { i18n } from '@/lib/i18n';

import { PrivacyPolicyLink } from './PrivacyPolicyLink';

jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('react-i18next', () => ({
  useTranslation: (namespace: string) => {
    const { i18n: real } = jest.requireActual('@/lib/i18n');
    return { t: real.getFixedT(null, namespace), i18n: real };
  },
}));

afterEach(() => i18n.changeLanguage('fr'));

it.each([
  ['fr', 'Politique de confidentialité'],
  ['en', 'Privacy policy'],
])('opens the policy in the app’s language, %s', async (language, label) => {
  await i18n.changeLanguage(language);
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  const root = createRoot();
  await act(async () => root.render(<PrivacyPolicyLink />));
  const [link] = root.container.queryAll((node) => node.props.testID === 'privacy-policy');
  if (!link) throw new Error('no link to the policy');

  expect(link.children).toEqual([label]);
  await act(async () => (link.props.onPress ?? link.props.onClick)());

  expect(openURL).toHaveBeenCalledWith(`https://ostensibly.app/privacy?lang=${language}`);
});
