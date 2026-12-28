import { type AnalyticsEvent, EVENT_PROPERTIES, isAnalyticsEvent } from './events';
import { withoutQuery } from '../withoutQuery';

type FlatValue = string | number | boolean | null;
type FlatProperties = Record<string, FlatValue>;

interface CapturedEvent {
  uuid?: string;
  event: string;
  timestamp?: Date;
  properties?: Record<string, unknown>;
  $set?: Record<string, unknown>;
  $set_once?: Record<string, unknown>;
}

interface AllowedPerson {
  $set?: FlatProperties;
  $set_once?: FlatProperties;
}

interface AllowedEvent extends AllowedPerson {
  uuid?: string;
  event: string;
  timestamp?: Date;
  properties: Record<string, FlatValue | FlatProperties>;
}

const IDENTITY = [
  'token',
  'distinct_id',
  '$session_id',
  '$is_identified',
  '$process_person_profile',
];

const RELEASE_AND_PLATFORM = [
  'app_env',
  '$lib',
  '$lib_version',
  '$app_version',
  '$app_build',
  '$device_type',
  '$os',
  '$os_name',
  '$os_version',
  '$browser',
  '$browser_version',
];

const PLACE = ['$screen_name', '$current_url'];

const EVERY_EVENT = [...IDENTITY, ...RELEASE_AND_PLATFORM, ...PLACE];

const SDK_EVENTS = {
  $identify: ['$anon_distinct_id'],
  $set: [],
  $screen: ['tmdb_id', 'media_type'],
  'Application Installed': [],
  'Application Updated': ['previous_version', 'previous_build'],
  'Application Opened': [],
  'Application Became Active': [],
  'Application Backgrounded': [],
} satisfies Record<string, string[]>;

const PERSON = ['first_seen_at'];

const isSdkEvent = (name: string): name is keyof typeof SDK_EVENTS =>
  Object.hasOwn(SDK_EVENTS, name);

const trackedProperties = (name: AnalyticsEvent) => Object.keys(EVENT_PROPERTIES[name]);

function ownProperties(name: string): string[] | null {
  if (isAnalyticsEvent(name)) return trackedProperties(name);
  return isSdkEvent(name) ? SDK_EVENTS[name] : null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function flatValue(value: unknown): FlatValue | undefined {
  if (typeof value === 'string') return withoutQuery(value);
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value;
  return undefined;
}

function keep(properties: Record<string, unknown>, names: string[]): FlatProperties {
  const kept: FlatProperties = {};
  for (const name of names) {
    const value = Object.hasOwn(properties, name) ? flatValue(properties[name]) : undefined;
    if (value !== undefined) kept[name] = value;
  }
  return kept;
}

const keepPerson = ({
  $set,
  $set_once,
}: {
  $set?: unknown;
  $set_once?: unknown;
}): AllowedPerson => ({
  ...(isRecord($set) ? { $set: keep($set, PERSON) } : {}),
  ...(isRecord($set_once) ? { $set_once: keep($set_once, PERSON) } : {}),
});

export function allowedAnalyticsEvent(captured: CapturedEvent): AllowedEvent | null {
  const { uuid, event, timestamp, properties = {} } = captured;
  const own = ownProperties(event);
  if (!own) return null;
  return {
    ...(uuid ? { uuid } : {}),
    event,
    ...(timestamp ? { timestamp } : {}),
    properties: { ...keep(properties, [...EVERY_EVENT, ...own]), ...keepPerson(properties) },
    ...keepPerson(captured),
  };
}
