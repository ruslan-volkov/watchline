import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { useTheme } from '@/contexts/ThemeContext';
import { useBlockedUsers, useFriendMutations } from '@watchline/client';

export default function Blocked() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { data: blocked, isLoading } = useBlockedUsers();
  const { unblock } = useFriendMutations();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          testID="blocked-back"
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{t('blocked.title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accentInk} />
        </View>
      ) : (blocked ?? []).length === 0 ? (
        <EmptyState
          icon="ban-outline"
          title={t('blocked.emptyTitle')}
          message={t('blocked.emptyBody')}
        />
      ) : (
        <FlatList
          data={blocked}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Avatar name={item.username} avatarUrl={item.avatar_url} seed={item.id} />
              <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
                {item.username ?? t('friends.unknownUser')}
              </Text>
              <Pressable
                onPress={() => unblock.mutate(item.id)}
                style={[styles.unblock, { borderColor: colors.border }]}
                testID={`blocked-unblock-${item.id}`}
                accessibilityRole="button"
              >
                <Text style={[styles.unblockText, { color: colors.textPrimary }]}>
                  {t('blocked.unblock')}
                </Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 44,
  },
  title: { fontSize: 18, fontWeight: '700' },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
  unblock: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  unblockText: { fontSize: 13, fontWeight: '700' },
});
