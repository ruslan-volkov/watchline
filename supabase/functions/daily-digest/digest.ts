import type { Notify, NotifyResult, PushText } from '../_shared/notify.ts';

export type TimelineItemKind = 'release' | 'premiere' | 'episode';

export interface DigestItem {
  kind: TimelineItemKind;
  title: string;
}

export interface DigestStore {
  dueUsers(after: string | null, pageSize: number): Promise<string[]>;
  items(userIds: string[]): Promise<Record<string, DigestItem[]>>;
}

const NOTHING: NotifyResult = { sent: 0, failed: 0, forgotten: 0 };

export function digestMessage(items: DigestItem[]): PushText | null {
  if (items.length === 0) return null;
  const titles = items.map((i) => (i.kind === 'episode' ? `${i.title} (nouvel épisode)` : i.title));
  const body =
    titles.length <= 3
      ? titles.join(', ')
      : `${titles.slice(0, 2).join(', ')} +${titles.length - 2}`;
  const title =
    titles.length > 1 ? `${titles.length} sorties aujourd'hui` : 'Une sortie aujourd’hui';
  return { title, body };
}

export const DIGEST_PAGE_SIZE = 200;

export function createDigest({
  store,
  notify,
  pageSize = DIGEST_PAGE_SIZE,
}: {
  store: DigestStore;
  notify: Notify;
  pageSize?: number;
}) {
  return async function digest(): Promise<NotifyResult> {
    const total: NotifyResult = { ...NOTHING };

    let after: string | null = null;
    for (;;) {
      const page = await store.dueUsers(after, pageSize);
      if (page.length === 0) break;

      const items = await store.items(page);
      const perUser: Record<string, PushText> = {};
      for (const uid of page) {
        const text = digestMessage(items[uid] ?? []);
        if (text) perUser[uid] = text;
      }
      const recipients = Object.keys(perUser);
      if (recipients.length > 0) {
        const sent = await notify(recipients, 'digest', { perUser });
        total.sent += sent.sent;
        total.failed += sent.failed;
        total.forgotten += sent.forgotten;
      }

      if (page.length < pageSize) break;
      after = page[page.length - 1];
    }
    return total;
  };
}
