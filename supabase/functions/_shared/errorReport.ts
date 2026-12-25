import { describeError, maskPersonalData } from './describeError.ts';
import type { EnvReader } from './env.ts';
import { createLog } from './log.ts';
import { framesOldestFirst } from './stackFrames.ts';

export const POSTHOG_CAPTURE_URL = 'https://eu.i.posthog.com/i/v0/e/';
export const CONSENT_HEADER = 'x-analytics-consent';

const SEND_TIMEOUT_MS = 5000;

export interface ErrorReportRuntime {
  env: EnvReader;
  fetch: typeof fetch;
  waitUntil: (work: Promise<unknown>) => void;
  newId?: () => string;
  timeoutMs?: number;
}

export type ReportProperties = Record<string, string | number | boolean | null>;

export interface ErrorContext {
  status: number;
  request?: Request;
  userId?: string | null;
  properties?: ReportProperties;
}

export type ReportError = (error: unknown, context: ErrorContext) => void;

function sharesUsage(request: Request | undefined): boolean {
  return request?.headers.get(CONSENT_HEADER) === 'yes';
}

export function createErrorReporter(
  functionName: string,
  runtime: ErrorReportRuntime,
): ReportError {
  const log = createLog(functionName);
  const newId = runtime.newId ?? (() => crypto.randomUUID());
  const timeoutMs = runtime.timeoutMs ?? SEND_TIMEOUT_MS;

  return (error, { status, request, userId, properties = {} }) => {
    const apiKey = runtime.env('POSTHOG_KEY');
    if (!apiKey) return;

    const { type, message, stack } = describeError(error);
    const identified = sharesUsage(request) && userId ? userId : null;
    const executionId = runtime.env('SB_EXECUTION_ID');

    const event = {
      api_key: apiKey,
      event: '$exception',
      distinct_id: identified ?? newId(),
      properties: {
        $exception_list: [
          {
            type,
            value: maskPersonalData(message),
            mechanism: { type: 'generic', handled: true, synthetic: false },
            stacktrace: { type: 'raw', frames: framesOldestFirst(stack) },
          },
        ],
        $exception_level: 'error',
        $geoip_disable: true,
        ...(identified ? {} : { $process_person_profile: false }),
        function_name: functionName,
        status,
        app_env: runtime.env('APP_ENV') ?? null,
        ...(executionId ? { execution_id: executionId } : {}),
        ...properties,
      },
    };

    const send = runtime
      .fetch(POSTHOG_CAPTURE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
        signal: AbortSignal.timeout(timeoutMs),
      })
      .then(
        (res) => res.body?.cancel(),
        (error: unknown) => log.warn('the Error Report was not sent', { error }),
      );
    runtime.waitUntil(send);
  };
}

type EdgeRuntimeGlobal = {
  Deno?: { env: { get: EnvReader } };
  EdgeRuntime?: { waitUntil(work: Promise<unknown>): void };
};

export function errorReporter(functionName: string): ReportError {
  const runtime = globalThis as unknown as EdgeRuntimeGlobal;
  return createErrorReporter(functionName, {
    env: (name) => runtime.Deno?.env.get(name),
    fetch: (input, init) => fetch(input, init),
    waitUntil: (work) => {
      if (runtime.EdgeRuntime) runtime.EdgeRuntime.waitUntil(work);
    },
  });
}
