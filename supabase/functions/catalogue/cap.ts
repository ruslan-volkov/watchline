import type { Log } from '../_shared/log.ts';

export const CATALOGUE_CAP = { requests: 300, windowSeconds: 600 };

export interface RequestCounter {
  count(ip: string, windowSeconds: number): Promise<number>;
}

export interface CapDeps {
  requests: RequestCounter;
  now: () => Date;
  log: Log;
}

export type CapVerdict = { over: false } | { over: true; retryAfterSeconds: number };

function callerIp(req: Request): string | null {
  const first = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return first ? first : null;
}

function secondsLeftInWindow(now: Date, windowSeconds: number): number {
  const elapsed = Math.floor(now.getTime() / 1000) % windowSeconds;
  return windowSeconds - elapsed;
}

export async function checkCap(req: Request, deps: CapDeps): Promise<CapVerdict> {
  const ip = callerIp(req);
  if (ip === null) {
    deps.log.warn('no x-forwarded-for, served uncounted');
    return { over: false };
  }
  let count: number;
  try {
    count = await deps.requests.count(ip, CATALOGUE_CAP.windowSeconds);
  } catch (e) {
    deps.log.warn('could not count the request, served uncapped', { error: e });
    return { over: false };
  }
  if (count <= CATALOGUE_CAP.requests) return { over: false };
  return {
    over: true,
    retryAfterSeconds: secondsLeftInWindow(deps.now(), CATALOGUE_CAP.windowSeconds),
  };
}
