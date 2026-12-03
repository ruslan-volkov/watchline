import { Alert } from 'react-native';

import type { ChooseProfile, ProfileChoice } from '@/features/nas/useDownloads';
import { entryErrorMessage } from '@/features/watch/entryError';

export interface AskButton<T> {
  text: string;
  value: T;
  style?: 'default' | 'cancel' | 'destructive';
}

/**
 * Shows an alert and resolves with the value of the button pressed. With `dismissed`,
 * the alert can also be dismissed (Android), resolving with that value.
 */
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

/** A Mark of the Next Episode, from Home or the Watchlist, did not land. */
export function alertMarkFailed(error: unknown) {
  Alert.alert('Épisode non marqué', entryErrorMessage(error));
}

/** The Quality Profile for one Download Request, among the NAS's; the default is marked. */
export const askQualityProfile: ChooseProfile = ({ profiles, defaultId }) =>
  askAlert<ProfileChoice>(
    'Profil de qualité',
    'Pour ce téléchargement uniquement.',
    [
      ...profiles.map(
        (p): AskButton<ProfileChoice> =>
          p.id === defaultId
            ? { text: `${p.name} (défaut)`, value: { kind: 'default' } }
            : { text: p.name, value: { kind: 'profile', id: p.id } },
      ),
      { text: 'Annuler', style: 'cancel', value: { kind: 'cancel' } },
    ],
    { value: { kind: 'cancel' } },
  );
