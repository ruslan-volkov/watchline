const COPY_SELECT =
  '*, seasons(season_number, name, is_special, episodes(episode_number, title, air_date))';

interface PostgrestCopyRow extends MediaRow {
  seasons: {
    season_number: number;
    name: string;
    is_special: boolean;
    episodes: { episode_number: number; title: string; air_date: string | null }[];
  }[];
}

export async function fetchMediaCopy(client: Client, ref: CatalogueRef): Promise<MediaCopy | null> {
  const { data, error } = await client
    .from('media')
    .select(COPY_SELECT)
    .eq('tmdb_id', ref.tmdbId)
    .eq('media_type', ref.mediaType)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as PostgrestCopyRow;
  return {
    id: row.id,
    tmdbId: row.tmdb_id,
    mediaType: row.media_type,
    title: row.title,
    posterPath: row.poster_path,
    backdropPath: row.backdrop_path,
    releaseDate: row.release_date,
    run: row.run,
    syncedAt: row.synced_at,
    seasons: row.seasons
      .map((s) => ({
        seasonNumber: s.season_number,
        name: s.name,
        isSpecial: s.is_special,
        episodes: s.episodes
          .map((e) => ({
            seasonNumber: s.season_number,
            episodeNumber: e.episode_number,
            title: e.title,
            airDate: e.air_date,
          }))
          .sort((a, b) => a.episodeNumber - b.episodeNumber),
      }))
      .sort((a, b) => a.seasonNumber - b.seasonNumber),
  };
}

interface TimelineItemRow {
  entry_id: string;
  media_id: string;
  tmdb_id: number;
  media_type: TimelineItem['mediaType'];
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  kind: TimelineItem['kind'];
  date: string | null;
  season_number: number | null;
  episode_number: number | null;
  episode_title: string | null;
}

export async function fetchTimelineItems(client: Client): Promise<TimelineItem[]> {
  const { data, error } = await client.rpc('timeline_items');
  if (error) throw error;
  return ((data ?? []) as unknown as TimelineItemRow[]).map((r) => ({
    entryId: r.entry_id,
    mediaId: r.media_id,
    tmdbId: r.tmdb_id,
    mediaType: r.media_type,
    title: r.title,
    posterPath: r.poster_path,
    backdropPath: r.backdrop_path,
    kind: r.kind,
    date: r.date,
    episode:
      r.season_number === null || r.episode_number === null
        ? null
        : {
            seasonNumber: r.season_number,
            episodeNumber: r.episode_number,
            title: r.episode_title ?? '',
          },
  }));
}
