import type { MediaType } from '@watchline/domain';

import { i18n } from '@/lib/i18n';

const runtimeText = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return i18n.t('mediaHero.runtimeMinutes', { minutes: rest });
  return rest
    ? i18n.t('mediaHero.runtime', { hours, minutes: rest })
    : i18n.t('mediaHero.runtimeHours', { hours });
};

export function mediaMetaText({
  mediaType,
  releaseDate,
  runtimeMinutes,
  seasonCount,
}: {
  mediaType: MediaType;
  releaseDate: string | null | undefined;
  runtimeMinutes: number | null | undefined;
  seasonCount: number;
}): string {
  const parts = [i18n.t(`mediaType.${mediaType}`)];
  if (releaseDate) parts.push(releaseDate.slice(0, 4));
  if (mediaType === 'movie' && runtimeMinutes) parts.push(runtimeText(runtimeMinutes));
  if (mediaType === 'tv' && seasonCount > 0) {
    parts.push(i18n.t('mediaHero.seasons', { count: seasonCount }));
  }
  return parts.join(' · ');
}
