// The shared sender: every edge function that sends a Notification decides who gets
// what, and hands it to notify(). Kept free of Deno APIs so Jest can test it; the
// Supabase and Expo adapters live in ./push.ts.

/** The four kinds of Notification. Each has its own switch, mapped in push_recipients. */
export type NotificationKind = 'digest' | 'friend_request' | 'recommendation' | 'download';

/** One device of one user, whose switch for the kind is on. */
export interface Recipient {
  user_id: string;
  token: string;
}

/** One message to one device, in the shape Expo's push API takes. */
export interface PushMessage {
  to: string;
  sound: 'default';
  title: string;
  body: string;
  data: { type: string };
}

/** Expo's immediate answer for one message. */
export interface PushTicket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

/** The wording of a Notification. */
export interface PushText {
  title: string;
  body: string;
}

/** What to send. */
export interface NotifyMessage extends PushText {
  /** `data.type` of every message; the kind by default. The Accepted message keeps `friend_accepted`. */
  type?: string;
  /** A user's own wording, in place of title and body, for that user's devices only. */
  perUser?: Record<string, PushText>;
}

/**
 * What a run did. `sent`: messages Expo accepted. `failed`: messages in a failed request,
 * plus those Expo refused (a device that is gone counts here too). `forgotten`: devices
 * removed because Expo answered DeviceNotRegistered.
 */
export interface NotifyResult {
  sent: number;
  failed: number;
  forgotten: number;
}

/** Where devices and switches live. */
export interface PushStore {
  /** The devices of the given users whose switch for `kind` is on. Throws when it can't read. */
  recipients(userIds: string[], kind: NotificationKind): Promise<Recipient[]>;
  /** Removes the given devices; returns how many were removed. Throws when it can't. */
  forget(tokens: string[]): Promise<number>;
}

/** Expo, or a fake. */
export interface PushService {
  /** Sends at most MAX_BATCH messages; returns one ticket per message, in order. Throws when the request fails. */
  send(messages: PushMessage[]): Promise<PushTicket[]>;
}

export const MAX_BATCH = 100;

/**
 * Sends `message` to every device of `userIds` whose switch for `kind` is on, in batches
 * Expo accepts, and forgets the devices Expo says are gone. A failed batch is logged and
 * counted; the others still go out. Throws only when the recipients can't be read.
 */
export type Notify = (
  userIds: string[],
  kind: NotificationKind,
  message: NotifyMessage,
) => Promise<NotifyResult>;

export function createNotify({ store, push }: { store: PushStore; push: PushService }): Notify {
  return async function notify(userIds, kind, message) {
    const recipients = await store.recipients(userIds, kind);
    const messages: PushMessage[] = recipients.map((r) => {
      const text = message.perUser?.[r.user_id] ?? message;
      return {
        to: r.token,
        sound: 'default',
        title: text.title,
        body: text.body,
        data: { type: message.type ?? kind },
      };
    });
    const result: NotifyResult = { sent: 0, failed: 0, forgotten: 0 };
    const dead: string[] = [];
    for (let i = 0; i < messages.length; i += MAX_BATCH) {
      const batch = messages.slice(i, i + MAX_BATCH);
      let tickets: PushTicket[];
      try {
        tickets = await push.send(batch);
      } catch (error) {
        console.error(`notify(${kind}): a batch of ${batch.length} failed`, error);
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
        console.error(`notify(${kind}): could not forget ${dead.length} devices`, error);
      }
    }
    return result;
  };
}
