import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { useTheme } from '@/contexts/ThemeContext';
import {
  type ArrConfig,
  type ArrService,
  fetchQualityProfiles,
  fetchRootFolders,
  type QualityProfile,
  type RootFolder,
  testConnection,
} from '@watchline/client';
import { describeArrError, serviceLabels } from './arrCopy';
import { normalizeUrl } from './config';
import { useNasConfig } from './NasConfigContext';

const defaultPorts: Record<ArrService, number> = { radarr: 7878, sonarr: 8989 };

type Status =
  | { kind: 'idle' }
  | { kind: 'needsKey' }
  | { kind: 'testing' }
  | { kind: 'ok'; version: string }
  | { kind: 'error'; message: string };

function Chips<T>({
  items,
  isActive,
  label,
  onPick,
}: {
  items: T[];
  isActive: (item: T) => boolean;
  label: (item: T) => string;
  onPick: (item: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {items.map((item) => {
        const active = isActive(item);
        return (
          <Pressable
            key={label(item)}
            onPress={() => onPick(item)}
            style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceAlt }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.chipText,
                { color: active ? colors.accentText : colors.textSecondary },
              ]}
            >
              {label(item)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

async function connect(service: ArrService, target: { url: string; apiKey: string }) {
  const version = await testConnection(service, target);
  const [profileList, folderList] = await Promise.all([
    fetchQualityProfiles(target),
    fetchRootFolders(target),
  ]);
  return { version, profileList, folderList };
}

export function ArrServiceForm(props: {
  service: ArrService;
  confirmClear: (service: ArrService) => Promise<boolean>;
}) {
  const { loaded } = useNasConfig();
  // Keyed by the stored config's arrival, not by the config itself: mounting once it is
  // read fills the fields and reconnects, and later saves and picks keep the draft.
  return <ServiceFields key={loaded ? 'stored' : 'loading'} {...props} />;
}

function ServiceFields({
  service,
  confirmClear,
}: {
  service: ArrService;
  confirmClear: (service: ArrService) => Promise<boolean>;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { settings, config, loaded, save, clear } = useNasConfig();
  const synced = settings[service];
  const saved = config[service];
  const label = serviceLabels[service];

  const [storedAtMount] = useState(() => (loaded ? saved : undefined));
  const [url, setUrl] = useState(() => (loaded ? synced?.url : undefined) ?? '');
  const [apiKey, setApiKey] = useState(storedAtMount?.apiKey ?? '');
  const [status, setStatus] = useState<Status>(() =>
    storedAtMount
      ? { kind: 'testing' }
      : loaded && synced
        ? { kind: 'needsKey' }
        : { kind: 'idle' },
  );
  const [profiles, setProfiles] = useState<QualityProfile[]>([]);
  const [folders, setFolders] = useState<RootFolder[]>([]);

  // Reopening the screen with a saved config: re-read the NAS's lists, so the
  // pickers are there and a NAS that went away is noticed. Once per mount, since
  // `storedAtMount` is fixed and `service` is the parent's key; later edits go through onSave.
  useEffect(() => {
    if (!storedAtMount) return;
    connect(service, storedAtMount)
      .then(({ version, profileList, folderList }) => {
        setProfiles(profileList);
        setFolders(folderList);
        setStatus({ kind: 'ok', version });
      })
      .catch((e) => setStatus({ kind: 'error', message: describeArrError(e, service) }));
  }, [storedAtMount, service]);

  const onSave = async () => {
    Keyboard.dismiss();
    const normalized = normalizeUrl(url);
    if (!normalized) {
      setStatus({
        kind: 'error',
        message: t('nasForm.invalidUrl', { port: defaultPorts[service] }),
      });
      return;
    }
    const key = apiKey.trim();
    setStatus({ kind: 'testing' });
    try {
      const { version, profileList, folderList } = await connect(service, {
        url: normalized,
        apiKey: key,
      });
      const profileId = profileList.some((p) => p.id === synced?.qualityProfileId)
        ? (synced?.qualityProfileId ?? null)
        : (profileList[0]?.id ?? null);
      const rootPath = folderList.some((f) => f.path === synced?.rootFolderPath)
        ? (synced?.rootFolderPath ?? null)
        : (folderList[0]?.path ?? null);
      await save(service, {
        url: normalized,
        apiKey: key,
        qualityProfileId: profileId,
        rootFolderPath: rootPath,
      });
      setUrl(normalized);
      setProfiles(profileList);
      setFolders(folderList);
      setStatus({ kind: 'ok', version });
    } catch (e) {
      setStatus({ kind: 'error', message: describeArrError(e, service) });
    }
  };

  const pick = (patch: Partial<ArrConfig>) => {
    if (saved) void save(service, { ...saved, ...patch });
  };

  const onClear = async () => {
    if (!(await confirmClear(service))) return;
    await clear(service);
    setUrl('');
    setApiKey('');
    setProfiles([]);
    setFolders([]);
    setStatus({ kind: 'idle' });
  };

  const testing = status.kind === 'testing';

  return (
    <View>
      <TextField
        label={t('nasForm.url')}
        testID={`nas-${service}-url`}
        value={url}
        onChangeText={setUrl}
        placeholder={`192.168.1.20:${defaultPorts[service]}`}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <TextField
        label={t('nasForm.apiKey')}
        testID={`nas-${service}-key`}
        value={apiKey}
        onChangeText={setApiKey}
        placeholder={t('nasForm.apiKeyPlaceholder')}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />

      {status.kind === 'ok' ? (
        <Text
          testID={`nas-${service}-status-connected`}
          style={[styles.status, { color: colors.success }]}
        >
          {t('nasForm.connected', { service: label, version: status.version })}
        </Text>
      ) : status.kind === 'needsKey' ? (
        <Text
          testID={`nas-${service}-status-needs-key`}
          style={[styles.status, { color: colors.textSecondary }]}
        >
          {t('nasForm.needsKey')}
        </Text>
      ) : status.kind === 'error' ? (
        <Text
          testID={`nas-${service}-status-error`}
          style={[styles.status, { color: colors.danger }]}
        >
          {status.message}
        </Text>
      ) : null}

      {profiles.length > 0 ? (
        <>
          <Text style={[styles.pickerLabel, { color: colors.textSecondary }]}>
            {t('nasForm.qualityProfile')}
          </Text>
          <Chips
            items={profiles}
            isActive={(p) => p.id === saved?.qualityProfileId}
            label={(p) => p.name}
            onPick={(p) => pick({ qualityProfileId: p.id })}
          />
        </>
      ) : null}
      {folders.length > 0 ? (
        <>
          <Text style={[styles.pickerLabel, { color: colors.textSecondary }]}>
            {t('nasForm.folder')}
          </Text>
          <Chips
            items={folders}
            isActive={(f) => f.path === saved?.rootFolderPath}
            label={(f) => f.path}
            onPick={(f) => pick({ rootFolderPath: f.path })}
          />
        </>
      ) : null}

      <Button
        label={t('nasForm.save')}
        testID={`nas-${service}-save`}
        onPress={onSave}
        loading={testing}
        disabled={!url.trim() || !apiKey.trim()}
        style={{ marginTop: 8 }}
      />
      {synced ? (
        <Button
          label={t('nasForm.clear', { service: label })}
          variant="secondary"
          onPress={() => void onClear()}
          style={{ marginTop: 10 }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  status: { fontSize: 13, fontWeight: '600', marginBottom: 14, marginLeft: 4, lineHeight: 18 },
  pickerLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8, marginLeft: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '600' },
});
