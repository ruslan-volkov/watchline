import type { AccountErasure } from '../_shared/accountErasure.ts';
import type { ReportError } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import { createLog } from '../_shared/log.ts';
import { eraseInactiveUsers, type InactiveUsers, type SendWarning } from './inactiveUsers.ts';

const log = createLog('erase-inactive-users');

const EVERYONE = 'everyone';

export function warnedRecipients(setting: string | undefined): string[] | null {
  if (setting?.trim().toLowerCase() === EVERYONE) return null;
  return (setting ?? '')
    .split(',')
    .map((address) => address.trim().toLowerCase())
    .filter((address) => address.length > 0);
}

const noEmailService: SendWarning = async () => {
  throw new Error('SCALEWAY_EMAIL_SECRET_KEY or SCALEWAY_PROJECT_ID is not set');
};

export async function handleEraseInactiveUsers(
  req: Request,
  {
    cronSecret,
    users,
    account,
    send,
    report = () => {},
  }: {
    cronSecret: string;
    users: InactiveUsers;
    account: AccountErasure;
    send: SendWarning | null;
    report?: ReportError;
  },
): Promise<Response> {
  if (req.headers.get('x-cron-secret') !== cronSecret) return json({ error: 'unauthorized' }, 401);

  try {
    const tally = await eraseInactiveUsers({ users, account, send: send ?? noEmailService });
    if (tally.failed === 0) return json(tally);
    report(new Error(`${tally.failed} inactive Users could not be warned or erased`), {
      status: 500,
      properties: { ...tally },
    });
    return json(tally, 500);
  } catch (error) {
    log.error('the run stopped before every inactive User was handled', { error });
    report(error, { status: 500 });
    return json({ error: 'internal error' }, 500);
  }
}
