import {
  createNotify,
  type Language,
  type NotificationKind,
  type NotifyMessage,
  type PushMessage,
  type PushService,
  type PushStore,
  type PushTicket,
  type Recipient,
} from './notify';

export const ok: PushTicket = { status: 'ok' };

export function fakeStore(devices: (Omit<Recipient, 'language'> & { language?: Language })[]) {
  const recipients: Recipient[] = devices.map((d) => ({ language: 'fr', ...d }));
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

export function fakePush(
  answer: (message: PushMessage) => PushTicket | 'reject' | 'timeout' = () => ok,
) {
  const batches: PushMessage[][] = [];
  const push: PushService = {
    async send(messages) {
      batches.push(messages);
      const tickets = messages.map(answer);
      if (tickets.includes('timeout')) {
        throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
      }
      if (tickets.includes('reject')) throw new Error('Expo is down');
      return tickets as PushTicket[];
    },
  };
  return { push, batches };
}

export async function sentToAlice(
  message: NotifyMessage,
  kind: NotificationKind,
  language: Language = 'fr',
): Promise<PushMessage[]> {
  const { store } = fakeStore([{ user_id: 'alice', token: 'alice-phone', language }]);
  const { push, batches } = fakePush();
  await createNotify({ store, push })(['alice'], kind, message);
  return batches.flat();
}
