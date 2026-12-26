import { ArrError, DownloadError } from '@watchline/client';

import { i18n } from '@/lib/i18n';

import { describeArrError, describeDownloadError, downloadOutcomeMessage } from './arrCopy';

afterEach(() => i18n.changeLanguage('fr'));

describe('describeArrError', () => {
  it.each([
    [
      new ArrError('unreachable'),
      'Radarr ne répond pas. Vérifie l’adresse, que le NAS est allumé et que tu es sur le bon réseau.',
      'Radarr isn’t responding. Check the address, that the NAS is on and that you’re on the right network.',
    ],
    [
      new ArrError('unauthorized'),
      'Clé API refusée par Radarr. Elle se trouve dans Réglages → Général.',
      'Radarr refused the API key. You’ll find it in Settings → General.',
    ],
    [
      new ArrError('wrong-app', 'Sonarr'),
      'Cette adresse répond comme Sonarr, pas comme Radarr.',
      'This address answers as Sonarr, not as Radarr.',
    ],
    [
      new ArrError('http', 500),
      'Réponse inattendue (500). Vérifie que l’adresse est bien celle de Radarr.',
      'Unexpected response (500). Check that the address is Radarr’s.',
    ],
    [
      new ArrError('unexpected-reply', '[0].size: expected number'),
      'Radarr a envoyé une réponse qu’Ostensibly ne peut pas lire. Vérifie que l’adresse est bien celle de Radarr et que Radarr est à jour.',
      'Radarr sent a reply Ostensibly can’t read. Check that the address is Radarr’s and that Radarr is up to date.',
    ],
    [
      new ArrError('not-configured'),
      'Choisis un profil de qualité et un dossier pour Radarr dans Profil → NAS.',
      'Choose a quality profile and a folder for Radarr in Profile → NAS.',
    ],
    [
      new ArrError('not-ready'),
      'Radarr n’a pas encore chargé cette série. Réessaie dans un instant.',
      'Radarr hasn’t loaded this series yet. Try again in a moment.',
    ],
    [
      new Error('secret'),
      'Impossible d’enregistrer la configuration sur cet appareil.',
      'Couldn’t save the setup on this device.',
    ],
  ])('explains %p in the words of the service', async (error, french, english) => {
    expect(describeArrError(error, 'radarr')).toBe(french);
    await i18n.changeLanguage('en');
    expect(describeArrError(error, 'radarr')).toBe(english);
  });

  it('does not leak a foreign error’s message', () => {
    expect(describeArrError(new Error('secret'), 'radarr')).not.toContain('secret');
  });
});

describe('describeDownloadError', () => {
  it('says the Quality Profiles are unavailable when the NAS could not list them', async () => {
    const error = new DownloadError('profiles', 'radarr', {
      kind: 'nas',
      error: new ArrError('unauthorized'),
    });
    expect(describeDownloadError(error)).toEqual({
      title: 'Profils indisponibles',
      message: 'Clé API refusée par Radarr. Elle se trouve dans Réglages → Général.',
    });
    await i18n.changeLanguage('en');
    expect(describeDownloadError(error)).toEqual({
      title: 'Quality profiles unavailable',
      message: 'Radarr refused the API key. You’ll find it in Settings → General.',
    });
  });

  it('explains a request the NAS refused in the words of the service', async () => {
    const error = new DownloadError('request', 'sonarr', {
      kind: 'nas',
      error: new ArrError('wrong-app', 'Radarr'),
    });
    expect(describeDownloadError(error)).toEqual({
      title: 'Téléchargement impossible',
      message: 'Cette adresse répond comme Radarr, pas comme Sonarr.',
    });
    await i18n.changeLanguage('en');
    expect(describeDownloadError(error)).toEqual({
      title: 'Couldn’t download',
      message: 'This address answers as Radarr, not as Sonarr.',
    });
  });

  it('says a Series with no TVDB id cannot be found by Sonarr', async () => {
    const error = new DownloadError('request', 'sonarr', { kind: 'no-tvdb-id' });
    expect(describeDownloadError(error).message).toBe(
      'Cette série n’a pas d’identifiant TVDB, Sonarr ne peut pas la trouver.',
    );
    await i18n.changeLanguage('en');
    expect(describeDownloadError(error).message).toBe(
      'This series has no TVDB id, so Sonarr can’t find it.',
    );
  });

  it('says the NAS is not configured', async () => {
    const error = new DownloadError('request', 'radarr', { kind: 'not-configured' });
    expect(describeDownloadError(error).message).toBe('Le NAS n’est pas configuré.');
    await i18n.changeLanguage('en');
    expect(describeDownloadError(error).message).toBe('The NAS isn’t set up.');
  });

  it.each([new Error('Network request failed'), 'boom', undefined])(
    'shows the general message for an unknown failure (%p), never its own text',
    async (error) => {
      expect(describeDownloadError(error)).toEqual({
        title: 'Téléchargement impossible',
        message: 'Une erreur inattendue est survenue. Réessaie dans un instant.',
      });
      await i18n.changeLanguage('en');
      expect(describeDownloadError(error)).toEqual({
        title: 'Couldn’t download',
        message: 'Something went wrong. Try again in a moment.',
      });
    },
  );
});

describe('downloadOutcomeMessage', () => {
  it('tells a new request from a title already on the NAS', async () => {
    expect(downloadOutcomeMessage('requested')).toBe('Demandé au NAS');
    expect(downloadOutcomeMessage('already-downloaded')).toBe('Déjà sur le NAS');
    await i18n.changeLanguage('en');
    expect(downloadOutcomeMessage('requested')).toBe('Requested from the NAS');
    expect(downloadOutcomeMessage('already-downloaded')).toBe('Already on the NAS');
  });
});
