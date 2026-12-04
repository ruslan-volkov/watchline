import { ArrError, DownloadError } from '@watchline/client';

import { describeArrError, describeDownloadError, downloadOutcomeMessage } from './arrCopy';

describe('describeArrError', () => {
  it('names the service and says what to do', () => {
    expect(describeArrError(new ArrError('unauthorized'), 'sonarr')).toContain('Sonarr');
    expect(describeArrError(new ArrError('wrong-app', 'Sonarr'), 'radarr')).toBe(
      'Cette adresse répond comme Sonarr, pas comme Radarr.',
    );
  });

  it('does not leak a foreign error’s message', () => {
    expect(describeArrError(new Error('secret'), 'radarr')).not.toContain('secret');
  });
});

describe('describeDownloadError', () => {
  it('says the Quality Profiles are unavailable when the NAS could not list them', () => {
    const error = new DownloadError('profiles', 'radarr', {
      kind: 'nas',
      error: new ArrError('unauthorized'),
    });
    expect(describeDownloadError(error)).toEqual({
      title: 'Profils indisponibles',
      message: 'Clé API refusée par Radarr. Elle se trouve dans Réglages → Général.',
    });
  });

  it('explains a request the NAS refused in the words of the service', () => {
    const error = new DownloadError('request', 'sonarr', {
      kind: 'nas',
      error: new ArrError('wrong-app', 'Radarr'),
    });
    expect(describeDownloadError(error)).toEqual({
      title: 'Téléchargement impossible',
      message: 'Cette adresse répond comme Radarr, pas comme Sonarr.',
    });
  });

  it('says a Series with no TVDB id cannot be found by Sonarr', () => {
    const error = new DownloadError('request', 'sonarr', { kind: 'no-tvdb-id' });
    expect(describeDownloadError(error).message).toBe(
      'Cette série n’a pas d’identifiant TVDB, Sonarr ne peut pas la trouver.',
    );
  });

  it('says the NAS is not configured', () => {
    const error = new DownloadError('request', 'radarr', { kind: 'not-configured' });
    expect(describeDownloadError(error).message).toBe('Le NAS n’est pas configuré.');
  });

  it('shows any other failure’s own message', () => {
    expect(describeDownloadError(new Error('Network request failed'))).toEqual({
      title: 'Téléchargement impossible',
      message: 'Network request failed',
    });
  });
});

describe('downloadOutcomeMessage', () => {
  it('tells a new request from a title already on the NAS', () => {
    expect(downloadOutcomeMessage('requested')).toBe('Demandé au NAS');
    expect(downloadOutcomeMessage('already-downloaded')).toBe('Déjà sur le NAS');
  });
});
