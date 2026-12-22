import { type Client, createClient } from '@watchline/client';
import { answerWith, memoryStorage } from '../fakeSupabase';
import { deleteArrSettings, fetchNasSettings, saveArrSettings } from './settingsApi';

const realFetch = global.fetch;
let client: Client | undefined;

afterEach(() => {
  client?.auth.stopAutoRefresh();
  global.fetch = realFetch;
});

function newClient(): Client {
  client = createClient({
    storage: memoryStorage(),
    url: 'https://project.example',
    anonKey: 'anon-key',
  });
  return client;
}

const radarrRow = {
  service: 'radarr',
  url: 'http://192.168.1.20:7878',
  quality_profile_id: 4,
  root_folder_path: '/data/media/movies',
};

describe('fetchNasSettings', () => {
  it('reads the User’s settings, one per service', async () => {
    const requests = answerWith(() => ({
      body: [radarrRow, { ...radarrRow, service: 'sonarr', url: 'http://nas.local:8989' }],
    }));

    const settings = await fetchNasSettings(newClient(), 'u1');

    expect(settings).toEqual({
      radarr: {
        url: 'http://192.168.1.20:7878',
        qualityProfileId: 4,
        rootFolderPath: '/data/media/movies',
      },
      sonarr: {
        url: 'http://nas.local:8989',
        qualityProfileId: 4,
        rootFolderPath: '/data/media/movies',
      },
    });
    expect(requests[0].path).toContain('/rest/v1/nas_settings');
    expect(requests[0].path).toContain('user_id=eq.u1');
  });

  it('is empty when the User has set up no service', async () => {
    answerWith(() => ({ body: [] }));

    expect(await fetchNasSettings(newClient(), 'u1')).toEqual({});
  });

  it('throws when the read fails', async () => {
    answerWith(() => ({ status: 500, body: { message: 'down' } }));

    await expect(fetchNasSettings(newClient(), 'u1')).rejects.toMatchObject({ message: 'down' });
  });
});

describe('saveArrSettings', () => {
  it('writes one service’s settings for the User, never its API key', async () => {
    const requests = answerWith(() => ({ status: 201 }));
    const config = {
      url: 'http://192.168.1.20:7878',
      apiKey: 'radarr-secret-key',
      qualityProfileId: 4,
      rootFolderPath: null,
    };

    await saveArrSettings(newClient(), 'u1', 'radarr', config);

    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('POST');
    expect(requests[0].path).toContain('on_conflict=user_id%2Cservice');
    expect(requests[0].body).toEqual({
      user_id: 'u1',
      service: 'radarr',
      url: 'http://192.168.1.20:7878',
      quality_profile_id: 4,
      root_folder_path: null,
    });
    expect(JSON.stringify(requests)).not.toContain('radarr-secret-key');
  });

  it('throws when the write is refused', async () => {
    answerWith(() => ({ status: 403, body: { message: 'denied', code: '42501' } }));

    await expect(
      saveArrSettings(newClient(), 'u1', 'radarr', {
        url: 'http://nas.local:7878',
        qualityProfileId: null,
        rootFolderPath: null,
      }),
    ).rejects.toMatchObject({ code: '42501' });
  });
});

describe('deleteArrSettings', () => {
  it('deletes only that service’s settings for the User', async () => {
    const requests = answerWith(() => ({ status: 204 }));

    await deleteArrSettings(newClient(), 'u1', 'sonarr');

    expect(requests[0].method).toBe('DELETE');
    expect(requests[0].path).toContain('user_id=eq.u1');
    expect(requests[0].path).toContain('service=eq.sonarr');
  });
});
