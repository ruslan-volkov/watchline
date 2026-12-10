import { Alert } from 'react-native';

import { entryErrorMessage } from '@/lib/i18n';
import { AddedButNotMarked, type ChooseProfile, type ProfileChoice } from '@watchline/client';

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

/** A Status change by hand did not land: Home's Movie check, or a Status segment of the media detail screen. */
export function alertStatusNotSaved(error: unknown) {
  Alert.alert('Statut non enregistré', entryErrorMessage(error));
}

/** A Track did not land: one alert naming the title, with the reason. Search's Track and its
 *  Undo after Untrack both report through it; the global alert stays quiet (useTrack). */
export function alertTrackFailed(title: string, error: unknown) {
  Alert.alert(`« ${title} » non ajouté`, entryErrorMessage(error));
}

/** Add to Watchlist from a Recommendation did not fully land: one alert naming the title.
 *  A failed Track gives its reason. When only the mark failed, the Watch Entry stays, so the
 *  alert says the title was added and that the sender wasn't told. */
export function alertAddToWatchlistFailed(title: string, error: unknown) {
  if (error instanceof AddedButNotMarked) {
    Alert.alert(`« ${title} » ajouté à ta liste`, 'Ton ami n’a pas pu en être prévenu.');
    return;
  }
  alertTrackFailed(title, error);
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
