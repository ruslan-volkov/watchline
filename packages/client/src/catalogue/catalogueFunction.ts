import * as v from 'valibot';
import type { Enums, MediaDetails, MediaSummary, MediaType } from '@watchline/domain';

import { ANALYTICS_CONSENT_HEADER, analyticsConsentValue } from '../analyticsConsent';
import type { MediaProvider } from './mediaProvider';

type Language = Enums<'app_language'>;

const Text = v.string();
const TextOrNull = v.nullable(v.string());
const Count = v.pipe(v.number(), v.integer());

const Episode = v.object({
  seasonNumber: Count,
  episodeNumber: Count,
  title: Text,
  airDate: TextOrNull,
});

const summaryEntries = {
  tmdbId: Count,
  mediaType: v.picklist(['movie', 'tv']),
  title: Text,
  posterPath: TextOrNull,
  backdropPath: TextOrNull,
  releaseDate: TextOrNull,
  overview: v.optional(Text),
};

const Summary = v.object(summaryEntries);

const nullWhenAbsent = <S extends v.GenericSchema>(schema: S) => v.nullish(schema, null);

const MovieDetails = v.object({
  ...summaryEntries,
  mediaType: v.literal('movie'),
  status: nullWhenAbsent(Text),
});

const SeriesDetails = v.object({
  ...summaryEntries,
  mediaType: v.literal('tv'),
  status: nullWhenAbsent(Text),
  seasonCount: Count,
  lastAirDate: nullWhenAbsent(Text),
  lastEpisodeToAir: nullWhenAbsent(Episode),
  nextEpisodeToAir: nullWhenAbsent(Episode),
});

const Details = v.variant('mediaType', [MovieDetails, SeriesDetails]);

const List = v.array(Summary);

function decode<S extends v.GenericSchema>(
  schema: S,
  what: string,
  value: unknown,
): v.InferOutput<S> {
  const result = v.safeParse(schema, value);
  if (!result.success) {
    throw new Error(
      `The catalogue function sent ${what} that is not a Media: ${JSON.stringify(value)}`,
    );
  }
  return result.output;
}

const detailsFrom = (value: unknown): MediaDetails => decode(Details, 'details', value);

const listFrom = (value: unknown): MediaSummary[] => decode(List, 'a list', value);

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
    if (!res.ok) throw new Error(`The catalogue function answered ${res.status} on ${path}`);
    return res.json();
  }

  async function getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null> {
    const body = await get(`/media/${mediaType}/${tmdbId}`);
    return body === null ? null : detailsFrom(body);
  }

  return {
    async search(query) {
      const q = query.trim();
      if (!q) return [];
      return listFrom(await get('/search', { q }));
    },

    async trending() {
      return listFrom(await get('/trending'));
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
