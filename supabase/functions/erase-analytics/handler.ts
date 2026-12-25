import { type ErasePersons, type ErasureQueue, eraseQueued } from '../_shared/analyticsErasure.ts';
import type { ReportError } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import { createLog } from '../_shared/log.ts';

const log = createLog('erase-analytics');

export async function handleEraseAnalytics(
  req: Request,
  {
    cronSecret,
    queue,
    erase,
    report = () => {},
  }: {
    cronSecret: string;
    queue: ErasureQueue;
    erase: ErasePersons | null;
    report?: ReportError;
  },
): Promise<Response> {
  if (req.headers.get('x-cron-secret') !== cronSecret) return json({ error: 'unauthorized' }, 401);

  try {
    return json(await eraseQueued(queue, erase));
  } catch (error) {
    log.error('the queued erasures stay queued', { error });
    report(error, { status: 500 });
    return json({ error: 'internal error' }, 500);
  }
}
