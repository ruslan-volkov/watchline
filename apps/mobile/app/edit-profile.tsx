import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { TextField, type TextFieldHandle } from '@/components/TextField';
import { useTheme } from '@/contexts/ThemeContext';
import { pickAndUploadAvatar } from '@/features/profile/avatar';
import { useUsernameField } from '@/features/profile/useUsernameField';
import { useAuth, useClient } from '@watchline/client';
import { isLongEnoughUsername, MAX_USERNAME_LENGTH } from '@watchline/domain';

export default function EditProfile() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { profile, session, updateProfile } = useAuth();
  const client = useClient();
  const router = useRouter();

  const usernameField = useUsernameField(profile?.username ?? '');
  const { username } = usernameField;
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const usernameInput = useRef<TextFieldHandle>(null);

  const changePhoto = async () => {
    if (!session) return;
    setUploading(true);
    try {
      const res = await pickAndUploadAvatar(client, session.user.id);
      if (res.status === 'denied') {
        Alert.alert(t('editProfile.photosDenied.title'), t('editProfile.photosDenied.body'));
      } else if (res.status === 'uploaded' && res.avatarUrl) {
        setAvatarUrl(res.avatarUrl);
        await updateProfile({ avatar_url: res.avatarUrl });
      }
    } catch (_e) {
      Alert.alert(t('editProfile.uploadFailed.title'), t('editProfile.uploadFailed.body'));
    } finally {
      setUploading(false);
    }
  };

  const dirty = username !== (profile?.username ?? '');
  const valid = isLongEnoughUsername(username);

  const save = async () => {
    if (!valid || !dirty) {
      router.back();
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ username });
      router.back();
    } catch (e) {
      usernameField.refuse(e);
      usernameInput.current?.focus();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{t('editProfile.title')}</Text>
        <View style={{ width: 26 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.content}>
          <View style={styles.avatar}>
            <Pressable onPress={changePhoto} disabled={uploading} accessibilityRole="button">
              <Avatar
                name={username || profile?.username}
                avatarUrl={avatarUrl}
                seed={profile?.id}
                size={84}
              />
              <View
                style={[styles.camera, { backgroundColor: colors.accent, borderColor: colors.bg }]}
              >
                {uploading ? (
                  <ActivityIndicator size="small" color={colors.accentText} />
                ) : (
                  <Ionicons name="camera" size={16} color={colors.accentText} />
                )}
              </View>
            </Pressable>
            <Text style={[styles.changePhoto, { color: colors.accentInk }]}>
              {t('editProfile.changePhoto')}
            </Text>
          </View>

          <TextField
            ref={usernameInput}
            label={t('usernameField.label')}
            value={usernameField.typed}
            onChangeText={usernameField.onChangeText}
            error={usernameField.error}
            autoCapitalize="none"
            placeholder={t('usernameField.placeholder')}
            maxLength={MAX_USERNAME_LENGTH}
            returnKeyType="done"
            onSubmitEditing={save}
          />

          <Button
            label={t('editProfile.save')}
            onPress={save}
            loading={saving}
            disabled={!valid || !dirty}
            style={{ marginTop: 8 }}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 44,
  },
  title: { fontSize: 18, fontWeight: '700' },
  content: { paddingHorizontal: 24, paddingTop: 16 },
  avatar: { alignItems: 'center', marginBottom: 24 },
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhoto: { fontSize: 14, fontWeight: '600', marginTop: 10 },
});
