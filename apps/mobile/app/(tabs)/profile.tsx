import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Linking,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import type { Density } from '@watchline/tokens';

import { Button } from '@/components/Button';
import { PrivacyPolicyLink } from '@/components/PrivacyPolicyLink';
import { Screen } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { Toast, type ToastState } from '@/components/Toast';
import { useAnalyticsConsent } from '@/contexts/AnalyticsContext';
import { useDensity } from '@/contexts/DensityContext';
import { useTheme } from '@/contexts/ThemeContext';
import { FeedbackRow } from '@/features/feedback/FeedbackRow';
import { serviceLabels } from '@/features/nas/arrCopy';
import {
  SERVICES,
  useAuth,
  useFriends,
  useLanguage,
  useRecommendations,
  useWatchEntries,
} from '@watchline/client';
import { useNasConfig } from '@/features/nas/NasConfigContext';
import { usePushStatus } from '@/features/notifications/PushRegistrationContext';
import { AboutRow } from '@/features/profile/AboutRow';
import { DeleteAccountButton } from '@/features/profile/DeleteAccountButton';
import { saveSetting } from '@/features/profile/saveSetting';
import { LANGUAGES, type Language, SHARED_NAMESPACE } from '@watchline/i18n';
import type { Enums, PushRegistrationResult } from '@watchline/domain';
import { RECOMMENDATIONS_ROUTE } from '@/features/recommendations/route';
import { alertChangeFailed, alertLanguageNotSaved } from '@/lib/alerts';
import { track } from '@/lib/analytics';
import { useTabBarClearance } from '@/theme/layout';

type ThemePref = Enums<'theme_pref'>;

function Segmented<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: colors.surfaceAlt }]}>
      {options.map((o) => {
        const active = value === o.key;
        return (
          <Text
            key={o.key}
            onPress={() => onChange(o.key)}
            testID={testID && `${testID}-${o.key}-${active ? 'selected' : 'idle'}`}
            style={[
              styles.segmentItem,
              active && { backgroundColor: colors.surface },
              { color: active ? colors.textPrimary : colors.textSecondary },
            ]}
          >
            {o.label}
          </Text>
        );
      })}
    </View>
  );
}

function digestNotice(
  status: PushRegistrationResult | null,
): { hint: Exclude<PushRegistrationResult, 'registered'>; openSettings: boolean } | null {
  if (status === null || status === 'registered') return null;
  return { hint: status, openSettings: status === 'permission-denied' };
}

function Row({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.row, { borderColor: colors.border }]}>{children}</View>;
}

export default function Profile() {
  const { t, i18n } = useTranslation();
  const { colors, preference, setPreference } = useTheme();
  const { profile, session, updateProfile, signOut } = useAuth();
  const { density, setDensity } = useDensity();
  const language = useLanguage();
  const { enabled: analyticsEnabled, setEnabled: setAnalyticsEnabled } = useAnalyticsConsent();
  const router = useRouter();
  const { acceptedFriends, incoming } = useFriends();
  const { unseenCount } = useRecommendations();
  const { data: entries } = useWatchEntries();
  const pushStatus = usePushStatus();
  const pausedCount = (entries ?? []).filter((e) => e.paused).length;
  const { config: nasConfig } = useNasConfig();
  const configuredServices = SERVICES.filter((s) => nasConfig[s]);
  const notice = digestNotice(pushStatus);
  const tabBarClearance = useTabBarClearance();
  const scroll = useRef<ScrollViewInstance>(null);
  const shared = useTranslation(SHARED_NAMESPACE).t;
  const [toast, setToast] = useState<ToastState | null>(null);
  const closeToast = useCallback(() => setToast(null), []);
  const thankForFeedback = () => {
    const thanks = shared('feedback.thanks');
    setToast({ message: thanks, code: 'feedback-sent' });
    AccessibilityInfo.announceForAccessibility(thanks);
  };

  const changeSetting = (
    setting: string,
    value: string,
    save: () => Promise<void>,
    alertNotSaved?: () => void,
  ) => void saveSetting({ setting, value, save }, { track, alertNotSaved });

  const themeOptions: { key: ThemePref; label: string }[] = [
    { key: 'system', label: t('profile.display.system') },
    { key: 'light', label: t('profile.display.light') },
    { key: 'dark', label: t('profile.display.dark') },
  ];
  const languageOptions: { key: Language; label: string }[] = LANGUAGES.map((option) => ({
    key: option,
    label: t(`profile.display.languages.${option}`),
  }));
  const densityOptions: { key: Density; label: string }[] = [
    { key: 'comfortable', label: t('profile.display.comfortable') },
    { key: 'compact', label: t('profile.display.compact') },
  ];

  return (
    <Screen
      title={profile?.username ?? t('profile.title')}
      padded={false}
      headerRight={
        <Pressable
          onPress={() => router.push('/edit-profile')}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={{ color: colors.accentInk, fontSize: 15, fontWeight: '600' }}>
            {t('profile.edit')}
          </Text>
        </Pressable>
      }
    >
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: tabBarClearance }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SectionHeader>{t('profile.friends.section')}</SectionHeader>
        <Pressable
          onPress={() => router.push(RECOMMENDATIONS_ROUTE)}
          testID="profile-recommendations"
          style={[
            styles.soon,
            { backgroundColor: colors.surface, borderColor: colors.border, marginBottom: 10 },
          ]}
          accessibilityRole="button"
        >
          <Ionicons name="paper-plane-outline" size={22} color={colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.soonTitle, { color: colors.textPrimary }]}>
              {t('profile.friends.recommendations')}
            </Text>
            <Text style={[styles.soonText, { color: colors.textSecondary }]}>
              {t('profile.friends.recommendationsHint')}
            </Text>
          </View>
          {unseenCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.accent }]}>
              <Text style={[styles.badgeText, { color: colors.accentText }]}>{unseenCount}</Text>
            </View>
          ) : null}
          <Ionicons name="chevron-forward" size={20} color={colors.textMeta} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/friends')}
          testID="profile-friends"
          style={[styles.soon, { backgroundColor: colors.surface, borderColor: colors.border }]}
          accessibilityRole="button"
        >
          <Ionicons name="people-outline" size={22} color={colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.soonTitle, { color: colors.textPrimary }]}>
              {acceptedFriends.length > 0
                ? t('profile.friends.count', { count: acceptedFriends.length })
                : t('profile.friends.add')}
            </Text>
            <Text style={[styles.soonText, { color: colors.textSecondary }]}>
              {t('profile.friends.hint')}
            </Text>
          </View>
          {incoming.length > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.accent }]}>
              <Text style={[styles.badgeText, { color: colors.accentText }]}>
                {incoming.length}
              </Text>
            </View>
          ) : null}
          <Ionicons name="chevron-forward" size={20} color={colors.textMeta} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/blocked')}
          testID="profile-blocked"
          style={[
            styles.soon,
            { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 10 },
          ]}
          accessibilityRole="button"
        >
          <Ionicons name="ban-outline" size={22} color={colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.soonTitle, { color: colors.textPrimary }]}>
              {t('profile.friends.blocked')}
            </Text>
            <Text style={[styles.soonText, { color: colors.textSecondary }]}>
              {t('profile.friends.blockedHint')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMeta} />
        </Pressable>

        <SectionHeader>{t('profile.myList.section')}</SectionHeader>
        <Pressable
          onPress={() => router.push('/paused')}
          testID="profile-paused"
          style={[styles.soon, { backgroundColor: colors.surface, borderColor: colors.border }]}
          accessibilityRole="button"
        >
          <Ionicons name="pause-circle-outline" size={22} color={colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.soonTitle, { color: colors.textPrimary }]}>
              {pausedCount > 0
                ? t('profile.myList.pausedCount', { count: pausedCount })
                : t('profile.myList.paused')}
            </Text>
            <Text style={[styles.soonText, { color: colors.textSecondary }]}>
              {t('profile.myList.hint')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMeta} />
        </Pressable>

        <FeedbackRow session={session} onSent={thankForFeedback} />

        <SectionHeader>{t('profile.display.section')}</SectionHeader>
        <Row>
          <Text style={[styles.label, { color: colors.textPrimary }]}>
            {t('profile.display.theme')}
          </Text>
          <Segmented
            options={themeOptions}
            value={preference}
            onChange={(v) => changeSetting('theme', v, () => setPreference(v))}
          />
        </Row>
        <Row>
          <Text style={[styles.label, { color: colors.textPrimary }]}>
            {t('profile.display.density')}
          </Text>
          <Segmented
            options={densityOptions}
            value={density}
            onChange={(v) => changeSetting('density', v, () => setDensity(v))}
          />
        </Row>
        <Row>
          <Text
            style={[styles.label, { color: colors.textPrimary }]}
            testID={`profile-language-label-${i18n.language}`}
          >
            {t('profile.display.language')}
          </Text>
          <Segmented
            options={languageOptions}
            value={language}
            onChange={(v) =>
              changeSetting(
                'language',
                v,
                () => updateProfile({ language: v }),
                alertLanguageNotSaved,
              )
            }
            testID="profile-language"
          />
        </Row>

        <SectionHeader>{t('profile.notifications.section')}</SectionHeader>
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              {t('profile.notifications.digest')}
            </Text>
            {notice ? (
              <>
                <Text style={[styles.hint, { color: colors.danger }]}>
                  {t(`profile.notifications.${notice.hint}`)}
                </Text>
                {notice.openSettings ? (
                  <Text
                    onPress={() => void Linking.openSettings()}
                    style={[styles.hintAction, { color: colors.accentInk }]}
                    accessibilityRole="button"
                  >
                    {t('profile.notifications.openSettings')}
                  </Text>
                ) : null}
              </>
            ) : null}
          </View>
          <Switch
            value={profile?.digest_enabled ?? true}
            onValueChange={(v) =>
              changeSetting('digest', String(v), () => updateProfile({ digest_enabled: v }))
            }
            trackColor={{ true: notice ? colors.border : colors.accent }}
          />
        </Row>
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              {t('profile.notifications.friendRequests')}
            </Text>
            <Text style={[styles.hint, { color: colors.textMeta }]}>
              {t('profile.notifications.friendRequestsHint')}
            </Text>
          </View>
          <Switch
            value={profile?.friend_requests_enabled ?? true}
            onValueChange={(v) =>
              changeSetting('friend_requests', String(v), () =>
                updateProfile({ friend_requests_enabled: v }),
              )
            }
            trackColor={{ true: colors.accent }}
          />
        </Row>
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              {t('profile.notifications.recommendations')}
            </Text>
            <Text style={[styles.hint, { color: colors.textMeta }]}>
              {t('profile.notifications.recommendationsHint')}
            </Text>
          </View>
          <Switch
            value={profile?.recommendations_enabled ?? true}
            onValueChange={(v) =>
              changeSetting('recommendations', String(v), () =>
                updateProfile({ recommendations_enabled: v }),
              )
            }
            trackColor={{ true: colors.accent }}
          />
        </Row>
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              {t('profile.notifications.downloads')}
            </Text>
            <Text style={[styles.hint, { color: colors.textMeta }]}>
              {t('profile.notifications.downloadsHint')}
            </Text>
          </View>
          <Switch
            value={profile?.downloads_enabled ?? true}
            onValueChange={(v) =>
              changeSetting('downloads', String(v), () => updateProfile({ downloads_enabled: v }))
            }
            trackColor={{ true: colors.accent }}
          />
        </Row>
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              {t('profile.notifications.activityVisible')}
            </Text>
            <Text style={[styles.hint, { color: colors.textMeta }]}>
              {t('profile.notifications.activityVisibleHint')}
            </Text>
          </View>
          <Switch
            value={profile?.activity_visible ?? true}
            onValueChange={(v) =>
              changeSetting('activity_visible', String(v), () =>
                updateProfile({ activity_visible: v }),
              )
            }
            trackColor={{ true: colors.accent }}
          />
        </Row>

        <SectionHeader>{t('profile.nas.section')}</SectionHeader>
        <Pressable
          onPress={() => router.push('/nas')}
          testID="profile-nas"
          style={[styles.soon, { backgroundColor: colors.surface, borderColor: colors.border }]}
          accessibilityRole="button"
        >
          <Ionicons name="server-outline" size={22} color={colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.soonTitle, { color: colors.textPrimary }]}>
              {t('profile.nas.title')}
            </Text>
            <Text style={[styles.soonText, { color: colors.textSecondary }]}>
              {configuredServices.length > 0
                ? t('profile.nas.configured', {
                    services: configuredServices.map((s) => serviceLabels[s]).join(', '),
                  })
                : t('profile.nas.hint')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMeta} />
        </Pressable>

        <SectionHeader>{t('profile.privacy.section')}</SectionHeader>
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>
              {t('profile.privacy.analytics')}
            </Text>
            <Text style={[styles.hint, { color: colors.textMeta }]}>
              {t('profile.privacy.analyticsHint')}
            </Text>
          </View>
          <Switch
            value={analyticsEnabled}
            onValueChange={(v) => {
              // Order matters when turning it on: consent first, or the event
              // has nothing to go out through. Turning it off records nothing.
              setAnalyticsEnabled(v);
              if (v) track('setting_changed', { setting: 'analytics', value: 'on' });
            }}
            trackColor={{ true: colors.accent }}
          />
        </Row>
        <PrivacyPolicyLink />

        <SectionHeader>{t('profile.account.section')}</SectionHeader>
        <Row>
          <Text style={[styles.label, { color: colors.textSecondary }]}>{session?.user.email}</Text>
        </Row>
        <Button
          label={t('profile.account.signOut')}
          testID="profile-sign-out"
          variant="secondary"
          onPress={() => void signOut().catch(alertChangeFailed)}
          style={{ marginTop: 16 }}
        />
        <DeleteAccountButton />
        <AboutRow onOpened={() => scroll.current?.scrollToEnd()} />
      </ScrollView>
      <View style={[styles.toastArea, { bottom: tabBarClearance }]} pointerEvents="box-none">
        <Toast toast={toast} onDismiss={closeToast} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  toastArea: { position: 'absolute', left: 0, right: 0, top: 0 },
  soon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  soonTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  soonText: { fontSize: 13, lineHeight: 18 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { fontSize: 12, fontWeight: '800' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    paddingVertical: 16,
    gap: 12,
  },
  label: { fontSize: 16, fontWeight: '500' },
  hint: { fontSize: 12, marginTop: 2 },
  hintAction: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  segment: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segmentItem: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    fontSize: 13,
    fontWeight: '600',
    overflow: 'hidden',
    textAlign: 'center',
  },
});
