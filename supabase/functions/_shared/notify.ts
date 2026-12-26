import { createLog } from './log.ts';

const log = createLog('notify');

export type NotificationKind = 'digest' | 'friend_request' | 'recommendation' | 'download';

export type Language = 'fr' | 'en';

export interface Recipient {
  user_id: string;
  token: string;
  language: Language;
}

export interface PushMessage {
  to: string;
  sound: 'default';
  title: string;
  body: string;
  data: { type: string };
}

export interface PushTicket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

export interface PushText {
  title: string;
  body: string;
}

export type Localised = Record<Language, PushText>;

export type NotifyMessage = {
  type?: string;
} & (
  | { text: Localised; perUser?: Record<string, Localised> }
  | { perUser: Record<string, Localised> }
);

export interface NotifyResult {
  sent: number;
  failed: number;
  forgotten: number;
}

export interface PushStore {
  recipients(userIds: string[], kind: NotificationKind): Promise<Recipient[]>;
  forget(tokens: string[]): Promise<number>;
}

export interface PushService {
  send(messages: PushMessage[]): Promise<PushTicket[]>;
}

export const MAX_BATCH = 100;

export type Notify = (
  userIds: string[],
  kind: NotificationKind,
  message: NotifyMessage,
) => Promise<NotifyResult>;

export function createNotify({ store, push }: { store: PushStore; push: PushService }): Notify {
  return async function notify(userIds, kind, message) {
    const recipients = await store.recipients(userIds, kind);
    const shared = 'text' in message ? message.text : undefined;
    const messages: PushMessage[] = recipients.flatMap((r) => {
      const text = (message.perUser?.[r.user_id] ?? shared)?.[r.language];
      if (!text) return [];
      return [
        {
          to: r.token,
          sound: 'default' as const,
          title: text.title,
          body: text.body,
          data: { type: message.type ?? kind },
        },
      ];
    });
    const result: NotifyResult = { sent: 0, failed: 0, forgotten: 0 };
    const dead: string[] = [];
    for (let i = 0; i < messages.length; i += MAX_BATCH) {
      const batch = messages.slice(i, i + MAX_BATCH);
      let tickets: PushTicket[];
      try {
        tickets = await push.send(batch);
      } catch (error) {
        if (isAbortSignalTimeout(error)) {
          const skipped = messages.length - (i + batch.length);
          const batchesSkipped = Math.ceil(skipped / MAX_BATCH);
          log.error(`${kind}: Expo timed out, so the rest was not sent`, {
            facts: { messages: skipped, batches: batchesSkipped },
          });
          result.failed += batch.length + skipped;
          break;
        }
        log.error(`${kind}: a batch failed`, { error, facts: { messages: batch.length } });
        result.failed += batch.length;
        continue;
      }
      tickets.forEach((ticket, j) => {
        if (ticket.status === 'ok') {
          result.sent += 1;
          return;
        }
        result.failed += 1;
        if (ticket.details?.error === 'DeviceNotRegistered') dead.push(batch[j].to);
      });
    }
    if (dead.length > 0) {
      try {
        result.forgotten = await store.forget(dead);
      } catch (error) {
        log.error(`${kind}: could not forget devices`, { error, facts: { devices: dead.length } });
      }
    }
    return result;
  };
}

function isAbortSignalTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === 'TimeoutError';
}
