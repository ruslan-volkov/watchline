import { type ErasePersons, type ErasureQueue, eraseNow } from '../_shared/analyticsErasure.ts';
import { type CallerOf, requireCaller } from '../_shared/caller.ts';
import type { ReportError } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import { createLog } from '../_shared/log.ts';

const log = createLog('delete-account');

export interface Accounts {
  callerOf: CallerOf;
  removeAvatars(userId: string): Promise<void>;
  deleteUser(userId: string): Promise<void>;
  erasureQueue: ErasureQueue;
  erasePersons: ErasePersons | null;
}

export type AfterResponse = (work: Promise<unknown>) => void;

export async function handleDeleteAccount(
  req: Request,
  accounts: Accounts,
  report: ReportError = () => {},
  afterResponse: AfterResponse = () => {},
): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const checked = await requireCaller(req, accounts.callerOf);
  if ('refusal' in checked) return checked.refusal;
  const userId = checked.caller.id;

  try {
    await accounts.removeAvatars(userId);
    await accounts.erasureQueue.queue(userId);
    await accounts.deleteUser(userId);
  } catch (error) {
    log.error('could not delete the account', { error });
    report(error, { status: 500, request: req, userId });
    return json({ error: 'internal error' }, 500);
  }
  afterResponse(eraseNow(userId, accounts.erasureQueue, accounts.erasePersons));
  return json({ deleted: true });
}
