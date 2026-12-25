import type { Enums } from '@watchline/domain';

import type { Client } from '../createClient';

export interface FeedbackDraft {
  message: string;
  kind: Enums<'feedback_kind'> | null;
  wantsReply: boolean;
  email: string;
}

const EMPTY_DRAFT: FeedbackDraft = { message: '', kind: null, wantsReply: false, email: '' };

type Owner = string | null;

export interface FeedbackDrafts {
  draft(): FeedbackDraft;
  subscribe(listener: () => void): () => void;
  update(patch: Partial<FeedbackDraft>): void;
  clear(): void;
  follow(account: Owner, isGuest: boolean): void;
  becomeGuestBySending(createGuest: () => Promise<void>): Promise<void>;
}

function createFeedbackDrafts(): FeedbackDrafts {
  let draft = EMPTY_DRAFT;
  let owner: Owner | undefined;
  let guestFromSending = false;
  const listeners = new Set<() => void>();

  const replace = (next: FeedbackDraft) => {
    draft = next;
    for (const listener of listeners) listener();
  };

  return {
    draft: () => draft,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    update: (patch) => replace({ ...draft, ...patch }),
    clear: () => replace(EMPTY_DRAFT),
    follow: (account, isGuest) => {
      if (owner === undefined || account === owner) {
        owner = account;
        return;
      }
      const visitorBecameGuestBySending = owner === null && isGuest && guestFromSending;
      owner = account;
      guestFromSending = false;
      if (!visitorBecameGuestBySending) replace(EMPTY_DRAFT);
    },
    becomeGuestBySending: async (createGuest) => {
      guestFromSending = true;
      try {
        await createGuest();
      } catch (error) {
        guestFromSending = false;
        throw error;
      }
    },
  };
}

const draftsByClient = new WeakMap<Client, FeedbackDrafts>();

export function feedbackDraftsFor(client: Client): FeedbackDrafts {
  let drafts = draftsByClient.get(client);
  if (!drafts) {
    drafts = createFeedbackDrafts();
    draftsByClient.set(client, drafts);
  }
  return drafts;
}
