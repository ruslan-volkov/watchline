import { type AccountErasure, eraseAccount } from '../_shared/accountErasure.ts';
import { createLog } from '../_shared/log.ts';
import type { Language } from '../_shared/notify.ts';

const log = createLog('erase-inactive-users');

export const MOST_PER_RUN = 20;

export interface InactivityWarning {
  userId: string;
  email: string;
  language: Language;
  eraseOn: string;
}

export interface InactiveUsers {
  dueErasure(limit: number): Promise<string[]>;
  toWarn(limit: number): Promise<InactivityWarning[]>;
  recordWarning(userId: string, eraseOn: string): Promise<void>;
}

export type SendWarning = (warning: InactivityWarning) => Promise<void>;

export interface Tally {
  erased: number;
  warned: number;
  failed: number;
}

export async function eraseInactiveUsers({
  users,
  account,
  send,
}: {
  users: InactiveUsers;
  account: AccountErasure;
  send: SendWarning;
}): Promise<Tally> {
  const tally: Tally = { erased: 0, warned: 0, failed: 0 };

  for (const userId of await users.dueErasure(MOST_PER_RUN)) {
    try {
      await eraseAccount(userId, account);
      tally.erased += 1;
    } catch (error) {
      log.error('could not erase an inactive User, who stays due', { error });
      tally.failed += 1;
    }
  }

  for (const warning of await users.toWarn(MOST_PER_RUN)) {
    try {
      await send(warning);
      await users.recordWarning(warning.userId, warning.eraseOn);
      tally.warned += 1;
    } catch (error) {
      log.error('could not warn an inactive User, who stays unwarned', { error });
      tally.failed += 1;
    }
  }

  return tally;
}
