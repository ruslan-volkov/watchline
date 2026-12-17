import { Alert, Text, TextInput } from 'react-native';

type Props = { count: number; list: boolean; none: boolean; onClose: () => void };

export function CopyUnderTest({ count, list, none, onClose }: Props) {
  const remove = () =>
    Alert.alert('Supprimer ce film ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive' },
    ]);
  const toast = { code: 'paused', message: 'Mis en pause', hint: 'Réessaie plus tard' };
  const view = { 'aria-label': list ? 'Vue liste' : 'Vue calendrier' };
  return (
    <Text title="Valider" accessibilityLabel={count ? 'Fermer' : undefined} onPress={onClose}>
      <TextInput placeholder={`Rechercher dans ${count} films`} onFocus={remove} />
      <Text>Bonjour</Text>
      <Text>{'Salut'}</Text>
      <Text>{list ? 'Oui' : 'Non'}</Text>
      <Text>{none && 'Aucun'}</Text>
      <Text testID={toast.code}>{view['aria-label']}</Text>
      {/* biome-ignore lint/plugin/no-hard-coded-text: the brand is the same in every Language */}
      <Text>Watchline</Text>
      <Text>Watchline</Text>
    </Text>
  );
}
