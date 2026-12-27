import { Alert } from 'react-native';

import { entryErrorMessage, i18n } from '@/lib/i18n';
import { AddedButNotMarked, type ChooseProfile, type ProfileChoice } from '@watchline/client';

export interface AskButton<T> {
  text: string;
  value: T;
  style?: 'default' | 'cancel' | 'destructive';
}

export function askAlert<T>(
  title: string,
  message: string,
  buttons: AskButton<T>[],
  dismissed?: { value: T },
): Promise<T> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      buttons.map(({ text, style, value }) => ({ text, style, onPress: () => resolve(value) })),
      dismissed ? { cancelable: true, onDismiss: () => resolve(dismissed.value) } : undefined,
    );
  });
}

export function alertChangeFailed() {
  Alert.alert(i18n.t('alerts.changeFailed.title'), i18n.t('alerts.changeFailed.body'));
}

export function alertLanguageNotSaved() {
  Alert.alert(i18n.t('alerts.languageNotSaved.title'), i18n.t('alerts.languageNotSaved.body'));
}

export function alertMarkFailed(error: unknown) {
  Alert.alert(i18n.t('alerts.markFailed'), entryErrorMessage(error));
}

export function alertEpisodesNotSaved(error: unknown) {
  Alert.alert(i18n.t('media.episodesNotSaved'), entryErrorMessage(error));
}

export function alertStatusNotSaved(error: unknown) {
  Alert.alert(i18n.t('alerts.statusNotSaved'), entryErrorMessage(error));
}

export function alertTrackFailed(title: string, error: unknown) {
  Alert.alert(i18n.t('alerts.trackFailed', { title }), entryErrorMessage(error));
}

export function alertAddToWatchlistFailed(title: string, error: unknown) {
  if (error instanceof AddedButNotMarked) {
    Alert.alert(
      i18n.t('alerts.addedButNotMarked.title', { title }),
      i18n.t('alerts.addedButNotMarked.body'),
    );
    return;
  }
  alertTrackFailed(title, error);
}

export const askQualityProfile: ChooseProfile = ({ profiles, defaultId }) =>
  askAlert<ProfileChoice>(
    i18n.t('alerts.qualityProfile.title'),
    i18n.t('alerts.qualityProfile.body'),
    [
      ...profiles.map(
        (p): AskButton<ProfileChoice> =>
          p.id === defaultId
            ? {
                text: i18n.t('alerts.qualityProfile.default', { name: p.name }),
                value: { kind: 'default' },
              }
            : { text: p.name, value: { kind: 'profile', id: p.id } },
      ),
      { text: i18n.t('common.cancel'), style: 'cancel', value: { kind: 'cancel' } },
    ],
    { value: { kind: 'cancel' } },
  );
