import Constants from 'expo-constants';
import { type ComponentRef, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  type FeedbackContext,
  type FeedbackErrors,
  type FeedbackFailure,
  type FeedbackSession,
  useFeedbackForm,
} from '@watchline/client';
import {
  Constants as Database,
  feedbackMessageLength,
  storedFeedbackMessage,
} from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';

import { controlEdge } from '@/components/controlEdge';
import { PrivacyPolicyLink } from '@/components/PrivacyPolicyLink';
import { useTheme } from '@/contexts/ThemeContext';
import { appEnv } from '@/lib/errorReports';

const PROFILE_ROUTE_THE_ONLY_WAY_IN = '/profile';
const FOCUS_ONCE_SLID_IN_MS = 300;

const KINDS = Database.public.Enums.feedback_kind;

function feedbackContext(): FeedbackContext {
  return {
    app: 'mobile',
    appVersion: Constants.expoConfig?.version ?? 'unknown',
    os: Platform.OS,
    osVersion: String(Platform.Version),
    screen: PROFILE_ROUTE_THE_ONLY_WAY_IN,
    appEnv,
  };
}

const MESSAGE_ERROR = { missing: 'feedback.noMessage', tooLong: 'feedback.tooLong' } as const;
const FAILURE = {
  sendingFailed: 'feedback.sendingFailed',
  limitReached: 'feedback.limitReached',
} as const;

function useAnnounced(errors: FeedbackErrors, failure: FeedbackFailure | null) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  useEffect(() => {
    const said = [
      errors.message && t(MESSAGE_ERROR[errors.message]),
      errors.kind && t('feedback.noKind'),
      failure && t(FAILURE[failure]),
    ].filter(Boolean);
    if (said.length > 0) AccessibilityInfo.announceForAccessibility(said.join(' '));
  }, [errors, failure, t]);
}

interface Props {
  visible: boolean;
  session: FeedbackSession | null;
  onCancel: () => void;
  onSent: () => void;
}

export function FeedbackSheet({ visible, session, onCancel, onSent }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCancel}
    >
      {visible ? <FeedbackComposer session={session} onCancel={onCancel} onSent={onSent} /> : null}
    </Modal>
  );
}

function FeedbackComposer({ session, onCancel, onSent }: Omit<Props, 'visible'>) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const { colors } = useTheme();
  const context = useMemo(feedbackContext, []);
  const form = useFeedbackForm({ context, session });
  const { draft, errors, failure, reply } = form;
  const sending = form.status === 'sending';
  const message = useRef<ComponentRef<typeof TextInput>>(null);
  useAnnounced(errors, failure);

  useEffect(() => {
    const id = setTimeout(() => message.current?.focus(), FOCUS_ONCE_SLID_IN_MS);
    return () => clearTimeout(id);
  }, []);

  const send = async () => {
    if (await form.send()) onSent();
  };

  const length = feedbackMessageLength(storedFeedbackMessage(draft.message));
  const placeholder = draft.kind
    ? t(`feedback.placeholder_${draft.kind}`)
    : t('feedback.placeholder');

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <View style={[styles.bar, { borderColor: colors.border }]}>
        <Pressable
          onPress={onCancel}
          hitSlop={8}
          accessibilityRole="button"
          testID="feedback-cancel"
        >
          <Text style={[styles.barAction, { color: colors.textSecondary }]}>
            {t('feedback.cancel')}
          </Text>
        </Pressable>
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          {t('feedback.title')}
        </Text>
        <Pressable
          onPress={() => void send()}
          disabled={sending}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ disabled: sending, busy: sending }}
          testID="feedback-send"
        >
          <Text
            style={[
              styles.barAction,
              styles.send,
              { color: colors.accentInk, opacity: sending ? 0.5 : 1 },
            ]}
          >
            {sending ? t('feedback.sending') : t('feedback.send')}
          </Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {failure ? (
            <Text
              accessibilityRole="alert"
              testID={`feedback-failure-${failure}`}
              style={[styles.failure, { color: colors.danger }]}
            >
              {t(FAILURE[failure])}
            </Text>
          ) : null}

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            {t('feedback.messageLabel')}
          </Text>
          <TextInput
            ref={message}
            autoFocus
            multiline
            value={draft.message}
            onChangeText={(text) => form.update({ message: text })}
            placeholder={placeholder}
            placeholderTextColor={colors.textMeta}
            accessibilityLabel={t('feedback.messageLabel')}
            testID="feedback-message"
            textAlignVertical="top"
            style={[
              styles.message,
              {
                backgroundColor: colors.surface,
                ...controlEdge(colors),
                ...(errors.message ? { borderColor: colors.danger } : null),
                color: colors.textPrimary,
              },
            ]}
          />
          <View style={styles.under}>
            {errors.message ? (
              <Text
                accessibilityRole="alert"
                testID={`feedback-message-${errors.message}`}
                style={[styles.error, { color: colors.danger }]}
              >
                {t(MESSAGE_ERROR[errors.message])}
              </Text>
            ) : (
              <View />
            )}
            <Text
              testID="feedback-length"
              style={[
                styles.counter,
                { color: length > form.messageLimit ? colors.danger : colors.textMeta },
              ]}
            >
              {length} / {form.messageLimit}
            </Text>
          </View>

          <View
            style={styles.kinds}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('feedback.kindLabel')}
          >
            {KINDS.map((kind) => {
              const chosen = draft.kind === kind;
              return (
                <Pressable
                  key={kind}
                  onPress={() => form.update({ kind })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: chosen }}
                  testID={`feedback-kind-${kind}-${chosen ? 'selected' : 'idle'}`}
                  style={[
                    styles.kind,
                    {
                      backgroundColor: chosen ? colors.accent : colors.surface,
                      borderColor: errors.kind ? colors.danger : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.kindLabel,
                      { color: chosen ? colors.accentText : colors.textPrimary },
                    ]}
                  >
                    {t(`feedback.kind_${kind}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {errors.kind ? (
            <Text
              accessibilityRole="alert"
              testID="feedback-kind-missing"
              style={[styles.error, { color: colors.danger }]}
            >
              {t('feedback.noKind')}
            </Text>
          ) : null}

          {reply.control === 'accountEmail' ? (
            <Pressable
              onPress={() => form.update({ wantsReply: !draft.wantsReply })}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: draft.wantsReply }}
              testID={`feedback-reply-${draft.wantsReply ? 'checked' : 'unchecked'}`}
              style={styles.reply}
            >
              <View
                style={[
                  styles.box,
                  {
                    borderColor: draft.wantsReply ? colors.accent : colors.border,
                    backgroundColor: draft.wantsReply ? colors.accent : 'transparent',
                  },
                ]}
              >
                {draft.wantsReply ? (
                  <Text style={[styles.tick, { color: colors.accentText }]}>✓</Text>
                ) : null}
              </View>
              <View style={styles.replyText}>
                <Text style={[styles.replyLabel, { color: colors.textPrimary }]}>
                  {t('feedback.replyByAccountEmail')}
                </Text>
                <Text style={[styles.replyEmail, { color: colors.textMeta }]}>
                  {reply.accountEmail}
                </Text>
              </View>
            </Pressable>
          ) : null}

          <Text style={[styles.contextLine, { color: colors.textMeta }]}>
            {t('feedback.contextLine')}
          </Text>
          <PrivacyPolicyLink />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  barAction: { fontSize: 16, fontWeight: '500' },
  send: { fontWeight: '700' },
  title: { fontSize: 16, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  body: { padding: 20, paddingBottom: 40 },
  failure: { fontSize: 14, lineHeight: 20, marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginLeft: 4 },
  message: {
    minHeight: 180,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    fontSize: 16,
    lineHeight: 22,
  },
  under: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 6,
    marginHorizontal: 4,
    gap: 12,
  },
  error: { fontSize: 13, marginTop: 6, marginLeft: 4, flexShrink: 1 },
  counter: { fontSize: 12, marginTop: 6, fontVariant: ['tabular-nums'] },
  kinds: { flexDirection: 'row', gap: 10, marginTop: 18 },
  kind: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  kindLabel: { fontSize: 15, fontWeight: '600' },
  reply: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 22 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  tick: { fontSize: 14, fontWeight: '800' },
  replyText: { flex: 1 },
  replyLabel: { fontSize: 15 },
  replyEmail: { fontSize: 13, marginTop: 2 },
  contextLine: { fontSize: 13, lineHeight: 18, marginTop: 24 },
});
