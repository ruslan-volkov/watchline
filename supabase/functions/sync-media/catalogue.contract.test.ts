// The same cases against both Catalogue adapters: the fixtures sync-media uses without a
// TMDB token, and the TMDB adapter answering from responses recorded from the real API
// (recordings/, fetched with language=fr-FR on 2026-12-01; the Season recordings had their
// unused `crew` and `guest_stars` removed to keep them small).
import { type Catalogue, type CatalogueRef, CatalogueError } from './catalogue';
import { fixtureCatalogue } from './fixtureCatalogue';
import { tmdbCatalogue } from './tmdbCatalogue';
import tv1396 from './recordings/tv-1396.json';
import movie693134 from './recordings/movie-693134.json';
import movie999999999 from './recordings/movie-999999999.json';
import movie1184696 from './recordings/movie-1184696.json';
import tv1396s0 from './recordings/tv-1396-season-0.json';
import tv1396s1 from './recordings/tv-1396-season-1.json';
import tv1396s2 from './recordings/tv-1396-season-2.json';
import tv1396s3 from './recordings/tv-1396-season-3.json';
import tv1396s4 from './recordings/tv-1396-season-4.json';
import tv1396s5 from './recordings/tv-1396-season-5.json';

const recorded: Record<string, { status: number; body: unknown }> = {
  '/movie/693134': { status: 200, body: movie693134 },
  '/movie/1184696': { status: 200, body: movie1184696 },
  '/tv/1396': { status: 200, body: tv1396 },
  '/tv/1396/season/0': { status: 200, body: tv1396s0 },
  '/tv/1396/season/1': { status: 200, body: tv1396s1 },
  '/tv/1396/season/2': { status: 200, body: tv1396s2 },
  '/tv/1396/season/3': { status: 200, body: tv1396s3 },
  '/tv/1396/season/4': { status: 200, body: tv1396s4 },
  '/tv/1396/season/5': { status: 200, body: tv1396s5 },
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

/** A Season as [number, Specials?, Episode count]. */
type SeasonShape = [number, boolean, number];

interface Adapter {
  name: string;
  catalogue: Catalogue;
  releasedMovie: Case;
  undatedMovie: Case;
  /** An Ended Series with Specials. */
  series: Case & {
    seasons: SeasonShape[];
    firstEpisode: { episodeNumber: number; title: string; airDate: string | null };
  };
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
      ref: { mediaType: 'tv', tmdbId: 200006 },
      title: 'Les Copains d’abord',
      releaseDate: '2026-05-15',
      run: 'ended',
      seasons: [
        [0, true, 2],
        [1, false, 6],
        [2, false, 6],
      ],
      firstEpisode: { episodeNumber: 1, title: 'La colocation', airDate: '2026-05-15' },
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
      seasons: [
        [0, true, 9],
        [1, false, 7],
        [2, false, 13],
        [3, false, 13],
        [4, false, 13],
        [5, false, 16],
      ],
      firstEpisode: { episodeNumber: 1, title: 'Chute libre', airDate: '2008-01-20' },
    },
    missing: { mediaType: 'movie', tmdbId: 999999999 },
  },
];

describe.each(adapters)('the $name Catalogue', (adapter) => {
  it('returns a whole Movie snapshot, with no Run and no Seasons', async () => {
    const { ref, title, releaseDate } = adapter.releasedMovie;
    const snapshot = await adapter.catalogue.fetch(ref);
    const { posterPath, backdropPath, ...rest } = snapshot;
    expect(rest).toEqual({ ref, title, releaseDate, run: null, seasons: [] });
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

  it('returns every Season of a Series, Specials included and flagged', async () => {
    const snapshot = await adapter.catalogue.fetch(adapter.series.ref);
    expect(snapshot.seasons.map((s) => [s.seasonNumber, s.isSpecial, s.episodes.length])).toEqual(
      adapter.series.seasons,
    );
    expect(snapshot.seasons.find((s) => s.seasonNumber === 1)?.episodes[0]).toEqual(
      adapter.series.firstEpisode,
    );
  });

  it('raises "not found" for a Media the Catalogue does not know', async () => {
    const failure = adapter.catalogue.fetch(adapter.missing);
    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'not_found' });
  });
});
