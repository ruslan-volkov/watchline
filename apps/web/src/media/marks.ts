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

export interface SeasonRow {
  watched: number;
  total: number;
  check: SeasonCheck;
}

export function seasonRow<E>(
  listed: readonly E[],
  { isMarked, isAired }: { isMarked: (episode: E) => boolean; isAired: (episode: E) => boolean },
): SeasonRow {
  const aired = listed.filter(isAired);
  return {
    watched: listed.filter(isMarked).length,
    total: listed.length,
    check: seasonCheck({ watched: aired.filter(isMarked).length, aired: aired.length }),
  };
}

export function namedByNumber({
  title,
  episodeNumber,
}: {
  title: string;
  episodeNumber: number;
}): boolean {
  return new RegExp(`^[eé]pisode ${episodeNumber}$`, 'i').test(title.trim());
}
