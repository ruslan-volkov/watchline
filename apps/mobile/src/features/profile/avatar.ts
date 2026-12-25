import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';

import type { Client } from '@watchline/client';

export interface AvatarPickResult {
  status: 'uploaded' | 'cancelled' | 'denied';
  avatarUrl?: string;
}

export async function pickAndUploadAvatar(
  client: Client,
  userId: string,
): Promise<AvatarPickResult> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { status: 'denied' };

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.6,
    base64: true,
  });
  if (result.canceled) return { status: 'cancelled' };
  const asset = result.assets[0];
  const base64 = asset?.base64;
  if (!base64) return { status: 'cancelled' };

  const contentType = asset.mimeType ?? 'image/jpeg';
  const path = `${userId}/avatar.jpg`;

  const { error } = await client.storage
    .from('avatars')
    .upload(path, decode(base64), { contentType, upsert: true });
  if (error) throw error;

  const { data } = client.storage.from('avatars').getPublicUrl(path);
  // biome-ignore lint/plugin/no-clock-read: only makes the address new, so the old picture isn't shown from a cache
  return { status: 'uploaded', avatarUrl: `${data.publicUrl}?t=${Date.now()}` };
}
