// The same cases against both Catalogue adapters: the fixtures sync-media uses without a
// TMDB token, and the TMDB adapter answering from responses recorded from the real API
// (recordings/, fetched with language=fr-FR on 2026-12-01).
import { type Catalogue, type CatalogueRef, CatalogueError } from './catalogue';
import { fixtureCatalogue } from './fixtureCatalogue';
import { tmdbCatalogue } from './tmdbCatalogue';
import tv1396 from './recordings/tv-1396.json';
import movie693134 from './recordings/movie-693134.json';
import movie999999999 from './recordings/movie-999999999.json';
import movie1184696 from './recordings/movie-1184696.json';

const recorded: Record<string, { status: number; body: unknown }> = {
  '/movie/693134': { status: 200, body: movie693134 },
  '/movie/1184696': { status: 200, body: movie1184696 },
  '/tv/1396': { status: 200, body: tv1396 },
  '/movie/999999999': { status: 404, body: movie999999999 },
};

/** Serves the recordings; any request it has no recording for is a test failure. */
const recordedFetch: typeof fetch = async (input) => {
  const url = new URL(String(input));
  const path = url.pathname.replace(/^\/3/, '');
  const answer = recorded[path];
  if (!answer) throw new Error(`no recording for ${url}`);
  return {
    ok: answer.status >= 200 && answer.status < 300,
    status: answer.status,
    json: async () => answer.body,
  } as Response;
};

const imageUrl = (value: string | null) => value === null || /^https:\/\/\S+$/.test(value);

interface Case {
  ref: CatalogueRef;
  title: string;
  releaseDate: string | null;
  run: string | null;
}

interface Adapter {
  name: string;
  catalogue: Catalogue;
  releasedMovie: Case;
  undatedMovie: Case;
  series: Case;
  missing: CatalogueRef;
}

const adapters: Adapter[] = [
  {
    name: 'fixtures',
    catalogue: fixtureCatalogue({ today: () => '2026-12-01' }),
    releasedMovie: {
      ref: { mediaType: 'movie', tmdbId: 100005 },
      title: 'Nord magnétique',
      releaseDate: '2026-10-22',
      run: null,
    },
    undatedMovie: {
      ref: { mediaType: 'movie', tmdbId: 100007 },
      title: 'Projet sans titre',
      releaseDate: null,
      run: null,
    },
    series: {
      ref: { mediaType: 'tv', tmdbId: 200002 },
      title: 'Bureau 14',
      releaseDate: '2026-09-02',
      run: 'ended',
    },
    missing: { mediaType: 'movie', tmdbId: 999999999 },
  },
  {
    name: 'TMDB (recorded)',
    catalogue: tmdbCatalogue({ token: 'test-token', fetch: recordedFetch }),
    releasedMovie: {
      ref: { mediaType: 'movie', tmdbId: 693134 },
      title: 'Dune : Deuxième partie',
      releaseDate: '2024-02-27',
      run: null,
    },
    undatedMovie: {
      ref: { mediaType: 'movie', tmdbId: 1184696 },
      title: 'Untitled James Bond Film',
      releaseDate: null,
      run: null,
    },
    series: {
      ref: { mediaType: 'tv', tmdbId: 1396 },
      title: 'Breaking Bad',
      releaseDate: '2008-01-20',
      run: 'ended',
    },
    missing: { mediaType: 'movie', tmdbId: 999999999 },
  },
];

describe.each(adapters)('the $name Catalogue', (adapter) => {
  it('returns a whole Movie snapshot, with no Run', async () => {
    const { ref, title, releaseDate } = adapter.releasedMovie;
    const snapshot = await adapter.catalogue.fetch(ref);
    const { posterPath, backdropPath, ...rest } = snapshot;
    expect(rest).toEqual({ ref, title, releaseDate, run: null });
    expect(imageUrl(posterPath)).toBe(true);
    expect(imageUrl(backdropPath)).toBe(true);
  });

  it('returns a Movie with no Release Date announced yet as Unannounced', async () => {
    const { ref, title } = adapter.undatedMovie;
    const snapshot = await adapter.catalogue.fetch(ref);
    expect(snapshot).toMatchObject({ ref, title, releaseDate: null, run: null });
  });

  it('returns a Series with its Premiere and its Run in the domain words', async () => {
    const { ref, title, releaseDate, run } = adapter.series;
    const snapshot = await adapter.catalogue.fetch(ref);
    expect(snapshot).toMatchObject({ ref, title, releaseDate, run });
  });

  it('raises "not found" for a Media the Catalogue does not know', async () => {
    const failure = adapter.catalogue.fetch(adapter.missing);
    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'not_found' });
  });
});
