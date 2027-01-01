import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type FeedbackContext,
  type FeedbackErrors,
  type FeedbackForm as Form,
  type FeedbackSession,
  useFeedbackForm,
} from '@watchline/client';
import { Constants, feedbackMessageLength, storedFeedbackMessage } from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { PrivacyLink } from '../privacy/PrivacyLink';

const KINDS = Constants.public.Enums.feedback_kind;

const field = 'w-full rounded border border-input bg-background px-2 py-2 text-foreground';
const label = 'text-sm font-semibold text-muted-foreground';
const hint = 'text-sm text-muted-foreground';
const problem = 'text-sm font-semibold text-destructive';

const describedBy = (...ids: (string | false)[]) => ids.filter(Boolean).join(' ') || undefined;

type Field = 'message' | 'kind' | 'email';

function firstInvalid(errors: FeedbackErrors): Field | null {
  if (errors.message) return 'message';
  if (errors.kind) return 'kind';
  if (errors.email) return 'email';
  return null;
}

function Message({
  form,
  messageRef,
}: {
  form: Form;
  messageRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const id = useId();
  const { draft, errors, messageLimit } = form;
  const count = `${feedbackMessageLength(storedFeedbackMessage(draft.message))} / ${messageLimit}`;
  const placeholder = draft.kind
    ? t(`feedback.placeholder_${draft.kind}`)
    : t('feedback.placeholder');
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={label}>
        {t('feedback.messageLabel')}
      </label>
      <textarea
        ref={messageRef}
        id={id}
        rows={6}
        value={draft.message}
        onChange={(event) => form.update({ message: event.target.value })}
        placeholder={placeholder}
        aria-invalid={errors.message ? true : undefined}
        aria-describedby={describedBy(errors.message ? `${id}-error` : false, `${id}-count`)}
        className={`${field} resize-y placeholder:text-muted-foreground`}
      />
      <div className="flex justify-between gap-2">
        {errors.message ? (
          <p id={`${id}-error`} className={problem}>
            {errors.message === 'missing' ? t('feedback.noMessage') : t('feedback.tooLong')}
          </p>
        ) : (
          <span />
        )}
        <p id={`${id}-count`} className={`${hint} shrink-0 tabular-nums`}>
          {count}
        </p>
      </div>
    </div>
  );
}

function Kind({
  form,
  kindRef,
}: {
  form: Form;
  kindRef: React.RefObject<HTMLInputElement | null>;
}) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const name = useId();
  const { draft, errors } = form;
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className={label}>{t('feedback.kindLabel')}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {KINDS.map((kind, index) => (
          <label key={kind} className="flex items-center gap-2">
            <input
              ref={index === 0 ? kindRef : undefined}
              type="radio"
              className="accent-aubergine dark:accent-primary"
              name={name}
              checked={draft.kind === kind}
              aria-invalid={errors.kind ? true : undefined}
              aria-describedby={errors.kind ? `${name}-error` : undefined}
              onChange={() => form.update({ kind })}
            />
            {t(`feedback.kind_${kind}`)}
          </label>
        ))}
      </div>
      {errors.kind ? (
        <p id={`${name}-error`} className={problem}>
          {t('feedback.noKind')}
        </p>
      ) : null}
    </fieldset>
  );
}

function Reply({
  form,
  emailRef,
}: {
  form: Form;
  emailRef: React.RefObject<HTMLInputElement | null>;
}) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const id = useId();
  const { draft, errors, reply } = form;
  if (reply.control === 'accountEmail') {
    return (
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-1 accent-aubergine dark:accent-primary"
          checked={draft.wantsReply}
          onChange={(event) => form.update({ wantsReply: event.target.checked })}
        />
        <span>
          {t('feedback.replyByAccountEmail')}
          <span className={`block ${hint}`}>{reply.accountEmail}</span>
        </span>
      </label>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={label}>
        {t('feedback.emailLabel')}
      </label>
      <input
        ref={emailRef}
        id={id}
        type="email"
        autoComplete="email"
        value={draft.email}
        onChange={(event) => form.update({ email: event.target.value })}
        aria-invalid={errors.email ? true : undefined}
        aria-describedby={describedBy(errors.email ? `${id}-error` : false, `${id}-hint`)}
        className={field}
      />
      {errors.email ? (
        <p id={`${id}-error`} className={problem}>
          {t('feedback.badEmail')}
        </p>
      ) : null}
      <p id={`${id}-hint`} className={hint}>
        {t('feedback.emailHint')}
      </p>
    </div>
  );
}

export function FeedbackForm({
  context,
  session,
  onSent,
}: {
  context: FeedbackContext;
  session: FeedbackSession | null;
  onSent: () => void;
}) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const form = useFeedbackForm({ context, session });
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const kindRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);
  const [refused, setRefused] = useState(0);
  const sending = form.status === 'sending';
  const contextLine = `${t('feedback.contextLine')} `;

  useEffect(() => messageRef.current?.focus(), []);

  const invalid = firstInvalid(form.errors);
  useEffect(() => {
    if (refused === 0) return;
    const target = { message: messageRef, kind: kindRef, email: emailRef }[invalid ?? 'message'];
    (invalid ? target.current : sendRef.current)?.focus();
  }, [refused, invalid]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await form.send()) onSent();
    else setRefused((count) => count + 1);
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      <Message form={form} messageRef={messageRef} />
      <Kind form={form} kindRef={kindRef} />
      <Reply form={form} emailRef={emailRef} />
      <p className={hint}>
        {contextLine}
        <PrivacyLink />
      </p>
      {form.failure ? (
        <p role="alert" className={problem}>
          {form.failure === 'limitReached'
            ? t('feedback.limitReached')
            : t('feedback.sendingFailed')}
        </p>
      ) : null}
      {form.reply.control === 'typedEmail' && form.reply.sentAsGuest ? (
        <p className="text-sm text-muted-foreground">{t('feedback.sentAsGuest')}</p>
      ) : null}
      <button
        ref={sendRef}
        type="submit"
        disabled={sending}
        className="rounded border border-primary-edge bg-primary px-3 py-2 font-bold text-primary-foreground disabled:opacity-50"
      >
        {sending ? t('feedback.sending') : t('feedback.send')}
      </button>
    </form>
  );
}
