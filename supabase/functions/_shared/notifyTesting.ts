// Fakes for testing through notify(): a database of devices and an Expo that records what
// it receives. Jest only; no edge function imports it.

import {
  createNotify,
  type NotificationKind,
  type NotifyMessage,
  type PushMessage,
  type PushService,
  type PushStore,
  type PushTicket,
  type Recipient,
} from './notify';

export const ok: PushTicket = { status: 'ok' };

/** A store holding `recipients`; records what it was asked and which tokens it forgot. */
export function fakeStore(recipients: Recipient[]) {
  const forgotten: string[] = [];
  const asked: { userIds: string[]; kind: NotificationKind }[] = [];
  const store: PushStore = {
    async recipients(userIds, kind) {
      asked.push({ userIds, kind });
      return recipients.filter((r) => userIds.includes(r.user_id));
    },
    async forget(tokens) {
      forgotten.push(...tokens);
      return tokens.length;
    },
  };
  return { store, forgotten, asked };
}

/** Answers every message `ok`, unless `answer` says otherwise for it; records each batch. */
export function fakePush(answer: (message: PushMessage) => PushTicket | 'reject' = () => ok) {
  const batches: PushMessage[][] = [];
  const push: PushService = {
    async send(messages) {
      batches.push(messages);
      const tickets = messages.map(answer);
      if (tickets.includes('reject')) throw new Error('Expo is down');
      return tickets as PushTicket[];
    },
  };
  return { push, batches };
}

/** Sends `message` as `kind` to Alice's phone through notify() and returns what Expo receives. */
export async function sentToAlice(
  message: NotifyMessage,
  kind: NotificationKind,
): Promise<PushMessage[]> {
  const { store } = fakeStore([{ user_id: 'alice', token: 'alice-phone' }]);
  const { push, batches } = fakePush();
  await createNotify({ store, push })(['alice'], kind, message);
  return batches.flat();
}
