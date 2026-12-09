import { type CopySeason, numberedSeasons, type SeriesCopy, specials } from '@watchline/domain';

/** One section of a Series' details page: a numbered Season, or the Specials. */
export interface SeasonSectionShown {
  season: CopySeason;
  /** Whether it is open before the User clicks its header. */
  openAtFirst: boolean;
}

/**
 * The sections a Series' details page lists: its numbered Seasons, then its Specials when
 * the copy lists any (docs/adr/0004). The Season holding `defaultSeason` opens first; the
 * Specials are always closed at first, since where the User left off is a numbered Episode.
 */
export function seasonSections(
  copy: SeriesCopy | null,
  defaultSeason: number | null,
): SeasonSectionShown[] {
  const numbered = numberedSeasons(copy).map((season) => ({
    season,
    openAtFirst: season.seasonNumber === defaultSeason,
  }));
  const s0 = specials(copy);
  return s0 ? [...numbered, { season: s0, openAtFirst: false }] : numbered;
}
