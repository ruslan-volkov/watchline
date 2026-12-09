// The snapshot in the shape apply_media_snapshot reads (0023, Seasons since 0024, English
// since 0045; the database flags Season 0 as Specials itself). Pure, so Jest can test it.
//
// Each text is stored once per Language (docs/adr/0012): the French in the columns every
// reader has always read, the English in the `_en` ones beside them. A missing translation
// is filled here, by inLanguage, so no column a reader shows is ever empty.
import { inLanguage, type Language, type MediaSnapshot } from './catalogue.ts';

/** What a Season or Episode is called when the Catalogue names it in neither Language. */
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
