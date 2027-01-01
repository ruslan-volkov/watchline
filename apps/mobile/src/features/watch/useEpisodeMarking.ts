import { useTranslation } from 'react-i18next';
import { Alert, type HostInstance } from 'react-native';

import { useSeasonConfetti } from '@/components/Confetti';
import type { ToastState } from '@/components/Toast';
import { episodesMarkedToast } from '@/features/watch/episodesMarked';
import { alertEpisodesNotSaved } from '@/lib/alerts';
import { successHaptic, tapHaptic } from '@/lib/haptics';
import type { EntryChange, MarkFlow, MarkResult } from '@watchline/client';
import type { CopyEpisode } from '@watchline/domain';

export interface EpisodeMarkingEvents {
  offer(change: EntryChange): void;
  showToast(toast: ToastState): void;
}

export type EpisodeMarking = ReturnType<typeof useEpisodeMarking>;

export function useEpisodeMarking(marking: MarkFlow, { offer, showToast }: EpisodeMarkingEvents) {
  const { t } = useTranslation();
  const seasonConfetti = useSeasonConfetti();

  const saveMarks = async (save: Promise<EntryChange>) => {
    try {
      offer(await save);
    } catch (e) {
      alertEpisodesNotSaved(e);
    }
  };

  const saveCascade = async (save: Promise<MarkResult>) => {
    try {
      const marked = await save;
      offer(marked.change);
      showToast(episodesMarkedToast(marked));
    } catch (e) {
      alertEpisodesNotSaved(e);
    }
  };

  const toggleEpisode = async (ref: CopyEpisode, check: HostInstance | null) => {
    const tap = marking.tap(ref);
    if (tap.kind === 'unaired') return;
    if (tap.kind === 'unmark') {
      await saveMarks(marking.unmark(ref));
      return;
    }
    const markOne = async () => {
      tapHaptic();
      seasonConfetti(check, marking.completesSeason(ref));
      await saveMarks(marking.mark(ref).then((marked) => marked.change));
    };
    if (tap.kind === 'mark') {
      await markOne();
      return;
    }
    const markWithEarlier = async () => {
      tapHaptic();
      seasonConfetti(check, marking.completesSeason(ref, { withEarlier: true }));
      await saveCascade(marking.mark(ref, { withEarlier: true }));
    };
    Alert.alert(
      t('media.earlierTitle'),
      t('media.earlierBody', {
        count: tap.earlier,
        season: ref.seasonNumber,
        episode: ref.episodeNumber,
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('media.onlyThis'), onPress: () => void markOne() },
        { text: t('media.withEarlier'), onPress: () => void markWithEarlier() },
      ],
    );
  };

  const toggleSeason = async (
    seasonNumber: number,
    allMarked: boolean,
    check: HostInstance | null,
  ) => {
    if (allMarked) {
      await saveMarks(marking.unmarkSeason(seasonNumber));
      return;
    }
    const celebrate = () => {
      successHaptic();
      seasonConfetti(check, marking.seasonCompletes(seasonNumber));
    };
    const markSeason = async () => {
      celebrate();
      await saveMarks(marking.markSeason(seasonNumber));
    };
    const earlier = marking.earlierThanSeason(seasonNumber);
    if (earlier === 0) {
      await markSeason();
      return;
    }
    const markWithEarlier = async () => {
      celebrate();
      await saveCascade(marking.markSeasonWithEarlier(seasonNumber));
    };
    Alert.alert(
      t('media.earlierTitle'),
      t('media.earlierSeasonBody', { count: earlier, season: seasonNumber }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('media.onlyThisSeason'), onPress: () => void markSeason() },
        { text: t('media.seasonWithEarlier'), onPress: () => void markWithEarlier() },
      ],
    );
  };

  return { toggleEpisode, toggleSeason };
}
