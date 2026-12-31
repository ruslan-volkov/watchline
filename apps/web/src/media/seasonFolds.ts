import { useState } from 'react';

import type { CopySeason, SeriesProgress } from '@watchline/domain';

export function firstOpenSeason(
  progress: Pick<SeriesProgress, 'defaultSeason' | 'nextEpisode'> | null,
  sections: readonly CopySeason[],
): number | null {
  const numbered = sections.filter((s) => !s.isSpecial);
  if (numbered.length === 0) return null;
  if (progress?.defaultSeason != null) return progress.defaultSeason;
  if (progress && !progress.nextEpisode) return numbered[numbered.length - 1].seasonNumber;
  return progress?.nextEpisode?.seasonNumber ?? numbered[0].seasonNumber;
}

export function useSeasonFolds(sections: readonly CopySeason[], firstOpen: number | null) {
  const [chosenByPerson, setChosenByPerson] = useState<ReadonlySet<number> | null>(null);
  const followingMarks = new Set(firstOpen === null ? [] : [firstOpen]);
  const open = chosenByPerson ?? followingMarks;
  const every = sections.map((s) => s.seasonNumber);
  const allOpen = every.length > 0 && every.every((n) => open.has(n));
  return {
    isOpen: (seasonNumber: number) => open.has(seasonNumber),
    allOpen,
    toggle: (seasonNumber: number) =>
      setChosenByPerson(
        new Set(
          open.has(seasonNumber)
            ? [...open].filter((n) => n !== seasonNumber)
            : [...open, seasonNumber],
        ),
      ),
    toggleAll: () => setChosenByPerson(new Set(allOpen ? [] : every)),
    keepAsTheyAre: () => setChosenByPerson((was) => was ?? open),
  };
}
