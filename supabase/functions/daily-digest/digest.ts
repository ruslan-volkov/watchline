import { inEachLanguage, titleIn } from '../_shared/messages.ts';
import type { Localised, Notify, NotifyResult } from '../_shared/notify.ts';

export type TimelineItemKind = 'release' | 'premiere' | 'episode';

export interface DigestItem {
  kind: TimelineItemKind;
  title: string;
  title_en: string | null;
}

export interface DigestStore {
  dueUsers(after: string | null, pageSize: number): Promise<string[]>;
  items(userIds: string[]): Promise<Record<string, DigestItem[]>>;
}

export interface DigestTally extends NotifyResult {
  pages: number;
  users: number;
}

export const digestTally = (): DigestTally => ({
  pages: 0,
  users: 0,
  sent: 0,
  failed: 0,
  forgotten: 0,
});

export function digestMessage(items: DigestItem[]): Localised | null {
  if (items.length === 0) return null;
  return inEachLanguage((copy, language) => {
    const titles = items.map((i) =>
      i.kind === 'episode' ? copy.digest.newEpisode(titleIn(language, i)) : titleIn(language, i),
    );
    const body =
      titles.length <= 3
        ? titles.join(', ')
        : `${titles.slice(0, 2).join(', ')} +${titles.length - 2}`;
    return { title: copy.digest.title(titles.length), body };
  });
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
  return async function digest(tally: DigestTally = digestTally()): Promise<NotifyResult> {
    let after: string | null = null;
    for (;;) {
      const page = await store.dueUsers(after, pageSize);
      if (page.length === 0) break;

      const items = await store.items(page);
      const perUser: Record<string, Localised> = {};
      for (const uid of page) {
        const text = digestMessage(items[uid] ?? []);
        if (text) perUser[uid] = text;
      }
      const recipients = Object.keys(perUser);
      if (recipients.length > 0) {
        const sent = await notify(recipients, 'digest', { perUser });
        tally.sent += sent.sent;
        tally.failed += sent.failed;
        tally.forgotten += sent.forgotten;
      }
      tally.pages += 1;
      tally.users += page.length;

      if (page.length < pageSize) break;
      after = page[page.length - 1];
    }
    return { sent: tally.sent, failed: tally.failed, forgotten: tally.forgotten };
  };
}
