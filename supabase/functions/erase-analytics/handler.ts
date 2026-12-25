import { type ErasePersons, type ErasureQueue, eraseQueued } from '../_shared/analyticsErasure.ts';
import type { ReportError } from '../_shared/errorReport.ts';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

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
    console.error('erase-analytics: the queued erasures stay queued', error);
    report(error, { status: 500 });
    return json({ error: 'internal error' }, 500);
  }
}
