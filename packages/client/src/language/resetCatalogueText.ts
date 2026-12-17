import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { friendKeys } from '../friends/friendKeys';
import { mediaKeys } from '../media/mediaKeys';
import { searchKeys } from '../media/searchKeys';
import { recommendationKeys } from '../recommendations/recommendationKeys';
import { watchKeys } from '../watch/watchKeys';
import type { Language } from './inLanguage';

const catalogueTextKeys = [
  searchKeys.all,
  mediaKeys.details(),
  watchKeys.copies(),
  watchKeys.entries(),
  watchKeys.timeline(),
  friendKeys.activityAny(),
  friendKeys.entriesAny(),
  recommendationKeys.feed(),
];

export async function resetCatalogueText(queryClient: QueryClient): Promise<void> {
  await Promise.all(catalogueTextKeys.map((queryKey) => queryClient.resetQueries({ queryKey })));
}

export function catalogueTextResetter(
  queryClient: QueryClient,
  shownIn: Language,
): (language: Language) => Promise<void> {
  let current = shownIn;
  return async (language) => {
    if (language === current) return;
    current = language;
    await resetCatalogueText(queryClient);
  };
}

export function useResetCatalogueTextOnLanguageChange(language: Language): void {
  const queryClient = useQueryClient();
  const [resetOn] = useState(() => catalogueTextResetter(queryClient, language));

  useEffect(() => {
    void resetOn(language);
  }, [language, resetOn]);
}
