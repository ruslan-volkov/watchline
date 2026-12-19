import { Alert } from 'react-native';

import { alertLanguageNotSaved } from '@/lib/alerts';

import { saveSetting } from './saveSetting';

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
afterEach(() => alert.mockClear());

const failingSave = async () => {
  throw new Error('Network request failed');
};

describe('saveSetting: a setting changed on the Profile screen', () => {
  it('saves the setting and records the setting change, saying nothing', async () => {
    const save = jest.fn(async () => {});
    const track = jest.fn();

    await saveSetting({ setting: 'digest', value: 'false', save }, { track });

    expect(save).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('setting_changed', { setting: 'digest', value: 'false' });
    expect(alert).not.toHaveBeenCalled();
  });

  it('says once that the change was not saved when the save fails', async () => {
    await saveSetting({ setting: 'theme', value: 'dark', save: failingSave }, { track: jest.fn() });

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      'Action impossible',
      'La modification n’a pas pu être enregistrée. Réessaie.',
    );
  });

  it('says the Language was not changed when the Language fails to save, in the Language the app went back to', async () => {
    await saveSetting(
      { setting: 'language', value: 'en', save: failingSave },
      { track: jest.fn(), alertNotSaved: alertLanguageNotSaved },
    );

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      'Langue non modifiée',
      'Ta langue n’a pas pu être enregistrée. L’app reste en français. Réessaie.',
    );
  });
});
