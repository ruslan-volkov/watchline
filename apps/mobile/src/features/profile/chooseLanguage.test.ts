import { Alert } from 'react-native';

import { chooseLanguage } from './chooseLanguage';

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
afterEach(() => alert.mockClear());

function profileScreen(save: () => Promise<void>) {
  const updateProfile = jest.fn(save);
  const track = jest.fn();
  return { updateProfile, track };
}

describe('chooseLanguage: the Language setting on the Profile screen', () => {
  it('saves the Language to the profile and records the setting change', async () => {
    const screen = profileScreen(async () => {});

    await chooseLanguage('en', screen);

    expect(screen.updateProfile).toHaveBeenCalledWith({ language: 'en' });
    expect(screen.track).toHaveBeenCalledWith('setting_changed', {
      setting: 'language',
      value: 'en',
    });
    expect(alert).not.toHaveBeenCalled();
  });

  it('says the Language was not changed when the save fails, in the Language the app went back to', async () => {
    const screen = profileScreen(async () => {
      throw new Error('Network request failed');
    });

    await chooseLanguage('en', screen);

    expect(alert).toHaveBeenCalledWith(
      'Langue non modifiée',
      'Ta langue n’a pas pu être enregistrée. L’app reste en français. Réessaie.',
    );
  });
});
