import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import {
  feedbackMessageLength,
  isEmailShaped,
  MAX_FEEDBACK_MESSAGE_LENGTH,
  storedFeedbackMessage,
} from '@watchline/domain';
import { becomeGuest } from '../auth/api';
import { useClient, useLanguage, useWelcomesGuests } from '../clientContext';
import type { Language } from '../language/inLanguage';
import { type Feedback, type FeedbackContext, FeedbackLimitReached, sendFeedback } from './api';
import { type FeedbackDraft, feedbackDraftsFor } from './feedbackDrafts';

export interface FeedbackSession {
  user: { id: string; email?: string; is_anonymous?: boolean };
}

export type FeedbackReply =
  | { control: 'accountEmail'; accountEmail: string }
  | { control: 'typedEmail'; sentAsGuest: boolean };

export interface FeedbackErrors {
  kind?: 'missing';
  message?: 'missing' | 'tooLong';
  email?: 'malformed';
}

export type FeedbackStatus = 'idle' | 'sending' | 'sent';

export type FeedbackFailure = 'limitReached' | 'sendingFailed';

export interface FeedbackForm {
  draft: FeedbackDraft;
  update: (patch: Partial<FeedbackDraft>) => void;
  reply: FeedbackReply;
  messageLimit: number;
  errors: FeedbackErrors;
  status: FeedbackStatus;
  failure: FeedbackFailure | null;
  send: () => Promise<boolean>;
}

function replyFor(session: FeedbackSession | null): FeedbackReply {
  if (!session) return { control: 'typedEmail', sentAsGuest: true };
  if (session.user.is_anonymous) return { control: 'typedEmail', sentAsGuest: false };
  return { control: 'accountEmail', accountEmail: session.user.email ?? '' };
}

function errorsIn(draft: FeedbackDraft, reply: FeedbackReply): FeedbackErrors {
  const errors: FeedbackErrors = {};
  if (!draft.kind) errors.kind = 'missing';
  const message = storedFeedbackMessage(draft.message);
  if (!message) errors.message = 'missing';
  else if (feedbackMessageLength(message) > MAX_FEEDBACK_MESSAGE_LENGTH) errors.message = 'tooLong';
  const email = draft.email.trim();
  if (reply.control === 'typedEmail' && email && !isEmailShaped(email)) errors.email = 'malformed';
  return errors;
}

function stillWrong(said: FeedbackErrors, now: FeedbackErrors): FeedbackErrors {
  const left: FeedbackErrors = {};
  if (said.kind === now.kind) left.kind = said.kind;
  if (said.message === now.message) left.message = said.message;
  if (said.email === now.email) left.email = said.email;
  const same =
    left.kind === said.kind && left.message === said.message && left.email === said.email;
  return same ? said : left;
}

function feedbackFrom(
  draft: FeedbackDraft & { kind: NonNullable<FeedbackDraft['kind']> },
  reply: FeedbackReply,
  language: Language,
  context: FeedbackContext,
): Feedback {
  const email = reply.control === 'typedEmail' ? draft.email.trim() || null : null;
  return {
    kind: draft.kind,
    message: storedFeedbackMessage(draft.message),
    wantsReply: reply.control === 'typedEmail' ? email !== null : draft.wantsReply,
    email,
    language,
    context,
  };
}

export function useFeedbackForm({
  context,
  session,
}: {
  context: FeedbackContext;
  session: FeedbackSession | null;
}): FeedbackForm {
  const client = useClient();
  const language = useLanguage();
  const welcomesGuests = useWelcomesGuests();
  const drafts = feedbackDraftsFor(client);
  const draft = useSyncExternalStore(drafts.subscribe, drafts.draft);
  const account = session?.user.id ?? null;
  const isGuest = session?.user.is_anonymous === true;
  useEffect(() => drafts.follow(account, isGuest), [drafts, account, isGuest]);

  const [errors, setErrors] = useState<FeedbackErrors>({});
  const [status, setStatus] = useState<FeedbackStatus>('idle');
  const [failure, setFailure] = useState<FeedbackFailure | null>(null);
  const sending = useRef(false);
  const reply = replyFor(session);

  const update = (patch: Partial<FeedbackDraft>) => {
    drafts.update(patch);
    setErrors((said) => stillWrong(said, errorsIn(drafts.draft(), reply)));
  };

  const send = async (): Promise<boolean> => {
    if (sending.current) return false;
    const current = drafts.draft();
    const found = errorsIn(current, reply);
    setErrors(found);
    setFailure(null);
    if (!current.kind || Object.keys(found).length > 0) return false;
    sending.current = true;
    setStatus('sending');
    try {
      if (welcomesGuests && !session) {
        await drafts.becomeGuestBySending(() => becomeGuest(client, language));
      }
      await sendFeedback(
        client,
        feedbackFrom({ ...current, kind: current.kind }, reply, language, context),
      );
      drafts.clear();
      setStatus('sent');
      return true;
    } catch (error) {
      setFailure(error instanceof FeedbackLimitReached ? 'limitReached' : 'sendingFailed');
      setStatus('idle');
      return false;
    } finally {
      sending.current = false;
    }
  };

  return {
    draft,
    update,
    reply,
    messageLimit: MAX_FEEDBACK_MESSAGE_LENGTH,
    errors,
    status,
    failure,
    send,
  };
}
