import type { Enums } from '@watchline/domain';

import type { Client } from '../createClient';
import type { AppEnv } from '../errorReports/errorReport';
import type { Language } from '../language/inLanguage';

export interface FeedbackContext {
  app: Enums<'feedback_app'>;
  appVersion: string;
  os: string;
  osVersion: string;
  screen: string | null;
  appEnv: AppEnv;
}

export interface Feedback {
  kind: Enums<'feedback_kind'>;
  message: string;
  wantsReply: boolean;
  email: string | null;
  language: Language;
  context: FeedbackContext;
}

export class FeedbackLimitReached extends Error {
  constructor() {
    super('feedback_limit_reached');
    this.name = 'FeedbackLimitReached';
  }
}

const FEEDBACK_LIMIT_CODE = 'WL429';

export async function sendFeedback(client: Client, feedback: Feedback): Promise<void> {
  const { context } = feedback;
  const { error } = await client.rpc('send_feedback', {
    p_kind: feedback.kind,
    p_message: feedback.message,
    p_wants_reply: feedback.wantsReply,
    p_email: feedback.email ?? undefined,
    p_app: context.app,
    p_app_version: context.appVersion,
    p_os: context.os,
    p_os_version: context.osVersion,
    p_screen: context.screen ?? undefined,
    p_language: feedback.language,
    p_app_env: context.appEnv,
  });
  if (error?.code === FEEDBACK_LIMIT_CODE) throw new FeedbackLimitReached();
  if (error) throw error;
}
