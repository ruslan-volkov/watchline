import { createClient } from '../createClient';
import { answerWith, memoryStorage } from '../fakeSupabase';
import { fetchMediaCopy } from './api';

const client = () =>
  createClient({ url: 'http://127.0.0.1:54321', anonKey: 'anon-key', storage: memoryStorage() });

/** A Series' copy as the Data API returns it, written by sync-media in both Languages. */
const row = {
  id: 'media-1',
  tmdb_id: 200001,
  media_type: 'tv',
  title: 'Bureau 14',
  title_en: 'Office 14',
  poster_path: null,
  backdrop_path: null,
  release_date: '2026-01-05',
  run: 'running',
  synced_at: '2026-12-01T00:00:00Z',
  seasons: [
    {
      season_number: 1,
      name: 'Saison 1',
      name_en: 'Season 1',
      is_special: false,
      episodes: [
        { episode_number: 2, title: 'La relève', title_en: 'The Relief', air_date: '2026-01-12' },
        { episode_number: 1, title: 'Pilote', title_en: 'Pilot', air_date: '2026-01-05' },
      ],
    },
  ],
};

const ref = { mediaType: 'tv', tmdbId: 200001 } as const;

describe('fetchMediaCopy: the Catalogue copy in the reader’s Language', () => {
  it('reads the French a reader in French reads', async () => {
    answerWith(() => ({ body: row }));

    const copy = await fetchMediaCopy(client(), ref, 'fr');

    expect(copy?.title).toBe('Bureau 14');
    expect(copy?.seasons[0].name).toBe('Saison 1');
    expect(copy?.seasons[0].episodes.map((e) => e.title)).toEqual(['Pilote', 'La relève']);
  });

  it('reads the English a reader in English reads, in Episode order', async () => {
    answerWith(() => ({ body: row }));

    const copy = await fetchMediaCopy(client(), ref, 'en');

    expect(copy?.title).toBe('Office 14');
    expect(copy?.seasons[0].name).toBe('Season 1');
    expect(copy?.seasons[0].episodes.map((e) => e.title)).toEqual(['Pilot', 'The Relief']);
  });

  it('falls back on the French where a copy from before the English has none', async () => {
    const before = {
      ...row,
      title_en: null,
      seasons: [
        {
          ...row.seasons[0],
          name_en: null,
          episodes: [{ ...row.seasons[0].episodes[1], title_en: null }],
        },
      ],
    };
    answerWith(() => ({ body: before }));

    const copy = await fetchMediaCopy(client(), ref, 'en');

    expect(copy?.title).toBe('Bureau 14');
    expect(copy?.seasons[0].name).toBe('Saison 1');
    expect(copy?.seasons[0].episodes[0].title).toBe('Pilote');
  });

  it('reads French when no Language is given, as the phone does', async () => {
    answerWith(() => ({ body: row }));

    const copy = await fetchMediaCopy(client(), ref);

    expect(copy?.seasons[0].episodes[0].title).toBe('Pilote');
  });
});
