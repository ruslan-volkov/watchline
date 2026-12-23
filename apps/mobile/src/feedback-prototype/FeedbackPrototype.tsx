// PROTOTYPE for issue #407, throwaway. Three variants, switched from the purple bar: A a sheet from
// a Profile row, B a pushed two-step screen from the same row, C an icon in every tab header that
// opens a composer with the keyboard up.
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@watchline/client';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { controlEdge } from '@/components/controlEdge';
import { SectionHeader } from '@/components/SectionHeader';
import { Toast } from '@/components/Toast';
import { useTheme } from '@/contexts/ThemeContext';
import {
  closeFeedback,
  copyIn,
  type Draft,
  type Kind,
  MAX,
  openFeedback,
  setProto,
  useDraft,
  useProto,
  VARIANTS,
} from './shared';

const KINDS: Kind[] = ['problem', 'idea'];
const useCopy = () => copyIn(useTranslation().i18n.language);
const useAccountEmail = () => useAuth().session?.user.email ?? 'camille@exemple.com';

export function FeedbackProfileRow() {
  const copy = useCopy();
  const { colors } = useTheme();
  const { variant } = useProto();
  const router = useRouter();
  if (!__DEV__ || variant === 'C') return null;
  return (
    <>
      <SectionHeader>Watchline</SectionHeader>
      <Pressable
        accessibilityRole="button"
        onPress={() => (variant === 'B' ? router.push('/feedback-prototype') : openFeedback())}
        style={[s.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.textSecondary} />
        <View style={s.flex}>
          <Text style={[s.rowTitle, { color: colors.textPrimary }]}>{copy.wayIn}</Text>
          <Text style={[s.small, { color: colors.textSecondary }]}>{copy.wayInHint}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMeta} />
      </Pressable>
    </>
  );
}

export function FeedbackHeaderIcon() {
  const copy = useCopy();
  const { colors } = useTheme();
  const { variant } = useProto();
  if (!__DEV__ || variant !== 'C') return null;
  return (
    <Pressable
      onPress={openFeedback}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={copy.wayIn}
      style={{ marginLeft: 'auto', marginRight: 14 }}
    >
      <Ionicons name="chatbubble-ellipses-outline" size={24} color={colors.textSecondary} />
    </Pressable>
  );
}

function Message({
  draft,
  height,
  autoFocus,
}: {
  draft: Draft;
  height: number;
  autoFocus?: boolean;
}) {
  const copy = useCopy();
  const { colors } = useTheme();
  return (
    <TextInput
      multiline
      autoFocus={autoFocus}
      maxLength={MAX}
      value={draft.message}
      onChangeText={draft.setMessage}
      accessibilityLabel={copy.message}
      placeholder={draft.kind ? copy[`${draft.kind}Placeholder`] : copy.placeholder}
      placeholderTextColor={colors.textMeta}
      style={[
        s.message,
        {
          minHeight: height,
          maxHeight: height * 1.6,
          backgroundColor: colors.surfaceAlt,
          color: colors.textPrimary,
        },
        controlEdge(colors),
      ]}
    />
  );
}

function Chips({ draft }: { draft: Draft }) {
  const copy = useCopy();
  const { colors } = useTheme();
  return (
    <View style={s.chips}>
      {KINDS.map((kind) => {
        const on = draft.kind === kind;
        return (
          <Pressable
            key={kind}
            onPress={() => draft.setKind(kind)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[
              s.chip,
              {
                backgroundColor: on ? colors.accent : colors.surface,
                borderColor: on ? colors.accent : colors.controlBorder,
              },
            ]}
          >
            <Text style={[s.strong, { color: on ? colors.accentText : colors.textPrimary }]}>
              {copy[kind]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Reply({ draft }: { draft: Draft }) {
  const copy = useCopy();
  const { colors } = useTheme();
  return (
    <View style={s.reply}>
      <View style={s.flex}>
        <Text style={[s.body, { color: colors.textPrimary }]}>{copy.replyUser}</Text>
        <Text style={[s.small, { color: colors.textMeta }]}>{draft.accountEmail}</Text>
      </View>
      <Switch
        value={draft.reply}
        onValueChange={draft.setReply}
        trackColor={{ true: colors.accent }}
        accessibilityLabel={copy.replyUser}
      />
    </View>
  );
}

function Context() {
  const copy = useCopy();
  const { colors } = useTheme();
  return <Text style={[s.small, { color: colors.textMeta }]}>{copy.context}</Text>;
}

function Problem({ draft }: { draft: Draft }) {
  const copy = useCopy();
  const { colors } = useTheme();
  if (!draft.problem) return null;
  return (
    <Text accessibilityRole="alert" style={[s.strong, { color: colors.danger, marginTop: 10 }]}>
      {copy[draft.problem]}
    </Text>
  );
}

function Sent({ draft }: { draft: Draft }) {
  const copy = useCopy();
  const { colors } = useTheme();
  return (
    <View style={s.sent}>
      <Ionicons name="checkmark-circle" size={48} color={colors.success} />
      <Text accessibilityRole="header" style={[s.title, { color: colors.textPrimary }]}>
        {copy.sentTitle}
      </Text>
      <Text style={[s.body, { color: colors.textSecondary, textAlign: 'center' }]}>
        {copy.sentBody} {draft.replyTo ? copy.sentReply.replace('{{email}}', draft.replyTo) : ''}
      </Text>
    </View>
  );
}

function SheetVariant() {
  const copy = useCopy();
  const { colors } = useTheme();
  const { open } = useProto();
  const draft = useDraft(useAccountEmail());
  const sent = draft.status === 'sent';
  const close = () => {
    closeFeedback();
    if (sent) draft.reset();
  };
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <Pressable
        accessible={false}
        onPress={close}
        style={[s.backdrop, { backgroundColor: colors.overlay }]}
      >
        <KeyboardAvoidingView behavior="padding">
          <Pressable
            accessible={false}
            onPress={(event) => event.stopPropagation()}
            style={[s.sheet, { backgroundColor: colors.surface }]}
          >
            <View style={[s.handle, { backgroundColor: colors.border }]} />
            {sent ? (
              <>
                <Sent draft={draft} />
                <Button label={copy.close} onPress={close} />
              </>
            ) : (
              <>
                <Text style={[s.title, { color: colors.textPrimary }]}>{copy.wayIn}</Text>
                <Chips draft={draft} />
                <Message draft={draft} height={100} />
                <Reply draft={draft} />
                <Context />
                <Problem draft={draft} />
                <Button
                  label={copy.send}
                  loading={draft.status === 'sending'}
                  onPress={() => void draft.send()}
                  style={{ marginTop: 14 }}
                />
                <Text
                  accessibilityRole="button"
                  onPress={close}
                  style={[s.strong, s.cancel, { color: colors.textSecondary }]}
                >
                  {copy.cancel}
                </Text>
              </>
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

export function PageVariant() {
  const copy = useCopy();
  const { colors } = useTheme();
  const router = useRouter();
  const draft = useDraft(useAccountEmail());
  return (
    <SafeAreaView edges={['top']} style={[s.flex, { backgroundColor: colors.bg }]}>
      <View style={s.bar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={copy.back}
        >
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={[s.barTitle, { color: colors.textPrimary }]}>{copy.wayIn}</Text>
        <View style={{ width: 26 }} />
      </View>
      <KeyboardAvoidingView behavior="padding" style={s.flex}>
        <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
          {draft.status === 'sent' ? (
            <>
              <Sent draft={draft} />
              <Button label={copy.back} onPress={() => router.back()} />
              <Button
                label={copy.another}
                variant="secondary"
                onPress={draft.reset}
                style={{ marginTop: 10 }}
              />
            </>
          ) : (
            <>
              {KINDS.map((kind) => {
                const on = draft.kind === kind;
                return (
                  <Pressable
                    key={kind}
                    onPress={() => draft.setKind(kind)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[
                      s.row,
                      {
                        marginBottom: 10,
                        backgroundColor: on ? colors.surfaceAlt : colors.surface,
                        borderColor: on ? colors.accentInk : colors.controlBorder,
                      },
                    ]}
                  >
                    <Ionicons
                      name={kind === 'problem' ? 'bug-outline' : 'bulb-outline'}
                      size={24}
                      color={on ? colors.accentInk : colors.textSecondary}
                    />
                    <View style={s.flex}>
                      <Text style={[s.rowTitle, { color: colors.textPrimary }]}>{copy[kind]}</Text>
                      <Text style={[s.small, { color: colors.textSecondary }]}>
                        {copy[`${kind}Hint`]}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
              {draft.kind ? (
                <>
                  <Message draft={draft} height={160} />
                  <Reply draft={draft} />
                  <Context />
                  <Problem draft={draft} />
                  <Button
                    label={copy.send}
                    loading={draft.status === 'sending'}
                    onPress={() => void draft.send()}
                    style={{ marginTop: 16 }}
                  />
                </>
              ) : null}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ComposerVariant() {
  const copy = useCopy();
  const { colors } = useTheme();
  const { open } = useProto();
  const draft = useDraft(useAccountEmail());
  const send = async () => {
    if (!(await draft.send())) return;
    draft.reset();
    setProto({ open: false, thanksToast: true });
  };
  const sending = draft.status === 'sending';
  return (
    <Modal
      visible={open}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={closeFeedback}
    >
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={60}
        style={[s.flex, { backgroundColor: colors.bg }]}
      >
        <View style={[s.bar, { height: 56 }]}>
          <Text
            accessibilityRole="button"
            onPress={closeFeedback}
            style={[s.body, { color: colors.accentInk }]}
          >
            {copy.cancel}
          </Text>
          <Text style={[s.barTitle, { color: colors.textPrimary }]}>{copy.wayIn}</Text>
          <Text
            accessibilityRole="button"
            onPress={() => void send()}
            style={[s.strong, { color: colors.accentInk, opacity: sending ? 0.5 : 1 }]}
          >
            {sending ? copy.sending : copy.send}
          </Text>
        </View>
        <TextInput
          multiline
          autoFocus
          maxLength={MAX}
          value={draft.message}
          onChangeText={draft.setMessage}
          accessibilityLabel={copy.message}
          placeholder={draft.kind ? copy[`${draft.kind}Placeholder`] : copy.placeholder}
          placeholderTextColor={colors.textMeta}
          style={[s.flex, s.composer, { color: colors.textPrimary }]}
        />
        <View style={[s.tray, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Problem draft={draft} />
          <Chips draft={draft} />
          <Reply draft={draft} />
          <Context />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ErrorScreen() {
  const copy = useCopy();
  const { colors } = useTheme();
  const router = useRouter();
  const { variant } = useProto();
  const tell = () => {
    if (variant !== 'B') return openFeedback();
    setProto({ errorScreen: false });
    router.push('/feedback-prototype');
  };
  return (
    <View style={[StyleSheet.absoluteFill, s.error, { backgroundColor: colors.bg }]}>
      <Text style={[s.title, { color: colors.textPrimary }]}>{copy.errorTitle}</Text>
      <Text style={[s.body, { color: colors.textSecondary }]}>{copy.errorBody}</Text>
      <Button
        label={copy.retry}
        onPress={() => setProto({ errorScreen: false })}
        style={{ marginTop: 20, marginBottom: 10 }}
      />
      <Button label={copy.errorWayIn} variant="secondary" onPress={tell} />
    </View>
  );
}

const NAMES = { A: 'Sheet', B: 'Screen', C: 'Composer' };

export function FeedbackPrototype() {
  const copy = useCopy();
  const { i18n } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const { variant, fails, errorScreen, thanksToast } = useProto();
  const [hidden, setHidden] = useState(false);
  if (!__DEV__) return null;
  const step = (by: number) =>
    setProto({
      variant: VARIANTS[(VARIANTS.indexOf(variant) + by + VARIANTS.length) % VARIANTS.length],
      open: false,
    });
  const chip = (label: string, onPress: () => void) => (
    <Text accessibilityRole="button" onPress={onPress} style={s.protoChip}>
      {label}
    </Text>
  );
  return (
    <>
      {errorScreen ? <ErrorScreen /> : null}
      {variant === 'A' ? <SheetVariant /> : null}
      {variant === 'C' ? <ComposerVariant /> : null}
      <Toast
        toast={thanksToast ? { message: `${copy.sentTitle}. ${copy.sentBody}` } : null}
        onDismiss={() => setProto({ thanksToast: false })}
      />
      <View style={[s.proto, { bottom: bottom + 66 }]}>
        {hidden ? (
          chip('●', () => setHidden(false))
        ) : (
          <>
            {chip('←', () => step(-1))}
            <Text style={s.protoText}>{`${variant} (${NAMES[variant]})`}</Text>
            {chip('→', () => step(1))}
            {chip(fails ? 'Send fails' : 'Send works', () => setProto({ fails: !fails }))}
            {chip(i18n.language.toUpperCase(), () =>
              i18n.changeLanguage(i18n.language.startsWith('fr') ? 'en' : 'fr'),
            )}
            {chip('Error', () => setProto({ errorScreen: !errorScreen }))}
            {chip('×', () => setHidden(true))}
          </>
        )}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  rowTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  small: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 15, lineHeight: 21 },
  strong: { fontSize: 15, fontWeight: '700' },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  message: { borderRadius: 14, padding: 14, fontSize: 16, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  sent: { alignItems: 'center', gap: 6, paddingVertical: 20 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 34 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  bar: {
    height: 44,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  barTitle: { fontSize: 18, fontWeight: '700' },
  page: { padding: 24, paddingBottom: 60 },
  composer: { paddingHorizontal: 20, fontSize: 18, lineHeight: 25, textAlignVertical: 'top' },
  tray: { borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
  cancel: { textAlign: 'center', paddingTop: 14 },
  error: { justifyContent: 'center', padding: 32 },
  proto: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 5,
    borderRadius: 999,
    backgroundColor: '#701a75',
  },
  protoText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  protoChip: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
});
