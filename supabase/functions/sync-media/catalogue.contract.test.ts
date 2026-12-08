// The same cases against both Catalogue adapters: the fixtures sync-media uses without a
// TMDB token, and the TMDB adapter answering from responses recorded from the real API
// (recordings/, fetched with language=fr-FR on 2026-12-01; the Season recordings had their
// unused `crew` and `guest_stars` removed to keep them small). The `-en` recordings are their
// language=en-US counterparts (ADR 0012): the French ones with TMDB's English texts put in,
// written by hand on 2026-12-08 because no TMDB token was at hand. Re-record them when one is.
import {
  type Catalogue,
  type CatalogueRef,
  CatalogueError,
  type InEachLanguage,
} from './catalogue';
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
import tv1396en from './recordings/tv-1396-en.json';
import movie693134en from './recordings/movie-693134-en.json';
import movie1184696en from './recordings/movie-1184696-en.json';
import tv1396s0en from './recordings/tv-1396-season-0-en.json';
import tv1396s1en from './recordings/tv-1396-season-1-en.json';
import tv1396s2en from './recordings/tv-1396-season-2-en.json';
import tv1396s3en from './recordings/tv-1396-season-3-en.json';
import tv1396s4en from './recordings/tv-1396-season-4-en.json';
import tv1396s5en from './recordings/tv-1396-season-5-en.json';

/** By path, then by the `language` TMDB was asked in. */
const recorded: Record<string, { status: number; body: Record<string, unknown> }> = {
  '/movie/693134': { status: 200, body: { 'fr-FR': movie693134, 'en-US': movie693134en } },
  '/movie/1184696': { status: 200, body: { 'fr-FR': movie1184696, 'en-US': movie1184696en } },
  '/tv/1396': { status: 200, body: { 'fr-FR': tv1396, 'en-US': tv1396en } },
  '/tv/1396/season/0': { status: 200, body: { 'fr-FR': tv1396s0, 'en-US': tv1396s0en } },
  '/tv/1396/season/1': { status: 200, body: { 'fr-FR': tv1396s1, 'en-US': tv1396s1en } },
  '/tv/1396/season/2': { status: 200, body: { 'fr-FR': tv1396s2, 'en-US': tv1396s2en } },
  '/tv/1396/season/3': { status: 200, body: { 'fr-FR': tv1396s3, 'en-US': tv1396s3en } },
  '/tv/1396/season/4': { status: 200, body: { 'fr-FR': tv1396s4, 'en-US': tv1396s4en } },
  '/tv/1396/season/5': { status: 200, body: { 'fr-FR': tv1396s5, 'en-US': tv1396s5en } },
  // TMDB's 404 body is the same in every language.
  '/movie/999999999': {
    status: 404,
    body: { 'fr-FR': movie999999999, 'en-US': movie999999999 },
  },
};

/** Serves the recordings; any request it has no recording for is a test failure. */
const recordedFetch: typeof fetch = async (input) => {
  const url = new URL(String(input));
  const path = url.pathname.replace(/^\/3/, '');
  const language = url.searchParams.get('language') ?? '';
  const answer = recorded[path];
  const body = answer?.body[language];
  if (!body) throw new Error(`no recording for ${url}`);
  return {
    ok: answer.status >= 200 && answer.status < 300,
    status: answer.status,
    json: async () => body,
  } as Response;
};

const imageUrl = (value: string | null) => value === null || /^https:\/\/\S+$/.test(value);

interface Case {
  ref: CatalogueRef;
  title: InEachLanguage;
  originalTitle: string;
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
    firstSeasonName: InEachLanguage;
    firstEpisode: { episodeNumber: number; title: InEachLanguage; airDate: string | null };
  };
  missing: CatalogueRef;
}

const adapters: Adapter[] = [
  {
    name: 'fixtures',
    catalogue: fixtureCatalogue({ today: () => '2026-12-01' }),
    releasedMovie: {
      ref: { mediaType: 'movie', tmdbId: 100005 },
      title: { fr: 'Nord magnétique', en: 'Magnetic North' },
      originalTitle: 'Nord magnétique',
      releaseDate: '2026-10-22',
      run: null,
    },
    undatedMovie: {
      ref: { mediaType: 'movie', tmdbId: 100007 },
      title: { fr: 'Projet sans titre', en: 'Untitled Project' },
      originalTitle: 'Projet sans titre',
      releaseDate: null,
      run: null,
    },
    series: {
      ref: { mediaType: 'tv', tmdbId: 200006 },
      title: { fr: 'Les Copains d’abord', en: 'Friends First' },
      originalTitle: 'Les Copains d’abord',
      releaseDate: '2026-05-15',
      run: 'ended',
      seasons: [
        [0, true, 2],
        [1, false, 6],
        [2, false, 6],
      ],
      firstSeasonName: { fr: 'Saison 1', en: 'Season 1' },
      firstEpisode: {
        episodeNumber: 1,
        title: { fr: 'La colocation', en: 'The Flatshare' },
        airDate: '2026-05-15',
      },
    },
    missing: { mediaType: 'movie', tmdbId: 999999999 },
  },
  {
    name: 'TMDB (recorded)',
    catalogue: tmdbCatalogue({ token: 'test-token', fetch: recordedFetch }),
    releasedMovie: {
      ref: { mediaType: 'movie', tmdbId: 693134 },
      title: { fr: 'Dune : Deuxième partie', en: 'Dune: Part Two' },
      originalTitle: 'Dune: Part Two',
      releaseDate: '2024-02-27',
      run: null,
    },
    undatedMovie: {
      ref: { mediaType: 'movie', tmdbId: 1184696 },
      title: { fr: 'Untitled James Bond Film', en: 'Untitled James Bond Film' },
      originalTitle: 'Untitled James Bond Film',
      releaseDate: null,
      run: null,
    },
    series: {
      ref: { mediaType: 'tv', tmdbId: 1396 },
      title: { fr: 'Breaking Bad', en: 'Breaking Bad' },
      originalTitle: 'Breaking Bad',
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
      firstSeasonName: { fr: 'Saison 1', en: 'Season 1' },
      firstEpisode: {
        episodeNumber: 1,
        title: { fr: 'Chute libre', en: 'Pilot' },
        airDate: '2008-01-20',
      },
    },
    missing: { mediaType: 'movie', tmdbId: 999999999 },
  },
];

describe.each(adapters)('the $name Catalogue', (adapter) => {
  it('returns a whole Movie snapshot in both Languages, with no Run and no Seasons', async () => {
    const { ref, title, originalTitle, releaseDate } = adapter.releasedMovie;
    const snapshot = await adapter.catalogue.fetch(ref);
    const { posterPath, backdropPath, overview, ...rest } = snapshot;
    expect(rest).toEqual({ ref, title, originalTitle, releaseDate, run: null, seasons: [] });
    expect(overview).toEqual({ fr: expect.any(String), en: expect.any(String) });
    expect(overview.fr).not.toBe(overview.en);
    expect(imageUrl(posterPath)).toBe(true);
    expect(imageUrl(backdropPath)).toBe(true);
  });

  it('returns a Movie with no Release Date announced yet as Unannounced', async () => {
    const { ref, title, originalTitle } = adapter.undatedMovie;
    const snapshot = await adapter.catalogue.fetch(ref);
    expect(snapshot).toMatchObject({ ref, title, originalTitle, releaseDate: null, run: null });
  });

  it('returns a Series with its Premiere and its Run in the domain words', async () => {
    const { ref, title, originalTitle, releaseDate, run } = adapter.series;
    const snapshot = await adapter.catalogue.fetch(ref);
    expect(snapshot).toMatchObject({ ref, title, originalTitle, releaseDate, run });
  });

  it('returns every Season of a Series, Specials included and flagged', async () => {
    const snapshot = await adapter.catalogue.fetch(adapter.series.ref);
    expect(snapshot.seasons.map((s) => [s.seasonNumber, s.isSpecial, s.episodes.length])).toEqual(
      adapter.series.seasons,
    );
  });

  it('names Seasons and Episodes in both Languages', async () => {
    const snapshot = await adapter.catalogue.fetch(adapter.series.ref);
    const first = snapshot.seasons.find((s) => s.seasonNumber === 1);
    expect(first?.name).toEqual(adapter.series.firstSeasonName);
    expect(first?.episodes[0]).toEqual(adapter.series.firstEpisode);
  });

  it('raises "not found" for a Media the Catalogue does not know', async () => {
    const failure = adapter.catalogue.fetch(adapter.missing);
    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'not_found' });
  });
});
