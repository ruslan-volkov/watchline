import { Alert } from 'react-native';

import { alertTrackFailed } from '@/lib/alerts';
import { EntryError } from '@watchline/domain';

describe('alertTrackFailed', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  afterEach(() => alert.mockClear());

  it('names the title a failed Track did not add, and says why', () => {
    alertTrackFailed('Comète', new Error('Network request failed'));

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      '« Comète » non ajouté',
      'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    );
  });

  it('gives the database’s reason when it refused the Track', () => {
    alertTrackFailed('Comète', new EntryError('entry_not_found', []));

    expect(alert).toHaveBeenCalledWith(
      '« Comète » non ajouté',
      'Ce titre n’est plus dans ton suivi.',
    );
  });
});
