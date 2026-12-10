import { Alert } from 'react-native';

import { EntryError } from '@watchline/domain';
import { completeMovieFromCheck } from './movieCheck';

describe('completeMovieFromCheck', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  afterEach(() => alert.mockClear());

  it('offers the rating sheet with the change once the Movie is Completed', async () => {
    const offerRating = jest.fn();

    await completeMovieFromCheck(() => Promise.resolve('completed change'), offerRating);

    expect(offerRating).toHaveBeenCalledWith('completed change');
    expect(alert).not.toHaveBeenCalled();
  });

  it('shows exactly one alert and rejects when the server refuses Completed', async () => {
    const refusal = new EntryError('entry_not_found', []);
    const offerRating = jest.fn();

    await expect(completeMovieFromCheck(() => Promise.reject(refusal), offerRating)).rejects.toBe(
      refusal,
    );

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      'Statut non enregistré',
      'Ce titre n’est plus dans ton suivi.',
    );
    expect(offerRating).not.toHaveBeenCalled();
  });

  it('shows exactly one alert and rejects when the call fails', async () => {
    await expect(
      completeMovieFromCheck(() => Promise.reject(new Error('Network request failed')), jest.fn()),
    ).rejects.toThrow('Network request failed');

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      'Statut non enregistré',
      'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    );
  });
});
