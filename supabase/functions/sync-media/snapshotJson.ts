import { inLanguage, type Language, type MediaSnapshot } from './catalogue.ts';

const generic: Record<Language, { specials: string; season: string; episode: string }> = {
  fr: { specials: 'Épisodes spéciaux', season: 'Saison', episode: 'Épisode' },
  en: { specials: 'Specials', season: 'Season', episode: 'Episode' },
};

const seasonName = (language: Language, seasonNumber: number) =>
  seasonNumber === 0 ? generic[language].specials : `${generic[language].season} ${seasonNumber}`;

export function snapshotJson(s: MediaSnapshot) {
  return {
    tmdb_id: s.ref.tmdbId,
    media_type: s.ref.mediaType,
    title: inLanguage('fr', s.title, s.originalTitle),
    title_en: inLanguage('en', s.title, s.originalTitle),
    original_title: s.originalTitle,
    overview: inLanguage('fr', s.overview, null),
    overview_en: inLanguage('en', s.overview, null),
    poster_path: s.posterPath,
    backdrop_path: s.backdropPath,
    release_date: s.releaseDate,
    run: s.run,
    seasons: s.seasons.map((season) => ({
      season_number: season.seasonNumber,
      name: inLanguage('fr', season.name, seasonName('fr', season.seasonNumber)),
      name_en: inLanguage('en', season.name, seasonName('en', season.seasonNumber)),
      episodes: season.episodes.map((e) => ({
        episode_number: e.episodeNumber,
        title: inLanguage('fr', e.title, `${generic.fr.episode} ${e.episodeNumber}`),
        title_en: inLanguage('en', e.title, `${generic.en.episode} ${e.episodeNumber}`),
        air_date: e.airDate,
      })),
    })),
  };
}
