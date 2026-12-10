import { Alert } from 'react-native';

import { alertAddToWatchlistFailed, alertTrackFailed } from '@/lib/alerts';
import { AddedButNotMarked } from '@watchline/client';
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

describe('alertAddToWatchlistFailed', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  afterEach(() => alert.mockClear());

  it('names the title the server refused to add, with its reason', () => {
    alertAddToWatchlistFailed('Comète', new EntryError('entry_not_found', []));

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      '« Comète » non ajouté',
      'Ce titre n’est plus dans ton suivi.',
    );
  });

  it('shows one alert naming the title when the network fails', () => {
    alertAddToWatchlistFailed('Comète', new Error('Network request failed'));

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      '« Comète » non ajouté',
      'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    );
  });

  it('says the title was added all the same when only the sender could not be told', () => {
    alertAddToWatchlistFailed('Comète', new AddedButNotMarked(new Error('Network request failed')));

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      '« Comète » ajouté à ta liste',
      'Ton ami n’a pas pu en être prévenu.',
    );
  });
});
