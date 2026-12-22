import type { EpisodeInfo, Enums, MediaDetails, MediaSummary, MediaType } from '@watchline/domain';
import * as v from 'valibot';

import { ANALYTICS_CONSENT_HEADER, analyticsConsentValue } from '../analyticsConsent';
import { decode } from '../decode';
import { CatalogueReplyError } from './catalogueReplyError';
import type { MediaProvider } from './mediaProvider';

type Language = Enums<'app_language'>;

const Text = v.string();
const TextOrNull = v.nullable(Text);
const NullWhenMissing = <S extends v.GenericSchema>(schema: S) => v.nullish(schema, null);
const Count = v.pipe(v.number(), v.integer());

const Episode = v.object({
  seasonNumber: Count,
  episodeNumber: Count,
  title: Text,
  airDate: TextOrNull,
} satisfies Record<keyof EpisodeInfo, v.GenericSchema>);

const summaryEntries = {
  tmdbId: Count,
  mediaType: v.picklist(['movie', 'tv']),
  title: Text,
  posterPath: TextOrNull,
  backdropPath: TextOrNull,
  releaseDate: TextOrNull,
  overview: v.optional(Text),
} satisfies Record<keyof MediaSummary, v.GenericSchema>;

const MovieDetails = v.object({
  ...summaryEntries,
  mediaType: v.literal('movie'),
  status: NullWhenMissing(Text),
} satisfies Record<keyof MediaSummary | 'status', v.GenericSchema>);

const SeriesDetails = v.object({
  ...summaryEntries,
  mediaType: v.literal('tv'),
  status: NullWhenMissing(Text),
  seasonCount: Count,
  lastAirDate: NullWhenMissing(Text),
  lastEpisodeToAir: NullWhenMissing(Episode),
  nextEpisodeToAir: NullWhenMissing(Episode),
} satisfies Record<Exclude<keyof MediaDetails, 'genres' | 'runtimeMinutes'>, v.GenericSchema>);

const Details = v.variant('mediaType', [MovieDetails, SeriesDetails]);

const List = v.array(v.object(summaryEntries));

const unexpectedReply = (problem: string) => new CatalogueReplyError('unexpected-reply', problem);

export function createCatalogueFunctionProvider({
  supabaseUrl,
  anonKey,
  analyticsConsent,
  language,
}: {
  supabaseUrl: string;
  anonKey: string;
  analyticsConsent: () => boolean;
  language: Language;
}): MediaProvider {
  async function get(path: string, params: Record<string, string> = {}): Promise<unknown> {
    const query = new URLSearchParams({ language, ...params });
    const res = await fetch(`${supabaseUrl}/functions/v1/catalogue${path}?${query}`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        [ANALYTICS_CONSENT_HEADER]: analyticsConsentValue(analyticsConsent()),
      },
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new CatalogueReplyError(
        'http',
        `The catalogue function answered ${res.status} on ${path}`,
        res.status,
      );
    }
    try {
      return await res.json();
    } catch {
      throw unexpectedReply(`${path}: not JSON`);
    }
  }

  async function getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null> {
    const body = await get(`/media/${mediaType}/${tmdbId}`);
    return body === null ? null : decode(Details, body, unexpectedReply);
  }

  return {
    async search(query) {
      const q = query.trim();
      if (!q) return [];
      return decode(List, await get('/search', { q }), unexpectedReply);
    },

    async trending() {
      return decode(List, await get('/trending'), unexpectedReply);
    },

    getDetails,

    async getShowStatus(tmdbId) {
      const details = await getDetails(tmdbId, 'tv');
      if (!details) return null;
      return {
        status: details.status ?? null,
        lastAirDate: details.lastAirDate ?? null,
        lastEpisodeToAir: details.lastEpisodeToAir ?? null,
        nextEpisodeToAir: details.nextEpisodeToAir ?? null,
      };
    },

    async getTvdbId() {
      throw new Error('The catalogue function has no TVDB ids: only the phone’s NAS uses them');
    },
  };
}
