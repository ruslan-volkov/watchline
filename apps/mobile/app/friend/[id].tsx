import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { PosterPlaceholder } from '@/components/PosterPlaceholder';
import { RatingStars } from '@/components/RatingStars';
import { SectionHeader } from '@/components/SectionHeader';
import { SlideSheet } from '@/components/SlideSheet';
import { useTheme } from '@/contexts/ThemeContext';
import { emptyActivityCopy } from '@/features/friends/activityCopy';
import { confirmBlock } from '@/features/friends/confirmBlock';
import { ReportSheet } from '@/features/friends/ReportSheet';
import { track } from '@/lib/analytics';
import type { MediaType } from '@watchline/domain';
import {
  useBlockedUsers,
  useFriendEntries,
  useFriendMutations,
  useFriends,
} from '@watchline/client';

export default function FriendProfile() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const friendId = params.id;

  const { links, isLoading: linkLoading } = useFriends();
  const link = links.get(friendId);
  const profile = link?.profile ?? null;
  const name = profile?.username ?? params.name ?? t('friend.fallbackName');

  const { block } = useFriendMutations();
  const { data: blocked } = useBlockedUsers();
  const alreadyBlocked = (blocked ?? []).some((person) => person.id === friendId);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const { data: entries, isLoading: entriesLoading } = useFriendEntries(friendId);
  const isLoading = entriesLoading || linkLoading;

  const watching = useMemo(() => (entries ?? []).filter((e) => e.status === 'watching'), [entries]);
  const completed = useMemo(
    () =>
      (entries ?? [])
        .filter((e) => e.status === 'completed')
        .sort((a, b) => Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at)),
    [entries],
  );

  const openMedia = (tmdbId: number, type: MediaType) => {
    track('media_opened', { media_type: type, tmdb_id: tmdbId, source: 'friend' });
    router.push({ pathname: '/media/[id]', params: { id: String(tmdbId), type } });
  };

  const askBlock = () => {
    setMenuOpen(false);
    void confirmBlock(
      name,
      { isFriend: link?.relation === 'friend' },
      () => block.mutateAsync(friendId),
      () => {
        setReportOpen(false);
        router.back();
      },
    );
  };

  const openReport = () => {
    setMenuOpen(false);
    setReportOpen(true);
  };

  const cols = 3;
  const gap = 12;
  const posterW = (Dimensions.get('window').width - 20 * 2 - gap * (cols - 1)) / cols;
  const empty = !isLoading && (entries?.length ?? 0) === 0;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
          {name}
        </Text>
        <Pressable
          onPress={() => setMenuOpen(true)}
          hitSlop={10}
          testID="friend-more"
          accessibilityRole="button"
          accessibilityLabel={t('friend.more')}
        >
          <Ionicons name="ellipsis-horizontal" size={24} color={colors.textPrimary} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accentInk} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Avatar name={name} avatarUrl={profile?.avatar_url} seed={friendId} size={72} />
            <Text style={[styles.name, { color: colors.textPrimary }]}>{name}</Text>
          </View>

          {empty ? (
            <EmptyState {...emptyActivityCopy(link, name)} />
          ) : (
            <>
              {watching.length > 0 ? (
                <>
                  <SectionHeader>{t('friend.watching')}</SectionHeader>
                  {watching.map((e) => (
                    <ListRow
                      key={e.id}
                      seed={`${e.media.tmdb_id}`}
                      title={e.media.title}
                      posterPath={e.media.poster_path}
                      subtitle={t(`mediaType.${e.media.media_type}`)}
                      onPress={() => openMedia(e.media.tmdb_id, e.media.media_type)}
                    />
                  ))}
                </>
              ) : null}

              {completed.length > 0 ? (
                <>
                  <SectionHeader>
                    {t('lists.section', { title: t('friend.completed'), total: completed.length })}
                  </SectionHeader>
                  <View style={styles.grid}>
                    {completed.map((e) => (
                      <Pressable
                        key={e.id}
                        style={{ width: posterW }}
                        onPress={() => openMedia(e.media.tmdb_id, e.media.media_type)}
                        accessibilityRole="button"
                      >
                        <PosterPlaceholder
                          seed={`${e.media.tmdb_id}`}
                          title={e.media.title}
                          posterPath={e.media.poster_path}
                          width={posterW}
                        />
                        <Text
                          numberOfLines={1}
                          style={[styles.posterTitle, { color: colors.textPrimary }]}
                        >
                          {e.media.title}
                        </Text>
                        {e.rating ? <RatingStars value={e.rating} size={12} /> : null}
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : null}
            </>
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}

      <SlideSheet onClose={() => setMenuOpen(false)}>
        {menuOpen ? (
          <View>
            <Pressable
              onPress={openReport}
              testID="friend-report"
              style={[styles.menuRow, { borderColor: colors.border }]}
              accessibilityRole="button"
            >
              <Ionicons name="flag-outline" size={20} color={colors.textPrimary} />
              <Text style={[styles.menuText, { color: colors.textPrimary }]}>
                {t('report.action')}
              </Text>
            </Pressable>
            <Pressable
              onPress={askBlock}
              testID="friend-block"
              style={[styles.menuRow, { borderColor: colors.border }]}
              accessibilityRole="button"
            >
              <Ionicons name="ban-outline" size={20} color={colors.danger} />
              <Text style={[styles.menuText, { color: colors.danger }]}>{t('friend.block')}</Text>
            </Pressable>
          </View>
        ) : null}
      </SlideSheet>

      {reportOpen ? (
        <ReportSheet
          reportedId={friendId}
          name={name}
          canBlock={!alreadyBlocked}
          onBlock={askBlock}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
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
  title: { fontSize: 18, fontWeight: '700', flex: 1, textAlign: 'center' },
  content: { paddingHorizontal: 20 },
  header: { alignItems: 'center', marginTop: 8, marginBottom: 8 },
  name: { fontSize: 20, fontWeight: '700', marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  menuText: { fontSize: 16, fontWeight: '600' },
  posterTitle: { fontSize: 13, fontWeight: '600', marginTop: 6, marginBottom: 2 },
});
