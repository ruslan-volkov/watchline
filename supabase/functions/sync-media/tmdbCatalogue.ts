// The Catalogue adapter for TMDB. Pure apart from the injected fetch, so Jest runs it
// against recorded responses (see catalogue.contract.test.ts). A snapshot's every path is
// asked in French and in English (docs/adr/0012); what doesn't depend on the Language
// (images, dates, the Run, which Seasons and Episodes exist) is read from the French answer.
// Media Search and Trending (CatalogueSearch) are read the same way. Media details
// (CatalogueDetails) are asked in the reader's Language only, the Media's other texts read
// from TMDB's translations.
import {
  type Catalogue,
  CatalogueError,
  type CatalogueRef,
  type CatalogueDetails,
  type CatalogueSearch,
  type EpisodeRefSnapshot,
  type InEachLanguage,
  inLanguage,
  type Language,
  otherLanguage,
  type MediaDetailsSnapshot,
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
  seasons?: TmdbSeasonSummary[];
  last_episode_to_air?: TmdbEpisode | null;
  next_episode_to_air?: TmdbEpisode | null;
  /** Asked for with `append_to_response=translations`: the texts in every language. */
  translations?: { translations?: TmdbTranslation[] };
}

interface TmdbSeasonSummary {
  season_number: number;
  name?: string;
  episode_count?: number;
  /** When its first Episode airs. */
  air_date?: string | null;
}

interface TmdbEpisode {
  season_number: number;
  episode_number: number;
  name?: string;
  air_date?: string | null;
}

interface TmdbTranslation {
  iso_639_1?: string;
  iso_3166_1?: string;
  data?: Pick<TmdbMedia, 'title' | 'name' | 'overview'>;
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

/** A text read in `language` only: unknown in the other. */
const readIn = (language: Language, value: string | undefined): InEachLanguage => ({
  fr: null,
  en: null,
  [language]: text(value),
});

/**
 * A Media's texts in both Languages from `texts`, and what doesn't depend on the Language
 * from `media`; null when TMDB gave it no title at all.
 */
function summaryOf(
  ref: CatalogueRef,
  media: TmdbMedia,
  texts: Record<Language, TmdbMedia>,
): MediaSummarySnapshot | null {
  const movie = ref.mediaType === 'movie';
  const title = {
    fr: text(movie ? texts.fr.title : texts.fr.name),
    en: text(movie ? texts.en.title : texts.en.name),
  };
  // A Media always has a title: the original one, or failing that a translated one.
  const originalTitle =
    text(movie ? media.original_title : media.original_name) ?? inLanguage('fr', title, null);
  if (!originalTitle) return null;
  return {
    ref,
    title,
    originalTitle,
    overview: { fr: text(texts.fr.overview), en: text(texts.en.overview) },
    posterPath: image(POSTER, media.poster_path),
    backdropPath: image(BACKDROP, media.backdrop_path),
    // TMDB sends "" for a date it doesn't have yet.
    releaseDate: (movie ? media.release_date : media.first_air_date) || null,
  };
}

/** A Media's texts in `language` from its translations, in the locale asked for if any. */
function translated(media: TmdbMedia, language: Language): TmdbMedia {
  const [code, region] = LOCALES[language].split('-');
  const ours = (media.translations?.translations ?? []).filter((t) => t.iso_639_1 === code);
  return { ...(ours.find((t) => t.iso_3166_1 === region) ?? ours[0])?.data };
}

/** An Episode TMDB names in a Series' answer, read in `language`; none for a Special. */
function episodeRef(
  episode: TmdbEpisode | null | undefined,
  language: Language,
): EpisodeRefSnapshot | null {
  if (!episode || episode.season_number === 0) return null;
  return {
    seasonNumber: episode.season_number,
    episodeNumber: episode.episode_number,
    title: readIn(language, episode.name),
    airDate: episode.air_date || null,
  };
}

export function tmdbCatalogue(deps: {
  token: string;
  fetch?: typeof fetch;
}): Catalogue & CatalogueSearch & CatalogueDetails {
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
      const en = english.get(key(item)) ?? {};
      const summary = summaryOf({ mediaType, tmdbId: item.id }, item, { fr: item, en });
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

  /** An Episode of a Season read in `language`, the first `pick` chooses; null for none. */
  async function episodeOf(
    tmdbId: number,
    season: TmdbSeasonSummary | undefined,
    language: Language,
    pick: (episodes: TmdbEpisode[]) => TmdbEpisode | undefined,
  ): Promise<EpisodeRefSnapshot | null> {
    if (!season) return null;
    const path = `/tv/${tmdbId}/season/${season.season_number}`;
    const read = await get<TmdbSeason>(path, language);
    const episodes = (read.episodes ?? []).map((e) => ({
      ...e,
      season_number: season.season_number,
    }));
    return episodeRef(pick(episodes), language);
  }

  /**
   * TMDB's last and next Episodes, outside the Specials. When TMDB names a Special, the
   * numbered one is read from the one Season it must be in: at most two more calls.
   */
  async function lastAndNext(tmdbId: number, media: TmdbMedia, language: Language) {
    const numbered = (media.seasons ?? []).filter(
      (s) => s.season_number > 0 && (s.episode_count ?? 0) > 0,
    );
    const tmdbLast = media.last_episode_to_air;
    const lastDay = tmdbLast?.air_date;
    let last = episodeRef(tmdbLast, language);
    if (tmdbLast?.season_number === 0 && lastDay) {
      const aired = numbered.filter((s) => s.air_date && s.air_date <= lastDay).at(-1);
      last = await episodeOf(tmdbId, aired, language, (episodes) =>
        episodes.filter((e) => e.air_date && e.air_date <= lastDay).at(-1),
      );
    }
    const tmdbNext = media.next_episode_to_air;
    const nextDay = tmdbNext?.air_date;
    let next = episodeRef(tmdbNext, language);
    if (tmdbNext?.season_number === 0 && nextDay) {
      const after = last?.seasonNumber ?? 0;
      const current = numbered.find(
        (s) => s.season_number === after && (s.episode_count ?? 0) > (last?.episodeNumber ?? 0),
      );
      const coming = current ?? numbered.find((s) => s.season_number > after);
      next = await episodeOf(tmdbId, coming, language, (episodes) =>
        episodes.find(
          (e) =>
            e.air_date &&
            e.air_date >= nextDay &&
            (e.season_number > after || e.episode_number > (last?.episodeNumber ?? 0)),
        ),
      );
    }
    return { last, next };
  }

  return {
    async fetch(ref: CatalogueRef): Promise<MediaSnapshot> {
      const path = `/${ref.mediaType}/${ref.tmdbId}`;
      const [fr, en] = await inBoth<TmdbMedia>(path);
      const summary = summaryOf(ref, fr, { fr, en });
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

    /**
     * One call in `language`, the other Language's texts appended as translations, and one
     * Season more for each of the last and next Episodes TMDB gives as a Special.
     */
    async details(ref: CatalogueRef, language: Language): Promise<MediaDetailsSnapshot> {
      const path = `/${ref.mediaType}/${ref.tmdbId}`;
      const media = await get<TmdbMedia>(path, language, { append_to_response: 'translations' });
      const other = otherLanguage(language);
      const texts = { [language]: media, [other]: translated(media, other) } as Record<
        Language,
        TmdbMedia
      >;
      const summary = summaryOf(ref, media, texts);
      if (!summary) throw new CatalogueError('unavailable', `TMDB sent no title on ${path}`);
      const series = ref.mediaType === 'tv';
      const episodes = series ? await lastAndNext(ref.tmdbId, media, language) : null;
      return {
        ...summary,
        run: series ? (RUNS[media.status ?? ''] ?? null) : null,
        seasons: series
          ? (media.seasons ?? []).map((s) => ({
              seasonNumber: s.season_number,
              name: readIn(language, s.name),
              isSpecial: s.season_number === 0,
              episodeCount: s.episode_count ?? 0,
            }))
          : [],
        lastEpisode: episodes?.last ?? null,
        nextEpisode: episodes?.next ?? null,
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
