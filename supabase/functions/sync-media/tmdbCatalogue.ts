// The Catalogue adapter for TMDB. Pure apart from the injected fetch, so Jest runs it
// against recorded responses (see catalogue.contract.test.ts). Every path is asked in French
// and in English (docs/adr/0012); what doesn't depend on the Language (images, dates, the
// Run, which Seasons and Episodes exist) is read from the French answer. Media Search and
// Trending (CatalogueSearch) are read the same way.
import {
  type Catalogue,
  CatalogueError,
  type CatalogueRef,
  type CatalogueSearch,
  inLanguage,
  type Language,
  type MediaSnapshot,
  type MediaSummarySnapshot,
  type Run,
  type SeasonSnapshot,
} from './catalogue.ts';

const BASE = 'https://api.themoviedb.org/3';
const POSTER = 'https://image.tmdb.org/t/p/w500';
const BACKDROP = 'https://image.tmdb.org/t/p/w780';

/** TMDB's Series `status` (always English) to the Run. Anything else is no Run. */
const RUNS: Record<string, Run> = {
  'Returning Series': 'running',
  Planned: 'unreleased',
  'In Production': 'unreleased',
  Pilot: 'unreleased',
  Ended: 'ended',
  Canceled: 'canceled',
};

interface TmdbMedia {
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  status?: string;
  /** A Series' Seasons, without their Episodes; Season 0 holds the Specials. */
  seasons?: { season_number: number }[];
}

/** One result of /search/multi or /trending/all/week, where people come too. */
type TmdbListItem = TmdbMedia & { id: number; media_type?: string };

interface TmdbList {
  results?: TmdbListItem[];
}

interface TmdbSeason {
  name?: string;
  episodes?: { episode_number: number; name?: string; air_date?: string | null }[];
}

/** What TMDB is asked in for each Language. */
const LOCALES: Record<Language, string> = { fr: 'fr-FR', en: 'en-US' };

const image = (base: string, path: string | null | undefined) => (path ? `${base}${path}` : null);

/** TMDB sends "" for a text it has no translation for. */
const text = (value: string | undefined): string | null => value || null;

/**
 * A Media's texts in both Languages, and what doesn't depend on the Language from the
 * French answer; null when TMDB gave it no title at all.
 */
function summaryOf(ref: CatalogueRef, fr: TmdbMedia, en: TmdbMedia): MediaSummarySnapshot | null {
  const movie = ref.mediaType === 'movie';
  const title = {
    fr: text(movie ? fr.title : fr.name),
    en: text(movie ? en.title : en.name),
  };
  // A Media always has a title: the original one, or failing that a translated one.
  const originalTitle =
    text(movie ? fr.original_title : fr.original_name) ?? inLanguage('fr', title, null);
  if (!originalTitle) return null;
  return {
    ref,
    title,
    originalTitle,
    overview: { fr: text(fr.overview), en: text(en.overview) },
    posterPath: image(POSTER, fr.poster_path),
    backdropPath: image(BACKDROP, fr.backdrop_path),
    // TMDB sends "" for a date it doesn't have yet.
    releaseDate: (movie ? fr.release_date : fr.first_air_date) || null,
  };
}

export function tmdbCatalogue(deps: {
  token: string;
  fetch?: typeof fetch;
}): Catalogue & CatalogueSearch {
  const doFetch = deps.fetch ?? fetch;

  async function get<T>(
    path: string,
    language: Language,
    params: Record<string, string> = {},
  ): Promise<T> {
    const query = new URLSearchParams({ language: LOCALES[language], ...params });
    let res: Response;
    try {
      res = await doFetch(`${BASE}${path}?${query}`, {
        headers: { Authorization: `Bearer ${deps.token}`, accept: 'application/json' },
      });
    } catch (e) {
      throw new CatalogueError('unavailable', `TMDB unreachable on ${path}: ${String(e)}`);
    }
    if (res.status === 404) throw new CatalogueError('not_found', `TMDB 404 on ${path}`);
    if (!res.ok) throw new CatalogueError('unavailable', `TMDB ${res.status} on ${path}`);
    try {
      return (await res.json()) as T;
    } catch (e) {
      throw new CatalogueError('unavailable', `TMDB sent an unreadable body on ${path}: ${e}`);
    }
  }

  /** The same path in French and in English. */
  const inBoth = <T>(path: string, params?: Record<string, string>) =>
    Promise.all([get<T>(path, 'fr', params), get<T>(path, 'en', params)]);

  /**
   * A list of Media (Search, Trending) in both Languages. Which Media, and in what order,
   * comes from the French list; the English one only adds its texts. Any failure, even a
   * 404, is `unavailable`: a list has no Media to be missing.
   */
  async function list(path: string, params?: Record<string, string>) {
    let fr: TmdbList;
    let en: TmdbList;
    try {
      [fr, en] = await inBoth<TmdbList>(path, params);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new CatalogueError('unavailable', message);
    }
    if (!Array.isArray(fr.results) || !Array.isArray(en.results)) {
      throw new CatalogueError('unavailable', `TMDB sent no results on ${path}`);
    }
    const key = (item: TmdbListItem) => `${item.media_type}/${item.id}`;
    const english = new Map(en.results.map((item) => [key(item), item]));
    return fr.results.flatMap((item) => {
      const mediaType = item.media_type;
      if (mediaType !== 'movie' && mediaType !== 'tv') return [];
      const summary = summaryOf({ mediaType, tmdbId: item.id }, item, english.get(key(item)) ?? {});
      return summary ? [summary] : [];
    });
  }

  /**
   * One Season with its Episodes, in both Languages. Any failure, even a 404, fails the
   * whole fetch: the Series exists, and a partial snapshot would shrink the copy. Which
   * Episodes there are and when they air comes from the French answer; the English one only
   * names them.
   */
  async function season(tmdbId: number, seasonNumber: number): Promise<SeasonSnapshot> {
    const path = `/tv/${tmdbId}/season/${seasonNumber}`;
    let fr: TmdbSeason;
    let en: TmdbSeason;
    try {
      [fr, en] = await inBoth<TmdbSeason>(path);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new CatalogueError('unavailable', `Season ${seasonNumber} failed: ${message}`);
    }
    if (!Array.isArray(fr.episodes) || !Array.isArray(en.episodes)) {
      throw new CatalogueError('unavailable', `TMDB sent no Episodes on ${path}`);
    }
    const english = new Map(en.episodes.map((e) => [e.episode_number, e.name]));
    return {
      seasonNumber,
      name: { fr: text(fr.name), en: text(en.name) },
      isSpecial: seasonNumber === 0,
      episodes: fr.episodes.map((e) => ({
        episodeNumber: e.episode_number,
        title: { fr: text(e.name), en: text(english.get(e.episode_number)) },
        airDate: e.air_date || null,
      })),
    };
  }

  return {
    async fetch(ref: CatalogueRef): Promise<MediaSnapshot> {
      const path = `/${ref.mediaType}/${ref.tmdbId}`;
      const [fr, en] = await inBoth<TmdbMedia>(path);
      const summary = summaryOf(ref, fr, en);
      if (!summary) throw new CatalogueError('unavailable', `TMDB sent no title on ${path}`);
      return {
        ...summary,
        run: ref.mediaType === 'movie' ? null : (RUNS[fr.status ?? ''] ?? null),
        seasons:
          ref.mediaType === 'movie'
            ? []
            : await Promise.all((fr.seasons ?? []).map((s) => season(ref.tmdbId, s.season_number))),
      };
    },

    async search(query: string) {
      const q = query.trim();
      if (!q) return [];
      return list('/search/multi', { query: q, include_adult: 'false', page: '1' });
    },

    async trending() {
      return list('/trending/all/week');
    },
  };
}
