/** What an Episode's check box shows, and whether a click does anything. */
export interface EpisodeCheck {
  state: 'marked' | 'unmarked' | 'unaired';
  enabled: boolean;
}

/**
 * An Episode's check box. An Episode that hasn't Aired can't be Marked; a Mark already on
 * one can still be taken back, as on the phone.
 */
export function episodeCheck({ marked, aired }: { marked: boolean; aired: boolean }): EpisodeCheck {
  if (marked) return { state: 'marked', enabled: true };
  return aired ? { state: 'unmarked', enabled: true } : { state: 'unaired', enabled: false };
}

/** What a Season's check shows, and what a click on it does. */
export interface SeasonCheck {
  state: 'none' | 'some' | 'all';
  action: 'mark' | 'unmark' | null;
}

/**
 * A Season's check, counted over its Aired Episodes only, so a Season still airing can be
 * all Marked: it Marks the Aired Episodes not yet Marked, or Unmarks them all once every
 * one is.
 */
export function seasonCheck({ watched, aired }: { watched: number; aired: number }): SeasonCheck {
  if (aired === 0) return { state: 'none', action: null };
  if (watched >= aired) return { state: 'all', action: 'unmark' };
  return { state: watched > 0 ? 'some' : 'none', action: 'mark' };
}
