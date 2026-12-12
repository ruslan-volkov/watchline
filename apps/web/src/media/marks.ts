export interface EpisodeCheck {
  state: 'marked' | 'unmarked' | 'unaired';
  enabled: boolean;
}

export function episodeCheck({ marked, aired }: { marked: boolean; aired: boolean }): EpisodeCheck {
  if (marked) return { state: 'marked', enabled: true };
  return aired ? { state: 'unmarked', enabled: true } : { state: 'unaired', enabled: false };
}

export interface SeasonCheck {
  state: 'none' | 'some' | 'all';
  action: 'mark' | 'unmark' | null;
}

export function seasonCheck({ watched, aired }: { watched: number; aired: number }): SeasonCheck {
  if (aired === 0) return { state: 'none', action: null };
  if (watched >= aired) return { state: 'all', action: 'unmark' };
  return { state: watched > 0 ? 'some' : 'none', action: 'mark' };
}
