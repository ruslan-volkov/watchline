import { Alert, Text, TextInput } from 'react-native';

type Props = { count: number; open: boolean; t: (key: string) => string };

export function Clean({ count, open, t }: Props) {
  const remove = () =>
    Alert.alert(t('media.remove.title'), t('media.remove.body'), [
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  const toast = { code: 'paused', message: t('toast.paused') };
  return (
    <Text
      testID="media-screen"
      title={t('media.title')}
      accessibilityLabel={open ? t('a') : t('b')}
    >
      <TextInput testID="search-input" placeholder={t('search.placeholder')} onFocus={remove} />
      <Text>·</Text>
      <Text>{open ? '▾' : '▸'}</Text>
      <Text>{`« ${count} »`}</Text>
      <Text testID={`toast-message-${toast.code}`}>{toast.message}</Text>
    </Text>
  );
}
