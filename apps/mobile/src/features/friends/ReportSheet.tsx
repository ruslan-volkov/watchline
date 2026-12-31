import { Ionicons } from '@expo/vector-icons';
import { type ComponentRef, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Keyboard,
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

import { Button } from '@/components/Button';
import { controlEdge } from '@/components/controlEdge';
import { useTheme } from '@/contexts/ThemeContext';
import { type ReportForm, useReportForm } from '@watchline/client';
import { REPORT_REASONS } from '@watchline/domain';

interface Props {
  reportedId: string;
  name: string;
  canBlock: boolean;
  onBlock: () => void;
  onClose: () => void;
}

export function ReportSheet({ reportedId, name, canBlock, onBlock, onClose }: Props) {
  const { colors } = useTheme();
  const form = useReportForm(reportedId);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        onPress={onClose}
        accessible={false}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.aboveKeyboard}
        >
          <Pressable
            style={[styles.sheet, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
            accessible={false}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            {form.status === 'sent' ? (
              <Thanks name={name} canBlock={canBlock} onBlock={onBlock} onClose={onClose} />
            ) : (
              <ReportFields name={name} form={form} />
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

function ReportFields({ name, form }: { name: string; form: ReportForm }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { draft, errors, failure } = form;
  const failureText = failure ? t(`report.${failure}`) : null;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const writing = useRef(false);

  const keepWritingInView = useCallback(() => {
    if (writing.current) scroll.current?.scrollToEnd();
  }, []);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', keepWritingInView);
    return () => shown.remove();
  }, [keepWritingInView]);

  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onContentSizeChange={keepWritingInView}
    >
      <Text style={[styles.title, { color: colors.textPrimary }]}>
        {t('report.title', { name })}
      </Text>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{t('report.reasonLabel')}</Text>
      {REPORT_REASONS.map((reason) => {
        const picked = draft.reason === reason;
        return (
          <Pressable
            key={reason}
            onPress={() => form.update({ reason })}
            testID={`report-reason-${reason}`}
            style={styles.reason}
            accessibilityRole="radio"
            accessibilityState={{ checked: picked }}
          >
            <Ionicons
              name={picked ? 'radio-button-on' : 'radio-button-off'}
              size={22}
              color={picked ? colors.accentInk : colors.textMeta}
            />
            <Text style={[styles.reasonText, { color: colors.textPrimary }]}>
              {t(`report.reasons.${reason}`)}
            </Text>
          </Pressable>
        );
      })}
      {errors.reason ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {t('report.reasonMissing')}
        </Text>
      ) : null}

      <Text style={[styles.label, styles.spaced, { color: colors.textSecondary }]}>
        {t('report.explanationLabel')}
      </Text>
      <TextInput
        value={draft.explanation}
        onChangeText={(explanation) => form.update({ explanation })}
        onFocus={() => {
          writing.current = true;
        }}
        onBlur={() => {
          writing.current = false;
        }}
        placeholder={t('report.explanationPlaceholder')}
        placeholderTextColor={colors.textMeta}
        multiline
        testID="report-explanation"
        style={[
          styles.explanation,
          { backgroundColor: colors.surfaceAlt, color: colors.textPrimary, ...controlEdge(colors) },
          errors.explanation ? { borderColor: colors.danger } : null,
        ]}
      />
      <Text style={[styles.count, { color: colors.textMeta }]}>
        {t('report.explanationCount', {
          count: form.explanationLength,
          limit: form.explanationLimit,
        })}
      </Text>
      {errors.explanation ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {t('report.explanationTooLong', { limit: form.explanationLimit })}
        </Text>
      ) : null}

      <Text style={[styles.note, { color: colors.textSecondary }]}>
        {t('report.whoReads', { name })}
      </Text>
      {failureText ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {failureText}
        </Text>
      ) : null}
      <Button
        label={t('report.send')}
        testID="report-send"
        loading={form.status === 'sending'}
        onPress={() => void form.send()}
        style={styles.send}
      />
    </ScrollView>
  );
}

function Thanks({
  name,
  canBlock,
  onBlock,
  onClose,
}: {
  name: string;
  canBlock: boolean;
  onBlock: () => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View>
      <Text style={[styles.title, { color: colors.textPrimary }]}>{t('report.thanksTitle')}</Text>
      <Text style={[styles.note, { color: colors.textSecondary }]}>{t('report.thanksBody')}</Text>
      {canBlock ? (
        <Pressable
          onPress={onBlock}
          testID="report-block"
          style={[styles.block, { borderColor: colors.border }]}
          accessibilityRole="button"
        >
          <Ionicons name="ban-outline" size={20} color={colors.danger} />
          <Text style={[styles.blockText, { color: colors.danger }]}>
            {t('report.alsoBlock', { name })}
          </Text>
        </Pressable>
      ) : null}
      <Button
        label={t('report.done')}
        variant="secondary"
        testID="report-done"
        onPress={onClose}
        style={styles.send}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  aboveKeyboard: { maxHeight: '92%' },
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 34,
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  spaced: { marginTop: 14 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  reasonText: { fontSize: 16, flex: 1 },
  explanation: {
    minHeight: 80,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  count: { fontSize: 12, alignSelf: 'flex-end', marginTop: 4 },
  error: { fontSize: 13, marginTop: 6 },
  note: { fontSize: 13, lineHeight: 18, marginTop: 14 },
  send: { marginTop: 16 },
  block: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    marginTop: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  blockText: { fontSize: 16, fontWeight: '600' },
});
