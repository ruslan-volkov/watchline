import type { EnvReader } from './env.ts';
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

const EMAIL = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[^\s@"'<>()]+/g;
const DOUBLE_QUOTED = /"[^"]*"/g;
const SINGLE_QUOTED = /'[^']*'/g;

function masked(message: string): string {
  return message
    .replace(EMAIL, '[email]')
    .replace(DOUBLE_QUOTED, '"[value]"')
    .replace(SINGLE_QUOTED, "'[value]'");
}

function describe(error: unknown): { type: string; value: string; stack?: string } {
  if (error instanceof Error) return { type: error.name, value: error.message, stack: error.stack };
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return { type: 'Error', value: String(error.message) };
  }
  return { type: 'Error', value: String(error) };
}

function sharesUsage(request: Request | undefined): boolean {
  return request?.headers.get(CONSENT_HEADER) === 'yes';
}

export function createErrorReporter(
  functionName: string,
  runtime: ErrorReportRuntime,
): ReportError {
  const newId = runtime.newId ?? (() => crypto.randomUUID());
  const timeoutMs = runtime.timeoutMs ?? SEND_TIMEOUT_MS;

  return (error, { status, request, userId, properties = {} }) => {
    const apiKey = runtime.env('POSTHOG_KEY');
    if (!apiKey) return;

    const { type, value, stack } = describe(error);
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
            value: masked(value),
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
        (failure: unknown) =>
          console.warn(`${functionName}: the Error Report was not sent`, failure),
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
