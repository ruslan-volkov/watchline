// The Daily Digest: the message of each due user, sent a page at a time. Kept free of Deno
// APIs so Jest can test it; the Supabase adapter is ./store.ts.
//
// The database decides everything else. Who is due this hour is digest_due_users (0033);
// what is out today for them is digest_items (0036): exactly their Timeline's
// « Aujourd'hui », "today" being their own day. Both are read once per page of users, and
// each read is itself bounded (./store.ts, ../_shared/pages.ts).
//
// Dates come from the copy of the Catalogue, which the nightly sync refreshes at 02:00 UTC
// (0027). A Digest due before then (01:00 in Paris in winter) reads the previous night's
// copy.

import type { Notify, NotifyResult, PushText } from '../_shared/notify.ts';

/**
 * The kind of a Timeline item: the `timeline_item_kind` enum (0034), copied here
 * (docs/adr/0009).
 */
export type TimelineItemKind = 'release' | 'premiere' | 'episode';

/** One title out today, as digest_items() returns it. */
export interface DigestItem {
  kind: TimelineItemKind;
  title: string;
}

/** Where the Digest reads. Every method throws when it can't read. */
export interface DigestStore {
  /**
   * Up to `pageSize` users due now, in id order, after the user `after` (from the start
   * when null). Due: Digest on, a device, and their local hour now is their Digest hour.
   */
  dueUsers(after: string | null, pageSize: number): Promise<string[]>;
  /**
   * Each user's titles out today, in their own time zone, by user. A user with nothing out
   * has no key.
   */
  items(userIds: string[]): Promise<Record<string, DigestItem[]>>;
}

const NOTHING: NotifyResult = { sent: 0, failed: 0, forgotten: 0 };

/**
 * The Digest's French title and body: up to three titles, otherwise two and « +N », an
 * Episode suffixed « (nouvel épisode) ». Null when nothing is out: no Digest.
 */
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

/** Users per page: one digest_items read and one notify() for each. */
export const DIGEST_PAGE_SIZE = 200;

/**
 * Sends the Digest to every user due now, a page at a time. Throws when a read fails; the
 * pages already sent stay sent.
 */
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
