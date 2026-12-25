import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

function listing(lists: Record<string, { 'fr-FR': unknown[]; 'en-US': unknown[] }>) {
  const urls: URL[] = [];
  const fetch = (async (input: string) => {
    const url = new URL(input);
    urls.push(url);
    const list = lists[url.pathname.replace(/^\/3/, '')];
    const language = url.searchParams.get('language') as 'fr-FR' | 'en-US';
    if (!list) return { ok: false, status: 404, json: async () => ({}) } as Response;
    return { ok: true, status: 200, json: async () => ({ results: list[language] }) } as Response;
  }) as typeof globalThis.fetch;
  return { fetch, urls };
}

const dune = {
  fr: {
    id: 693134,
    media_type: 'movie',
    title: 'Dune : Deuxième partie',
    original_title: 'Dune: Part Two',
    overview: 'Paul Atréides s’unit à Chani.',
    poster_path: '/dune.jpg',
    backdrop_path: '/dune-wide.jpg',
    release_date: '2024-02-27',
  },
  en: {
    id: 693134,
    media_type: 'movie',
    title: 'Dune: Part Two',
    original_title: 'Dune: Part Two',
    overview: 'Paul Atreides unites with Chani.',
    release_date: '2024-02-27',
  },
};
const dark = {
  fr: {
    id: 70523,
    media_type: 'tv',
    name: 'Dark',
    original_name: 'Dark',
    overview: '',
    first_air_date: '',
  },
  en: {
    id: 70523,
    media_type: 'tv',
    name: 'Dark',
    original_name: 'Dark',
    overview: 'A missing child.',
  },
};
const person = { id: 1, media_type: 'person', name: 'Denis Villeneuve' };

describe('Media Search through TMDB', () => {
  it('asks TMDB in both Languages and gives each result its text in each', async () => {
    const { fetch, urls } = listing({
      '/search/multi': { 'fr-FR': [dune.fr, dark.fr, person], 'en-US': [dune.en, dark.en, person] },
    });

    const results = await tmdbCatalogue({ token: 't', fetch }).search('  dune ');

    expect(results).toEqual([
      {
        ref: { mediaType: 'movie', tmdbId: 693134 },
        title: { fr: 'Dune : Deuxième partie', en: 'Dune: Part Two' },
        originalTitle: 'Dune: Part Two',
        overview: { fr: 'Paul Atréides s’unit à Chani.', en: 'Paul Atreides unites with Chani.' },
        posterPath: 'https://image.tmdb.org/t/p/w500/dune.jpg',
        backdropPath: 'https://image.tmdb.org/t/p/w780/dune-wide.jpg',
        releaseDate: '2024-02-27',
      },
      {
        ref: { mediaType: 'tv', tmdbId: 70523 },
        title: { fr: 'Dark', en: 'Dark' },
        originalTitle: 'Dark',
        overview: { fr: null, en: 'A missing child.' },
        posterPath: null,
        backdropPath: null,
        releaseDate: null,
      },
    ]);
    expect(urls.map((u) => u.searchParams.get('language')).sort()).toEqual(['en-US', 'fr-FR']);
    for (const url of urls) {
      expect(url.searchParams.get('query')).toBe('dune');
      expect(url.searchParams.get('include_adult')).toBe('false');
    }
  });

  it('keeps a result TMDB lists in French only, with no English text', async () => {
    const { fetch } = listing({ '/search/multi': { 'fr-FR': [dune.fr], 'en-US': [] } });

    const [result] = await tmdbCatalogue({ token: 't', fetch }).search('dune');

    expect(result.title).toEqual({ fr: 'Dune : Deuxième partie', en: null });
  });

  it('asks nothing for a blank query', async () => {
    const { fetch, urls } = listing({});

    expect(await tmdbCatalogue({ token: 't', fetch }).search('   ')).toEqual([]);
    expect(urls).toEqual([]);
  });

  it('raises "unavailable" when TMDB fails', async () => {
    const { fetch } = listing({});

    const failure = tmdbCatalogue({ token: 't', fetch }).search('dune');

    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('keeps the search text out of the message when TMDB cannot be reached', async () => {
    const fetch = (async (input: string) => {
      throw new TypeError(`error sending request for url (${input}): connection refused`);
    }) as typeof globalThis.fetch;

    const failure = tmdbCatalogue({ token: 't', fetch, sleep: async () => {} }).search('zanzibar');

    await expect(failure).rejects.toMatchObject({
      message: expect.stringContaining('/search/multi'),
    });
    await expect(failure).rejects.toMatchObject({
      message: expect.not.stringContaining('zanzibar'),
    });
  });
});

describe('Trending through TMDB', () => {
  it('lists this week’s Media in both Languages, leaving people out', async () => {
    const { fetch, urls } = listing({
      '/trending/all/week': { 'fr-FR': [person, dark.fr, dune.fr], 'en-US': [dune.en, dark.en] },
    });

    const results = await tmdbCatalogue({ token: 't', fetch }).trending();

    expect(results.map((r) => [r.ref.tmdbId, r.title.fr, r.title.en])).toEqual([
      [70523, 'Dark', 'Dark'],
      [693134, 'Dune : Deuxième partie', 'Dune: Part Two'],
    ]);
    expect(urls).toHaveLength(2);
  });
});
