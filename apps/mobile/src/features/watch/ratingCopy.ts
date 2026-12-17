import { i18n } from '@/lib/i18n';

export const averageRatingText = (average: number | null): string =>
  average === null ? i18n.t('library.noAverage') : i18n.t('library.average', { value: average });
