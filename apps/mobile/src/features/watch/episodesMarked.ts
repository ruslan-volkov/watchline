import type { ToastState } from '@/components/Toast';
import { alertEpisodesNotSaved } from '@/lib/alerts';
import { i18n } from '@/lib/i18n';
import type { MarkResult } from '@watchline/client';

export const episodesMarkedToast = (marked: MarkResult): ToastState => ({
  code: 'episodes-marked',
  message: i18n.t('media.episodesMarked', { count: marked.episodes.length }),
  onUndo: () => void marked.undo().catch(alertEpisodesNotSaved),
});
