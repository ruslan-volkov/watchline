import { Alert } from 'react-native';

import { entryErrorMessage } from '@/lib/i18n';
import type { ChooseProfile, ProfileChoice } from '@watchline/client';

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

/** A Track did not land: one alert naming the title, with the reason. Search's Track and its
 *  Undo after Untrack both report through it; the global alert stays quiet (useTrack). */
export function alertTrackFailed(title: string, error: unknown) {
  Alert.alert(`« ${title} » non ajouté`, entryErrorMessage(error));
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
