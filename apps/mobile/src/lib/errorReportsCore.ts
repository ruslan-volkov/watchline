import {
  type AppEnv,
  type AuthFailureReport,
  cleanException,
  type ErrorReportIdentity,
  type ErrorReportProperties,
  sharedIdentityId,
} from '@watchline/client';

export interface ErrorReportEvent {
  event: string;
  properties?: Record<string, unknown>;
}

export interface CleanedErrorReport {
  event: string;
  properties: ErrorReportProperties;
}

export type BeforeSend = (event: ErrorReportEvent) => CleanedErrorReport | null;

export interface ErrorReportClient {
  identify(userId: string): void;
  reset(): void;
  getDistinctId(): string;
  ready(): Promise<void>;
  captureException(error: unknown, properties?: Record<string, unknown>): void;
}

export interface AgeCheckFailure {
  step: 'eligibility' | 'access' | 'range';
  code: string;
}

export interface ErrorReports {
  setPerson(userId: string | null, sharesUsage: boolean): void;
  navigated(route: string): void;
  tracked(event: string): void;
  reportAuthFailure(failure: AuthFailureReport): void;
  reportAgeCheckFailure(failure: AgeCheckFailure): void;
}

const EXCEPTION = '$exception';
const KEPT_BREADCRUMBS = 20;

export function createErrorReports<Client extends ErrorReportClient>({
  start,
  appEnv,
  release,
}: {
  start: (beforeSend: BeforeSend) => Client | null;
  appEnv: AppEnv;
  release: string;
}): ErrorReports & { client: Client | null } {
  let identity: ErrorReportIdentity = { kind: 'signed_out' };
  let route: string | null = null;
  let breadcrumbs: unknown[] = [];

  const remember = (crumb: unknown) => {
    breadcrumbs = [...breadcrumbs, crumb].slice(-KEPT_BREADCRUMBS);
  };

  const beforeSend: BeforeSend = (event) => {
    if (event.event !== EXCEPTION || !client) return null;
    return {
      ...event,
      properties: cleanException(event.properties ?? {}, {
        release,
        appEnv,
        route,
        identity,
        anonymousId: client.getDistinctId(),
        breadcrumbs,
      }),
    };
  };

  const client = appEnv === 'development' ? null : start(beforeSend);

  const sharedId = () => sharedIdentityId(identity);

  void client?.ready().then(() => {
    if (!sharedId()) client.reset();
  });

  return {
    client,
    setPerson(userId, sharesUsage) {
      const before = sharedId();
      identity = userId ? { kind: 'user', userId, sharesUsage } : { kind: 'signed_out' };
      const after = sharedId();
      if (!client || before === after) return;
      if (before) client.reset();
      if (after) client.identify(after);
    },
    navigated(next) {
      route = next;
      remember({ kind: 'navigation', route: next });
    },
    tracked(event) {
      remember({ kind: 'track', event });
    },
    reportAuthFailure({ error, fingerprint }) {
      client?.captureException(error, { $exception_fingerprint: fingerprint });
    },
    reportAgeCheckFailure({ step, code }) {
      const error = new Error(`${step}: ${code}`);
      error.name = 'AgeCheckFailure';
      client?.captureException(error, { $exception_fingerprint: `age-check:${step}:${code}` });
    },
  };
}
