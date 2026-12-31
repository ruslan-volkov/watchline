import {
  type Catalogue,
  CatalogueError,
  type CatalogueRef,
  type CatalogueDetails,
  type CatalogueSearch,
  type CatalogueSimilar,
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
import { mapInPool } from '../_shared/pool.ts';
import * as v from 'valibot';
import { decode } from './decode.ts';

const BASE = 'https://api.themoviedb.org/3';
const POSTER = 'https://image.tmdb.org/t/p/w500';
const BACKDROP = 'https://image.tmdb.org/t/p/w780';

const TMDB_TIMEOUT_MS = 10_000;

const SEASONS_IN_FLIGHT = 4;

const RETRY_BACKOFF_MS = [500, 1500];

const RETRY_AFTER_CEILING_MS = 5_000;

/** TMDB's Series `status` (always English) to the Run. Anything else is no Run. */
const RUNS: Record<string, Run> = {
  'Returning Series': 'running',
  Planned: 'unreleased',
  'In Production': 'unreleased',
  Pilot: 'unreleased',
  Ended: 'ended',
  Canceled: 'canceled',
};

const MaybeText = v.nullish(v.string());
const MaybeCount = v.nullish(v.number());

const TmdbEpisode = v.object({
  season_number: v.number(),
  episode_number: v.number(),
  name: MaybeText,
  air_date: MaybeText,
});

type TmdbEpisode = v.InferOutput<typeof TmdbEpisode>;

const TmdbSeasonSummary = v.object({
  season_number: v.number(),
  name: MaybeText,
  episode_count: MaybeCount,
  air_date: MaybeText,
});

type TmdbSeasonSummary = v.InferOutput<typeof TmdbSeasonSummary>;

const textEntries = { title: MaybeText, name: MaybeText, overview: MaybeText };

const TmdbTranslations = v.object({
  translations: v.nullish(
    v.array(
      v.object({
        iso_639_1: MaybeText,
        iso_3166_1: MaybeText,
        data: v.nullish(v.object(textEntries)),
      }),
    ),
  ),
});

const mediaEntries = {
  ...textEntries,
  original_title: MaybeText,
  original_name: MaybeText,
  poster_path: MaybeText,
  backdrop_path: MaybeText,
  release_date: MaybeText,
  first_air_date: MaybeText,
  status: MaybeText,
  seasons: v.nullish(v.array(TmdbSeasonSummary)),
  last_episode_to_air: v.nullish(TmdbEpisode),
  next_episode_to_air: v.nullish(TmdbEpisode),
  translations: v.nullish(TmdbTranslations),
};

const TmdbMedia = v.object(mediaEntries);

type TmdbMedia = v.InferOutput<typeof TmdbMedia>;

const TmdbList = v.object({
  results: v.array(v.object({ ...mediaEntries, id: v.number(), media_type: MaybeText })),
});

type TmdbListItem = v.InferOutput<typeof TmdbList>['results'][number];

const TmdbSeason = v.object({
  name: MaybeText,
  episodes: v.nullish(
    v.array(v.object({ episode_number: v.number(), name: MaybeText, air_date: MaybeText })),
  ),
});

const LOCALES: Record<Language, string> = { fr: 'fr-FR', en: 'en-US' };

const image = (base: string, path: string | null | undefined) => (path ? `${base}${path}` : null);

/** TMDB sends "" for a text it has no translation for. */
const text = (value: string | null | undefined): string | null => value || null;

const readIn = (language: Language, value: string | null | undefined): InEachLanguage => ({
  fr: null,
  en: null,
  [language]: text(value),
});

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
    releaseDate: (movie ? media.release_date : media.first_air_date) || null,
  };
}

const withoutQueryString = (text: string) => text.replace(/\?[^\s)]*/g, '');

const causeOf = (e: unknown) => (e instanceof CatalogueError ? e.cause : e);

function translated(media: TmdbMedia, language: Language): TmdbMedia {
  const [code, region] = LOCALES[language].split('-');
  const ours = (media.translations?.translations ?? []).filter((t) => t.iso_639_1 === code);
  return { ...(ours.find((t) => t.iso_3166_1 === region) ?? ours[0])?.data };
}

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
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}): Catalogue & CatalogueSearch & CatalogueDetails & CatalogueSimilar {
  const doFetch = deps.fetch ?? fetch;
  const timeoutMs = deps.timeoutMs ?? TMDB_TIMEOUT_MS;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const random = deps.random ?? Math.random;

  async function get<S extends v.GenericSchema>(
    schema: S,
    path: string,
    language: Language,
    params: Record<string, string> = {},
  ): Promise<v.InferOutput<S>> {
    const query = new URLSearchParams({ language: LOCALES[language], ...params });
    for (let attempt = 0; ; attempt++) {
      const signal = AbortSignal.timeout(timeoutMs);
      let res: Response;
      try {
        res = await doFetch(`${BASE}${path}?${query}`, {
          headers: { Authorization: `Bearer ${deps.token}`, accept: 'application/json' },
          signal,
        });
      } catch (e) {
        const failure = new CatalogueError(
          'unavailable',
          `TMDB unreachable on ${path}: ${withoutQueryString(String(e))}`,
          { cause: e },
        );
        if (signal.aborted || attempt >= RETRY_BACKOFF_MS.length) throw failure;
        await sleep(backoff(attempt));
        continue;
      }
      if (res.status === 404) throw new CatalogueError('not_found', `TMDB 404 on ${path}`);
      if (!res.ok) {
        const failure = new CatalogueError('unavailable', `TMDB ${res.status} on ${path}`);
        const wait = res.status === 429 || res.status >= 500 ? waitBefore(res, attempt) : null;
        if (wait === null || attempt >= RETRY_BACKOFF_MS.length) throw failure;
        await sleep(wait);
        continue;
      }
      let reply: unknown;
      try {
        reply = await res.json();
      } catch (e) {
        if (signal.aborted) {
          throw new CatalogueError('unavailable', `TMDB timed out sending ${path}`, {
            cause: signal.reason,
          });
        }
        throw new CatalogueError('unavailable', `TMDB sent an unreadable body on ${path}: ${e}`);
      }
      return decode(
        schema,
        reply,
        (problem) =>
          new CatalogueError(
            'unavailable',
            `TMDB sent a reply it can't read on ${path}: ${problem}`,
          ),
      );
    }
  }

  function backoff(attempt: number) {
    return Math.round(RETRY_BACKOFF_MS[attempt] * (0.5 + random()));
  }

  function waitBefore(res: Response, attempt: number): number | null {
    const retryAfter = res.headers.get('Retry-After')?.trim();
    if (!retryAfter || !/^\d+$/.test(retryAfter)) return backoff(attempt);
    const ms = Number(retryAfter) * 1000;
    return ms <= RETRY_AFTER_CEILING_MS ? ms : null;
  }

  const inBoth = <S extends v.GenericSchema>(
    schema: S,
    path: string,
    params?: Record<string, string>,
  ) => Promise.all([get(schema, path, 'fr', params), get(schema, path, 'en', params)]);

  async function list(path: string, params?: Record<string, string>) {
    let fr: v.InferOutput<typeof TmdbList>;
    let en: v.InferOutput<typeof TmdbList>;
    try {
      [fr, en] = await inBoth(TmdbList, path, params);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new CatalogueError('unavailable', message, { cause: causeOf(e) });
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

  async function season(tmdbId: number, seasonNumber: number): Promise<SeasonSnapshot> {
    const path = `/tv/${tmdbId}/season/${seasonNumber}`;
    let fr: v.InferOutput<typeof TmdbSeason>;
    let en: v.InferOutput<typeof TmdbSeason>;
    try {
      [fr, en] = await inBoth(TmdbSeason, path);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new CatalogueError('unavailable', `Season ${seasonNumber} failed: ${message}`, {
        cause: causeOf(e),
      });
    }
    if (!fr.episodes || !en.episodes) {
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

  async function episodeOf(
    tmdbId: number,
    season: TmdbSeasonSummary | undefined,
    language: Language,
    pick: (episodes: TmdbEpisode[]) => TmdbEpisode | undefined,
  ): Promise<EpisodeRefSnapshot | null> {
    if (!season) return null;
    const path = `/tv/${tmdbId}/season/${season.season_number}`;
    const read = await get(TmdbSeason, path, language);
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
      const [fr, en] = await inBoth(TmdbMedia, path);
      const summary = summaryOf(ref, fr, { fr, en });
      if (!summary) throw new CatalogueError('unavailable', `TMDB sent no title on ${path}`);
      return {
        ...summary,
        run: ref.mediaType === 'movie' ? null : (RUNS[fr.status ?? ''] ?? null),
        seasons:
          ref.mediaType === 'movie'
            ? []
            : await mapInPool(fr.seasons ?? [], SEASONS_IN_FLIGHT, (s) =>
                season(ref.tmdbId, s.season_number),
              ),
      };
    },

    async details(ref: CatalogueRef, language: Language): Promise<MediaDetailsSnapshot> {
      const path = `/${ref.mediaType}/${ref.tmdbId}`;
      const media = await get(TmdbMedia, path, language, { append_to_response: 'translations' });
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

    async similar(ref: CatalogueRef, language: Language) {
      const path = `/${ref.mediaType}/${ref.tmdbId}/recommendations`;
      const found = await get(TmdbList, path, language, { page: '1' });
      const other = otherLanguage(language);
      return found.results.flatMap((item) => {
        const texts = { [language]: item, [other]: {} } as Record<Language, TmdbMedia>;
        const summary = summaryOf({ mediaType: ref.mediaType, tmdbId: item.id }, item, texts);
        return summary ? [summary] : [];
      });
    },
  };
}
