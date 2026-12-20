import { type AnalyticsEvent, isAnalyticsEvent } from '../analytics/events';
import { cleanExceptionList, type ReportedException } from './exceptionList';

export type { ReportedException, StackFrame } from './exceptionList';

export type AppEnv = 'development' | 'staging' | 'production';

export type ErrorReportIdentity =
  | { kind: 'signed_out' }
  | { kind: 'user'; userId: string; sharesUsage: boolean }
  | { kind: 'guest'; guestId: string; sharesUsage: boolean };

export interface ErrorReportContext {
  release: string;
  appEnv: AppEnv;
  route: string | null;
  references?: Readonly<Record<string, number>>;
  identity: ErrorReportIdentity;
  anonymousId: string;
  breadcrumbs?: readonly unknown[];
  handled?: boolean;
}

export type Breadcrumb =
  | { kind: 'navigation'; route: string }
  | { kind: 'track'; event: AnalyticsEvent };

export interface ErrorReportProperties {
  token?: string;
  distinct_id: string;
  $lib?: string;
  $lib_version?: string;
  $exception_level?: string;
  $exception_fingerprint?: string;
  $process_person_profile?: false;
  $exception_list: ReportedException[];
  stack?: string;
  release: string;
  app_env: AppEnv;
  route: string | null;
  is_guest?: true;
  breadcrumbs: Breadcrumb[];
  console: [];
  [reference: `${string}_id`]: number | string;
}

const EMAIL = /[^\s@<>"'`«»()[\]]+@[^\s@<>"'`«»()[\]]+\.[^\s@<>"'`«»()[\]]+/g;
const DOUBLE_QUOTED = /"[^"]*"/g;
const BACKTICKED = /`[^`]*`/g;
const GUILLEMETED = /«(\s*)[^»]*?(\s*)»/g;
const SINGLE_QUOTED = /(^|[^\p{L}\p{N}])'[^']*'/gu;
const CURLY_DOUBLE_QUOTED = /“[^”]*”/g;
const CURLY_SINGLE_QUOTED = /‘[^’]*’/g;
const ADDRESS_QUERY = /(\b[a-z][a-z0-9+.-]*:\/\/[^\s?#()]*)[?#][^\s()]*?(?=(?::\d+)*(?:[\s)]|$))/gi;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROUTE_SEGMENT = [
  /^[a-z][a-z0-9-]*$/i,
  /^\[(\.\.\.)?[a-z][a-z0-9]*\]$/i,
  /^\([a-z][a-z0-9-]*\)$/i,
  /^[$:][a-z][a-z0-9]*$/i,
];
const REFERENCE_KEY = /^[a-z][a-z0-9_]*_id$/;

export function maskMessage(text: string): string {
  return text
    .replace(ADDRESS_QUERY, '$1')
    .replace(EMAIL, '<email>')
    .replace(DOUBLE_QUOTED, '"<redacted>"')
    .replace(BACKTICKED, '`<redacted>`')
    .replace(GUILLEMETED, '«$1<redacted>$2»')
    .replace(SINGLE_QUOTED, "$1'<redacted>'")
    .replace(CURLY_DOUBLE_QUOTED, '“<redacted>”')
    .replace(CURLY_SINGLE_QUOTED, '‘<redacted>’');
}

const isTemplateSegment = (segment: string) =>
  !UUID.test(segment) && ROUTE_SEGMENT.some((pattern) => pattern.test(segment));

function routeTemplate(route: string | null): string | null {
  if (route === '/') return route;
  if (!route?.startsWith('/')) return null;
  return route.slice(1).split('/').every(isTemplateSegment) ? route : null;
}

const isCatalogueId = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function idReferences(references: ErrorReportContext['references'] = {}) {
  return Object.fromEntries(
    Object.entries(references).filter(
      ([key, value]) => REFERENCE_KEY.test(key) && isCatalogueId(value),
    ),
  );
}

export function sharedIdentityId(identity: ErrorReportIdentity): string | null {
  if (identity.kind === 'signed_out' || !identity.sharesUsage) return null;
  return identity.kind === 'user' ? identity.userId : identity.guestId;
}

function identityProperties({ identity, anonymousId }: ErrorReportContext) {
  const sharedId = sharedIdentityId(identity);
  return {
    ...(sharedId
      ? { distinct_id: sharedId }
      : { distinct_id: anonymousId, $process_person_profile: false as const }),
    ...(identity.kind === 'guest' ? { is_guest: true as const } : {}),
  };
}

function allowedBreadcrumb(crumb: unknown): Breadcrumb | null {
  if (typeof crumb !== 'object' || crumb === null) return null;
  const { kind, route, event } = crumb as Record<string, unknown>;
  if (kind === 'navigation' && typeof route === 'string') {
    const template = routeTemplate(route);
    return template ? { kind, route: template } : null;
  }
  if (kind === 'track' && isAnalyticsEvent(event)) return { kind, event };
  return null;
}

const allowedBreadcrumbs = (crumbs: readonly unknown[] = []) =>
  crumbs.map(allowedBreadcrumb).filter((crumb) => crumb !== null);

function thrownParts(error: unknown): { type: string; message: string; stack?: string } {
  if (error instanceof Error)
    return { type: error.name, message: error.message, stack: error.stack };
  return { type: 'Error', message: String(error) };
}

function contextProperties(context: ErrorReportContext) {
  return {
    release: context.release,
    app_env: context.appEnv,
    route: routeTemplate(context.route),
    ...idReferences(context.references),
    breadcrumbs: allowedBreadcrumbs(context.breadcrumbs),
    console: [] as [],
  };
}

export function errorReport(error: unknown, context: ErrorReportContext): ErrorReportProperties {
  const { type, message, stack } = thrownParts(error);
  return {
    $exception_list: [
      {
        type,
        value: maskMessage(message),
        mechanism: { handled: context.handled ?? true, synthetic: false },
      },
    ],
    ...(stack ? { stack: maskMessage(stack) } : {}),
    ...contextProperties(context),
    ...identityProperties(context),
  };
}

const TRANSPORT_KEYS = [
  'token',
  '$lib',
  '$lib_version',
  '$exception_level',
  '$exception_fingerprint',
] as const;

export function cleanException(
  properties: Readonly<Record<string, unknown>>,
  context: ErrorReportContext,
): ErrorReportProperties {
  const transport = Object.fromEntries(
    TRANSPORT_KEYS.filter((key) => typeof properties[key] === 'string').map((key) => [
      key,
      properties[key],
    ]),
  );
  return {
    ...transport,
    $exception_list: cleanExceptionList(properties.$exception_list, maskMessage),
    ...(typeof properties.stack === 'string' ? { stack: maskMessage(properties.stack) } : {}),
    ...contextProperties(context),
    ...identityProperties(context),
  };
}
