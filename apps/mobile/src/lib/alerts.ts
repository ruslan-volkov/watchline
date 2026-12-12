import { Alert } from 'react-native';

import { entryErrorMessage } from '@/lib/i18n';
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

export function alertMarkFailed(error: unknown) {
  Alert.alert('Épisode non marqué', entryErrorMessage(error));
}

export function alertStatusNotSaved(error: unknown) {
  Alert.alert('Statut non enregistré', entryErrorMessage(error));
}

export function alertTrackFailed(title: string, error: unknown) {
  Alert.alert(`« ${title} » non ajouté`, entryErrorMessage(error));
}

export function alertAddToWatchlistFailed(title: string, error: unknown) {
  if (error instanceof AddedButNotMarked) {
    Alert.alert(`« ${title} » ajouté à ta liste`, 'Ton ami n’a pas pu en être prévenu.');
    return;
  }
  alertTrackFailed(title, error);
}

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
